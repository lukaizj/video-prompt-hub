// Video Prompt Hub — 数据校验与归一化核心（零依赖）
// 用法：import { readData, validateAll, summarize, bucketAspect, isMusePrompt, normalizeMuseSub, detectRefSlots } from './lib/validate.mjs'

import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_STRINGS = [
  'id', 'title', 'subtitle', 'category', 'style', 'models', 'aspect', 'duration',
  'camera', 'lighting', 'audio', 'tags', 'prompt', 'promptZh', 'negative', 'note',
  'featured', 'collection', 'subcategory',
];

const CJK_RE = /[\u4e00-\u9fff]/;
const ASPECT_RE = /^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/;
const FORBIDDEN_KEYS = ['source', 'sources', 'url', 'author', 'author_name', 'credit', 'origin', 'via'];

const STD_ASPECTS = [
  ['21:9', 21 / 9],
  ['16:9', 16 / 9],
  ['3:2', 3 / 2],
  ['4:3', 4 / 3],
  ['1:1', 1],
  ['4:5', 4 / 5],
  ['3:4', 3 / 4],
  ['2:3', 2 / 3],
  ['9:16', 9 / 16],
];

const MUSE_SUB_MAP = new Map([
  ['自拍Vlog', '自拍 / Vlog'],
  ['自拍 / Vlog', '自拍 / Vlog'],
  ['男友 POV', '男友 POV'],
  ['男友POV视角互动', '男友 POV'],
  ['多镜头卡点（参考图模板）', '多镜头卡点（参考图）'],
  ['古风 / 历史', '古风 / 东方美学'],
  ['古风与东方美学', '古风 / 东方美学'],
  ['时尚特写', '时尚人像'],
  ['时尚人像', '时尚人像'],
  ['舞蹈', '舞蹈 / 动作'],
  ['舞蹈与动作表演', '舞蹈 / 动作'],
  ['80/90年代怀旧视频', '80/90年代怀旧'],
  ['奇幻 / 动画 CG', '奇幻 / 动画 CG'],
  ['纪实 / 风光', '纪实 / 风光'],
  ['纪实与自然风光', '纪实 / 风光'],
  ['电影感剧情短片', '电影感剧情'],
  ['电影感 / 剧情', '电影感剧情'],
  ['转场与变装特效', '转场 / 变装'],
  ['转场 / 变装', '转场 / 变装'],
  ['一句话 / 对话式', '脚本 / 对话 / ASMR'],
  ['长视频 / 多段脚本', '脚本 / 对话 / ASMR'],
  ['ASMR', '脚本 / 对话 / ASMR'],
  ['综合精选', '综合精选'],
]);

/** 将原始像素画幅归类到标准视频画幅，避免下拉框被 198 个非标比例污染。 */
export function bucketAspect(aspect) {
  if (!aspect) return '';
  const m = String(aspect).match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
  if (!m) return '其他画幅';
  const w = parseFloat(m[1]);
  const h = parseFloat(m[2]);
  if (!w || !h) return '其他画幅';
  const r = w / h;
  let best = '其他画幅';
  let diff = Infinity;
  for (const [label, val] of STD_ASPECTS) {
    const d = Math.abs(r - val) / val;
    if (d < diff) {
      diff = d;
      best = label;
    }
  }
  if (diff <= 0.12) return best;
  return r >= 1 ? '其他横屏' : '其他竖屏';
}

/** 判断条目是否属于 Muse 专区（Muse 专题 329 条 + 案例库中 Muse Video 48 条）。 */
export function isMusePrompt(p) {
  return p.collection === 'Muse 专题' || (Array.isArray(p.models) && p.models.includes('Muse Video'));
}

/** 归一化 Muse 细分方向（合并 23 个重复碎片命名为清晰标准方向）。 */
export function normalizeMuseSub(p) {
  if (!isMusePrompt(p)) return '';
  if (p.collection === 'Muse 专题') {
    const raw = (p.subcategory || '').trim();
    return MUSE_SUB_MAP.get(raw) || raw || '综合精选';
  }
  return '案例库实测';
}

/** 自动提取提示词中引用的参考图槽位（如 Image 1 / Picture 1 / 参考图）。 */
export function detectRefSlots(p) {
  const txt = [p.prompt, p.promptZh, p.note, p.subcategory].filter(Boolean).join('\n');
  const slots = new Set();
  let m;
  const re1 = /\bImage\s*([1-9])\b/gi;
  while ((m = re1.exec(txt))) slots.add(`Image ${m[1]}`);
  const re2 = /<Picture\s*([1-9])>/gi;
  while ((m = re2.exec(txt))) slots.add(`Picture ${m[1]}`);
  const re3 = /@Image([1-9])\b/gi;
  while ((m = re3.exec(txt))) slots.add(`Image ${m[1]}`);
  const cnMap = { 一: '1', 二: '2', 三: '3', 四: '4' };
  const re4 = /图\s*([1-9一二三四])/g;
  while ((m = re4.exec(txt))) slots.add(`图 ${cnMap[m[1]] || m[1]}`);
  if (
    slots.size === 0 &&
    /(?:参考图|首帧|尾帧|垫图|reference image|first frame|start frame|end frame|keyframe image|from the image)/i.test(txt)
  ) {
    slots.add('参考图');
  }
  return [...slots].slice(0, 6);
}

/** 读取项目 data 目录下的源数据（含可选 media.json 媒体映射）。 */
export function readData(root) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));
  const mediaPath = path.join(root, 'data', 'media.json');
  const media = fs.existsSync(mediaPath) ? JSON.parse(fs.readFileSync(mediaPath, 'utf8')) : { items: {} };
  return {
    promptsFile: read('prompts.json'),
    categories: read('categories.json'),
    collections: read('collections.json'),
    guide: read('guide.json'),
    media,
  };
}

/** 统计分布，供 build 与 validate 共用。 */
export function summarize(data) {
  const prompts = data.promptsFile.prompts || [];
  const countBy = (getter) => {
    const out = {};
    for (const p of prompts) {
      const key = getter(p);
      const keys = Array.isArray(key) ? key : [key];
      for (const k of keys) {
        if (k === '' || k === null || k === undefined) continue;
        out[k] = (out[k] || 0) + 1;
      }
    }
    return out;
  };
  const durations = prompts.map((p) => p.duration).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const musePrompts = prompts.filter(isMusePrompt);
  const refPrompts = prompts.filter((p) => detectRefSlots(p).length > 0);
  const mediaItems = (data.media && data.media.items) || {};
  const withMedia = prompts.filter((p) => {
    const ov = mediaItems[p.id] || {};
    return Boolean(p.cover || ov.cover || (Array.isArray(p.refImages) && p.refImages.length) || (Array.isArray(ov.refImages) && ov.refImages.length));
  }).length;
  const addedDates = prompts.map((p) => p.addedAt).filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const latestAddedAt = addedDates.length ? addedDates[addedDates.length - 1] : (data.promptsFile.updatedAt || '');
  const recentCount = latestAddedAt ? prompts.filter((p) => p.addedAt === latestAddedAt).length : 0;

  return {
    total: prompts.length,
    featured: prompts.filter((p) => p.featured === true).length,
    recentCount,
    latestAddedAt,
    museTotal: musePrompts.length,
    museSubs: countBy((p) => normalizeMuseSub(p)),
    refImageNeeded: refPrompts.length,
    withMedia,
    categories: countBy((p) => p.category),
    collections: countBy((p) => p.collection),
    models: countBy((p) => p.models),
    aspects: countBy((p) => p.aspect),
    aspectBuckets: countBy((p) => bucketAspect(p.aspect)),
    duration: {
      min: durations.length ? Math.min(...durations) : 0,
      max: durations.length ? Math.max(...durations) : 0,
      avg: durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : 0,
    },
    promptChars: prompts.reduce((n, p) => n + (p.prompt || '').length, 0),
  };
}

/**
 * 全量校验。返回 { ok, errors, warnings, stats }，不抛异常。
 */
export function validateAll(data) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);

  const categories = Array.isArray(data.categories) ? data.categories : [];
  const collections = data.collections && Array.isArray(data.collections.collections) ? data.collections.collections : [];
  const prompts = data.promptsFile && Array.isArray(data.promptsFile.prompts) ? data.promptsFile.prompts : [];
  const guide = data.guide || {};
  const mediaItems = (data.media && data.media.items) || {};

  // ---- categories ----
  if (categories.length !== 15) err(`分类数应为 15，实际 ${categories.length}`);
  const catNames = new Set();
  for (const c of categories) {
    for (const k of ['name', 'slug', 'en', 'glyph', 'blurb', 'accent']) {
      if (!c[k] || typeof c[k] !== 'string') err(`分类 ${JSON.stringify(c.name || '?')} 缺少 ${k}`);
    }
    if (!Array.isArray(c.palette) || c.palette.length !== 2) err(`分类 ${c.name} 的 palette 应为 2 色`);
    if (catNames.has(c.name)) err(`分类名重复: ${c.name}`);
    catNames.add(c.name);
  }

  // ---- collections ----
  const collNames = new Set(collections.map((c) => c.name));
  if (collections.length < 2) err('collections 至少需要 2 个专题');
  for (const c of collections) if (!c.name || !c.slug) err('collection 缺少 name/slug');

  // ---- prompts ----
  if (prompts.length < 5000) err(`提示词数量不足：${prompts.length}（至少 5000）`);
  const seenIds = new Set();
  let featured = 0;
  prompts.forEach((p, i) => {
    const where = `prompts[${i}] ${p && p.id ? p.id : '(no id)'}`;
    for (const k of REQUIRED_STRINGS) {
      if (!(k in p)) err(`${where}: 缺少字段 ${k}`);
    }
    for (const k of ['id', 'title', 'subtitle', 'category', 'prompt', 'collection']) {
      if (typeof p[k] !== 'string' || !p[k].trim()) err(`${where}: ${k} 不能为空`);
    }
    if (p.id) {
      if (seenIds.has(p.id)) err(`${where}: id 重复`);
      seenIds.add(p.id);
    }
    if (!catNames.has(p.category)) err(`${where}: 未知分类 ${p.category}`);
    if (!collNames.has(p.collection)) err(`${where}: 未知专题 ${p.collection}`);
    if (!Array.isArray(p.models) || p.models.length === 0) err(`${where}: models 不能为空`);
    if (p.aspect !== '' && !ASPECT_RE.test(p.aspect)) err(`${where}: 非法画幅 ${JSON.stringify(p.aspect)}`);
    if (p.duration !== null && (typeof p.duration !== 'number' || !(p.duration > 0))) err(`${where}: duration 应 null 或正数`);
    if (!Array.isArray(p.tags) || p.tags.length < 1 || p.tags.length > 8) err(`${where}: tags 应为 1–8 个`);
    if (p.featured === true) featured++;
    if (typeof p.prompt !== 'string' || p.prompt.length < 1) err(`${where}: prompt 不能为空`);
    if (p.promptZh && !CJK_RE.test(p.promptZh)) err(`${where}: promptZh 不含中文`);
    if ('cover' in p && p.cover !== '' && typeof p.cover !== 'string') err(`${where}: cover 应为字符串`);
    if ('thumb' in p && p.thumb !== '' && typeof p.thumb !== 'string') err(`${where}: thumb 应为字符串`);
    if ('addedAt' in p && p.addedAt !== '' && (typeof p.addedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.addedAt))) {
      err(`${where}: addedAt 应为 YYYY-MM-DD`);
    }
    if ('refImages' in p && (!Array.isArray(p.refImages) || p.refImages.some((x) => typeof x !== 'string'))) {
      err(`${where}: refImages 应为字符串数组`);
    }
    for (const k of FORBIDDEN_KEYS) {
      if (k in p) err(`${where}: 不应保留归属字段 ${k}`);
    }
  });
  if (featured !== 8) warnings.push(`featured=${featured}（原精选为 8）`);

  // ---- media overlay validation ----
  for (const [id, entry] of Object.entries(mediaItems)) {
    if (!seenIds.has(id)) warnings.push(`media.json 存在未匹配 id: ${id}`);
    if (!entry || typeof entry !== 'object') {
      err(`media.json[${id}]: 必须为对象`);
      continue;
    }
    if (entry.cover !== undefined && typeof entry.cover !== 'string') err(`media.json[${id}].cover 应为字符串`);
    if (entry.thumb !== undefined && typeof entry.thumb !== 'string') err(`media.json[${id}].thumb 应为字符串`);
    if (entry.refImages !== undefined && (!Array.isArray(entry.refImages) || entry.refImages.some((x) => typeof x !== 'string'))) {
      err(`media.json[${id}].refImages 应为字符串数组`);
    }
  }

  // category counts should match actual
  for (const c of categories) {
    const actual = prompts.filter((p) => p.category === c.name).length;
    if (c.count !== actual) err(`分类 ${c.name} count=${c.count} 与实际 ${actual} 不符`);
    if (actual === 0) err(`分类 ${c.name} 没有提示词`);
  }
  for (const c of collections) {
    const actual = prompts.filter((p) => p.collection === c.name).length;
    if (c.count !== actual) err(`专题 ${c.name} count=${c.count} 与实际 ${actual} 不符`);
  }

  // ---- guide ----
  if (!Array.isArray(guide.parts) || guide.parts.length !== 7) err('guide.parts 应为 7 段公式');
  if (!Array.isArray(guide.mistakes) || guide.mistakes.length === 0) err('guide.mistakes 不能为空');
  if (!Array.isArray(guide.checklist) || guide.checklist.length === 0) err('guide.checklist 不能为空');

  const stats = summarize(data);
  return { ok: errors.length === 0, errors, warnings, stats };
}
