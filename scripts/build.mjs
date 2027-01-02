#!/usr/bin/env node
// Video Prompt Hub — 在线画廊式分片构建脚本（零依赖）
// 读取 data/*.json → 全量校验 → 生成：
//   site/works.js             轻量字典压缩索引（首屏秒开）
//   site/prompts/<slug>.json  按分类分片的完整提示词 JSON（按需拉取 + Cache Storage）
//   site/sw.js                版本化静态缓存 Service Worker
//   data/by-category/*.json   按分类拆分的开放数据
//   data/catalog.csv          全量目录 CSV
//   data/facets.json          统计索引
// 用法: node scripts/build.mjs

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bucketAspect,
  detectRefSlots,
  isMusePrompt,
  normalizeMuseSub,
  readData,
  summarize,
  validateAll,
} from './lib/validate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shortHash = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

/** 极速解析本地 JPEG/PNG 宽高（零依赖，供瀑布流预计算精确画幅 0 跳动）。 */
function readImageInfo(absPath) {
  try {
    if (!fs.existsSync(absPath)) return { w: 0, h: 0, size: 0 };
    const size = fs.statSync(absPath).size;
    const fd = fs.openSync(absPath, 'r');
    const buf = Buffer.alloc(65536);
    const bytes = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    if (bytes < 24) return { w: 0, h: 0, size };
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), size };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i + 9 < bytes) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1];
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5), size };
        }
        const len = buf.readUInt16BE(i + 2);
        if (len < 2) break;
        i += 2 + len;
      }
    }
    return { w: 0, h: 0, size };
  } catch {}
  return { w: 0, h: 0, size: 0 };
}

const data = readData(root);
const check = validateAll(data);

if (!check.ok) {
  console.error('❌ 构建中止：数据校验未通过');
  for (const e of check.errors.slice(0, 80)) console.error('  - ' + e);
  process.exit(1);
}

const stats = summarize(data);
const { promptsFile, categories, collections, guide, media } = data;
const prompts = promptsFile.prompts;
const mediaItems = (media && media.items) || {};

const siteDir = path.join(root, 'site');
const promptsDir = path.join(siteDir, 'prompts');
const byCatDir = path.join(root, 'data', 'by-category');

fs.mkdirSync(siteDir, { recursive: true });
fs.rmSync(promptsDir, { recursive: true, force: true });
fs.mkdirSync(promptsDir, { recursive: true });
fs.rmSync(byCatDir, { recursive: true, force: true });
fs.mkdirSync(byCatDir, { recursive: true });

const catSlugByName = new Map(categories.map((c) => [c.name, c.slug]));

// 1) 按分类分片生成 site/prompts/<slug>.json（按需拉取完整正文与拆解参数）
const shards = [];
const promptDigest = crypto.createHash('sha256');
const byCatIndex = [];

for (const c of categories) {
  const list = prompts.filter((p) => p.category === c.name);
  const shardMap = {};
  for (const p of list) {
    const entry = { p: p.prompt };
    if (p.promptZh && p.promptZh !== p.prompt) entry.z = p.promptZh;
    else if (p.promptZh) entry.z = '=';
    if (p.negative) entry.n = p.negative;
    if (p.camera) entry.c = p.camera;
    if (p.lighting) entry.l = p.lighting;
    if (p.audio) entry.a = p.audio;
    if (p.note) entry.o = p.note;
    shardMap[p.id] = entry;
  }
  const raw = JSON.stringify(shardMap) + '\n';
  promptDigest.update(c.slug).update(raw);
  fs.writeFileSync(path.join(promptsDir, `${c.slug}.json`), raw, 'utf8');
  shards.push({ slug: c.slug, cat: c.name, count: list.length });

  // 开放数据：data/by-category/<slug>.json
  fs.writeFileSync(path.join(byCatDir, `${c.slug}.json`), JSON.stringify(list) + '\n', 'utf8');
  byCatIndex.push({ name: c.name, slug: c.slug, en: c.en, count: list.length, file: `${c.slug}.json` });
}
fs.writeFileSync(path.join(byCatDir, 'index.json'), JSON.stringify(byCatIndex, null, 2) + '\n', 'utf8');
const promptsVer = promptDigest.digest('hex').slice(0, 10);

// 2) 字典压缩首屏轻量索引 site/works.js（单文件 ~1.3 MB 原始 / ~400 KB gzip）
const dictIndex = (list, map, val) => {
  if (!val) return -1;
  let idx = map.get(val);
  if (idx === undefined) {
    idx = list.length;
    list.push(val);
    map.set(val, idx);
  }
  return idx;
};

const catList = categories.map((c) => c.name);
const catMap = new Map(catList.map((n, i) => [n, i]));
const collList = collections.collections.map((c) => c.name);
const collMap = new Map(collList.map((n, i) => [n, i]));
const shardList = shards.map((s) => s.slug);
const shardMapIdx = new Map(shardList.map((s, i) => [s, i]));

const museSubList = [];
const museSubMap = new Map();
const styleList = [];
const styleMap = new Map();
const modelList = [];
const modelMap = new Map();
const aspectList = [];
const aspectMap = new Map();
const aspectBucketList = [];
const aspectBucketMap = new Map();
const tagList = [];
const tagMap = new Map();

const featuredFull = {};

const rows = prompts.map((p, i) => {
  const ov = mediaItems[p.id] || {};
  const cover = ov.cover || p.cover || '';
  const thumb = ov.thumb || p.thumb || cover || '';
  const refImages = Array.isArray(ov.refImages) && ov.refImages.length
    ? ov.refImages
    : Array.isArray(p.refImages) && p.refImages.length
      ? p.refImages
      : null;

  const museSub = normalizeMuseSub(p);
  const aBucket = bucketAspect(p.aspect);
  const refSlots = detectRefSlots(p);
  const previewSrc = (p.promptZh || p.prompt || '').replace(/\s+/g, ' ').trim();
  const excerpt = previewSrc.slice(0, 88);

  if (p.featured) {
    featuredFull[p.id] = {
      p: p.prompt,
      z: p.promptZh === p.prompt ? '=' : (p.promptZh || ''),
      n: p.negative || '',
      c: p.camera || '',
      l: p.lighting || '',
      a: p.audio || '',
      o: p.note || '',
    };
  }

  const imgInfo = cover && !/^https?:\/\//i.test(cover)
    ? readImageInfo(path.join(siteDir, cover))
    : { w: 0, h: 0, size: 0 };
  const imgW = imgInfo.w;
  const imgH = imgInfo.h;

  // flags bitmask: 1=featured, 2=hasZh, 4=hasNeg, 8=hasCamera/Light/Audio, 16=isMuse, 32=hasRealFrame, 64=hasLocalRefImages, 128=isRecent
  let flags = 0;
  if (p.featured) flags |= 1;
  if (p.promptZh) flags |= 2;
  if (p.negative) flags |= 4;
  if (p.camera || p.lighting || p.audio) flags |= 8;
  if (isMusePrompt(p)) flags |= 16;
  // 真实视频帧与文字占位图区分（占位图普遍 < 8.8KB）
  if (cover && p.collection !== '精选原库' && (imgInfo.size === 0 || imgInfo.size >= 8800)) flags |= 32;
  if (refImages && refImages.length) flags |= 64;
  if (stats.latestAddedAt && p.addedAt === stats.latestAddedAt) flags |= 128;

  const row = [
    p.id,                                                            // 0: id
    i + 1,                                                           // 1: shotNo
    p.title,                                                         // 2: title
    p.subtitle,                                                      // 3: subtitle
    catMap.get(p.category),                                          // 4: catIdx
    collMap.get(p.collection),                                       // 5: collIdx
    dictIndex(museSubList, museSubMap, museSub),                     // 6: museSubIdx (-1 if not muse)
    dictIndex(styleList, styleMap, p.style),                         // 7: styleIdx
    p.models.map((m) => dictIndex(modelList, modelMap, m)),          // 8: modelIdxs
    dictIndex(aspectList, aspectMap, p.aspect),                      // 9: rawAspectIdx
    dictIndex(aspectBucketList, aspectBucketMap, aBucket),           // 10: aspectBucketIdx
    p.duration,                                                      // 11: duration (number|null)
    p.tags.map((t) => dictIndex(tagList, tagMap, t)),                // 12: tagIdxs
    shardMapIdx.get(catSlugByName.get(p.category)),                  // 13: shardIdx
    flags,                                                           // 14: bitmask flags
    excerpt,                                                         // 15: excerpt
    refSlots.length ? refSlots : null,                               // 16: refSlots[] | null
    cover || null,                                                   // 17: cover | null
    thumb && thumb !== cover ? thumb : null,                         // 18: thumb | null
    refImages,                                                       // 19: refImages[] | null
    imgW || null,                                                    // 20: cover width
    imgH || null,                                                    // 21: cover height
  ];
  while (row.length > 16 && row[row.length - 1] === null) row.pop();
  return row;
});

const museSubsSummary = Object.entries(stats.museSubs)
  .sort((a, b) => b[1] - a[1])
  .map(([name, count]) => ({ name, count }));

const aspectOrder = ['16:9', '9:16', '1:1', '4:5', '4:3', '21:9', '3:2', '3:4', '2:3', '其他横屏', '其他竖屏'];
const aspectBucketsSummary = Object.entries(stats.aspectBuckets)
  .sort((a, b) => {
    const ia = aspectOrder.indexOf(a[0]);
    const ib = aspectOrder.indexOf(b[0]);
    if (ia !== -1 && ib !== -1) return ia - ib;
    return b[1] - a[1];
  })
  .map(([name, count]) => ({ name, count }));

const modelsSummary = Object.entries(stats.models)
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name, count]) => ({ name, count }));

const meta = {
  name: 'Video Prompt Hub',
  zhName: '视频提示词档案',
  tagline: '把好镜头，写成一句话。',
  version: promptsFile.version || 2,
  updatedAt: promptsFile.updatedAt || '2027-01-02',
  latestAddedAt: stats.latestAddedAt || promptsFile.updatedAt || '2027-01-02',
  recentCount: stats.recentCount || 0,
  total: stats.total,
  featured: stats.featured,
  museTotal: stats.museTotal,
  refImageNeeded: stats.refImageNeeded,
  withLocalRef: rows.filter((r) => (r[14] & 64) !== 0).length,
  withRealFrame: rows.filter((r) => (r[14] & 32) !== 0).length,
  withMedia: stats.withMedia,
  modelCount: modelsSummary.length,
  galleryUrl: 'https://image.qidianforge.com/',
  galleryRepo: 'https://github.com/lukaizj/prompt-gallery',
};

const packed = {
  c: catList,
  co: collList,
  ms: museSubList,
  st: styleList,
  m: modelList,
  a: aspectList,
  ab: aspectBucketList,
  t: tagList,
  sh: shardList,
  r: rows,
};

const worksBody =
  '// 自动生成，请勿手改。运行 `npm run build` 重新生成。\n' +
  'window.__VPH_META__=' + JSON.stringify(meta) + ';\n' +
  'window.__VPH_CATS__=' + JSON.stringify(categories) + ';\n' +
  'window.__VPH_COLLECTIONS__=' + JSON.stringify(collections.collections) + ';\n' +
  'window.__VPH_MUSE_SUBS__=' + JSON.stringify(museSubsSummary) + ';\n' +
  'window.__VPH_ASPECT_BUCKETS__=' + JSON.stringify(aspectBucketsSummary) + ';\n' +
  'window.__VPH_MODELS__=' + JSON.stringify(modelsSummary) + ';\n' +
  'window.__VPH_GUIDE__=' + JSON.stringify(guide) + ';\n' +
  'window.__VPH_SHARDS__=' + JSON.stringify(shards) + ';\n' +
  'window.__VPH_PROMPTS_VER__=' + JSON.stringify(promptsVer) + ';\n' +
  'window.__VPH_FEATURED_FULL__=' + JSON.stringify(featuredFull) + ';\n' +
  '(function(P){\n' +
  '  window.__VPH_WORKS__ = P.r.map(function(row){\n' +
  '    var f = row[14] || 0;\n' +
  '    var cover = row[17] || "";\n' +
  '    var thumb = row[18] || cover;\n' +
  '    return {\n' +
  '      id: row[0],\n' +
  '      no: row[1],\n' +
  '      title: row[2],\n' +
  '      subtitle: row[3],\n' +
  '      category: P.c[row[4]] || "",\n' +
  '      collection: P.co[row[5]] || "",\n' +
  '      museSub: row[6] >= 0 ? (P.ms[row[6]] || "") : "",\n' +
  '      style: row[7] >= 0 ? (P.st[row[7]] || "") : "",\n' +
  '      models: (row[8] || []).map(function(i){ return P.m[i]; }),\n' +
  '      aspect: row[9] >= 0 ? (P.a[row[9]] || "") : "",\n' +
  '      aspectBucket: row[10] >= 0 ? (P.ab[row[10]] || "") : "",\n' +
  '      duration: row[11],\n' +
  '      tags: (row[12] || []).map(function(i){ return P.t[i]; }),\n' +
  '      shard: P.sh[row[13]] || "",\n' +
  '      featured: !!(f & 1),\n' +
  '      hasZh: !!(f & 2),\n' +
  '      hasNeg: !!(f & 4),\n' +
  '      hasMeta: !!(f & 8),\n' +
  '      isMuse: !!(f & 16),\n' +
  '      hasRealFrame: !!(f & 32),\n' +
  '      hasLocalRef: !!(f & 64),\n' +
  '      isRecent: !!(f & 128),\n' +
  '      excerpt: row[15] || "",\n' +
  '      refSlots: row[16] || [],\n' +
  '      cover: cover,\n' +
  '      thumb: thumb,\n' +
  '      refImages: row[19] || [],\n' +
  '      width: row[20] || 0,\n' +
  '      height: row[21] || 0\n' +
  '    };\n' +
  '  });\n' +
  '})(' + JSON.stringify(packed) + ');\n';

const worksVer = shortHash(worksBody);
fs.writeFileSync(path.join(siteDir, 'works.js'), worksBody, 'utf8');

// 3) 写入轻量 Service Worker（缓存带版本哈希的 works.js 与 prompts/*.json）
const swJs = `const CACHE_NAME = 'vph-static-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const isWorks = /\\/works\\.js$/.test(u.pathname) && u.searchParams.get('v');
  const isShard = /\\/prompts\\/[^/]+\\.json$/.test(u.pathname) && u.searchParams.get('v');
  if (!isWorks && !isShard) return;
  e.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((hit) => {
        if (hit) return hit;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            cache.keys().then((keys) => keys.forEach((k) => {
              const ku = new URL(k.url);
              if (ku.pathname === u.pathname && k.url !== req.url) cache.delete(k);
            }));
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        });
      })
    )
  );
});
`;
fs.writeFileSync(path.join(siteDir, 'sw.js'), swJs, 'utf8');

// 4) 若 site/index.html 存在，自动同步 works.js / app.js / styles.css 内容哈希（防 CDN 与浏览器旧缓存）
const siteIndexPath = path.join(siteDir, 'index.html');
if (fs.existsSync(siteIndexPath)) {
  const appPath = path.join(siteDir, 'app.js');
  const cssPath = path.join(siteDir, 'styles.css');
  const appVer = fs.existsSync(appPath) ? shortHash(fs.readFileSync(appPath, 'utf8')) : worksVer;
  const cssVer = fs.existsSync(cssPath) ? shortHash(fs.readFileSync(cssPath, 'utf8')) : worksVer;
  const html = fs.readFileSync(siteIndexPath, 'utf8');
  const updated = html
    .replace(/src="\.\/works\.js(?:\?v=[a-f0-9]+)?"/g, `src="./works.js?v=${worksVer}"`)
    .replace(/src="\.\/app\.js(?:\?v=[a-f0-9]+)?"/g, `src="./app.js?v=${appVer}"`)
    .replace(/href="\.\/styles\.css(?:\?v=[a-f0-9]+)?"/g, `href="./styles.css?v=${cssVer}"`);
  if (updated !== html) fs.writeFileSync(siteIndexPath, updated, 'utf8');
}

// 5) 生成开放数据 data/catalog.csv & data/facets.json
const csvEsc = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csvHeader = 'id,title,subtitle,category,collection,muse_sub,style,models,aspect,aspect_bucket,duration,ref_slots,tags,featured';
const csvLines = [csvHeader];
for (const p of prompts) {
  csvLines.push([
    p.id,
    p.title,
    p.subtitle,
    p.category,
    p.collection,
    normalizeMuseSub(p),
    p.style,
    p.models.join('|'),
    p.aspect,
    bucketAspect(p.aspect),
    p.duration ?? '',
    detectRefSlots(p).join('|'),
    p.tags.join('|'),
    p.featured ? 'true' : 'false',
  ].map(csvEsc).join(','));
}
fs.writeFileSync(path.join(root, 'data', 'catalog.csv'), '\ufeff' + csvLines.join('\n') + '\n', 'utf8');

const facets = {
  updatedAt: promptsFile.updatedAt,
  latestAddedAt: stats.latestAddedAt || promptsFile.updatedAt,
  recentCount: stats.recentCount || 0,
  total: stats.total,
  featured: stats.featured,
  museTotal: stats.museTotal,
  refImageNeeded: stats.refImageNeeded,
  withLocalRef: rows.filter((r) => (r[14] & 64) !== 0).length,
  withRealFrame: rows.filter((r) => (r[14] & 32) !== 0).length,
  withMedia: stats.withMedia,
  categories: categories.map((c) => ({ name: c.name, slug: c.slug, en: c.en, count: c.count })),
  collections: collections.collections.map((c) => ({ name: c.name, slug: c.slug, count: c.count })),
  museSubs: museSubsSummary,
  models: modelsSummary,
  aspectBuckets: aspectBucketsSummary,
  duration: stats.duration,
};
fs.writeFileSync(path.join(root, 'data', 'facets.json'), JSON.stringify(facets, null, 2) + '\n', 'utf8');

// 清理旧的 15.2MB 单体阻塞文件（已由轻量 site/works.js + 分片替代）
const legacyBundle = path.join(root, 'data', 'site-data.js');
if (fs.existsSync(legacyBundle)) fs.unlinkSync(legacyBundle);

const worksKb = (Buffer.byteLength(worksBody) / 1024).toFixed(0);
console.log('✅ 构建完成（在线画廊分片架构）');
console.log(`   → site/works.js            (${worksKb} KB, v=${worksVer})`);
console.log(`   → site/prompts/*.json      (${shards.length} 个分类分片, v=${promptsVer})`);
console.log(`   → site/sw.js               (离线与复访缓存)`);
console.log(`   → data/by-category/*.json  (${byCatIndex.length} 个开放数据分片)`);
console.log(`   → data/catalog.csv         (${prompts.length} 行目录清单)`);
console.log(`   → data/facets.json`);
console.log('   打开方式: npm start  →  http://127.0.0.1:4173/site/');
