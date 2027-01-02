/* Video Prompt Hub · 奇点造物所 — 视频提示词画廊应用逻辑 (Zero-dependency Vanilla JS) */
(() => {
  'use strict';

  const META = window.__VPH_META__;
  const WORKS = window.__VPH_WORKS__;
  const CATS = window.__VPH_CATS__ || [];
  const MUSE_SUBS = window.__VPH_MUSE_SUBS__ || [];
  const ASPECT_BUCKETS = window.__VPH_ASPECT_BUCKETS__ || [];
  const MODELS = window.__VPH_MODELS__ || [];
  const GUIDE = window.__VPH_GUIDE__ || {};
  const SHARDS = window.__VPH_SHARDS__ || [];
  const PROMPTS_VER = window.__VPH_PROMPTS_VER__ || '';
  const FEATURED_FULL = window.__VPH_FEATURED_FULL__ || {};

  if (!META || !Array.isArray(WORKS)) {
    document.body.innerHTML = '<p style="padding:40px;font-family:monospace;color:#f06a5e">数据未构建：请先运行 npm run build</p>';
    return;
  }

  /* ---------------- Service Worker ---------------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  /* ---------------- Utils ---------------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s = '') =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  const pad4 = (n) => String(n).padStart(4, '0');

  const BY_ID = new Map(WORKS.map((w) => [w.id, w]));
  const CAT_BY_NAME = new Map(CATS.map((c) => [c.name, c]));
  const GALLERY_BASE = META.galleryUrl || 'https://image.qidianforge.com/';
  const CURATED_COUNT = WORKS.filter((w) => w.collection === '精选原库').length;
  const LOCAL_REF_COUNT = WORKS.filter((w) => w.hasLocalRef).length;
  const RECENT_COUNT = WORKS.filter((w) => w.isRecent).length;
  const LATEST_DATE = META.latestAddedAt || META.updatedAt || '';
  const LATEST_SHORT = LATEST_DATE ? LATEST_DATE.slice(5) : '';

  /* ---------------- Dot-Matrix SVG (Archive Numbers & Empty State) ---------------- */
  const GLYPHS = {
    '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  };

  function dotWordmarkSVG(text) {
    const chars = Array.from(String(text));
    const step = 10;
    const radius = 3.5;
    let colCursor = 0;
    const circles = [];
    for (let i = 0; i < chars.length; i++) {
      const g = GLYPHS[chars[i]] || GLYPHS['?'];
      for (let r = 0; r < g.length; r++) {
        for (let c = 0; c < g[0].length; c++) {
          if (g[r][c] !== '1') continue;
          circles.push(`<circle cx="${(colCursor + c) * step + 5}" cy="${r * step + 5}" r="${radius}" fill="currentColor"/>`);
        }
      }
      colCursor += g[0].length + (i < chars.length - 1 ? 1 : 0);
    }
    return `<svg class="dot-wordmark" viewBox="0 0 ${Math.max(1, colCursor) * step} ${7 * step}" aria-hidden="true">${circles.join('')}</svg>`;
  }

  /* ---------------- Bilingual Search Synonyms ---------------- */
  const SYNONYMS = {
    赛博朋克: ['cyberpunk', '霓虹', 'neon'],
    cyberpunk: ['赛博朋克', '霓虹'],
    霓虹: ['neon', 'cyberpunk'],
    雨夜: ['rain', 'rainy', 'night'],
    rain: ['雨', '雨夜'],
    慢动作: ['slow motion', 'slow-mo', 'slowmo'],
    一镜到底: ['one-take', 'one take', 'single take'],
    跟拍: ['follow', 'tracking', 'handheld'],
    航拍: ['drone', 'aerial'],
    延时: ['timelapse', 'time-lapse'],
    特写: ['close-up', 'closeup', 'macro'],
    古风: ['hanfu', 'chinese traditional', '东方美学', '武侠', '仙侠'],
    国风: ['chinese', '水墨', 'ink'],
    水墨: ['ink wash', 'ink painting'],
    胶片: ['film', '35mm', 'analog', 'kodak'],
    动漫: ['anime', 'manga', '二次元'],
    anime: ['动漫', '二次元'],
    科幻: ['sci-fi', 'scifi', 'futuristic'],
    恐怖: ['horror', 'creepy', 'thriller'],
    自拍: ['selfie', 'vlog'],
    男友: ['pov', 'boyfriend'],
    pov: ['第一人称', '男友'],
    变装: ['transition', 'outfit', 'transform'],
    舞蹈: ['dance', 'dancing'],
    美食: ['food', 'cooking'],
    产品: ['product', 'commercial'],
    汽车: ['car', 'automotive', 'vehicle'],
    参考图: ['image 1', 'picture 1', 'reference'],
    muse: ['muse video'],
  };
  const expandToken = (tok) => {
    const t = tok.toLowerCase();
    return [t, ...(SYNONYMS[t] || []).map((s) => s.toLowerCase())];
  };

  /* ---------------- Smart Prompt Gallery Referral ---------------- */
  const GALLERY_CAT_MAP = {
    人像时尚: '人像写真',
    产品广告: '产品电商',
    城市建筑: '建筑空间',
    自然风光: '自然风景',
    动漫幻想: '动漫二次元',
    游戏角色: '游戏',
    视频编辑: '修图编辑',
    '生活 Vlog': '随手拍',
  };
  function galleryTargetFor(item) {
    if (!item) return { url: GALLERY_BASE, label: '在线画廊' };
    let cat = GALLERY_CAT_MAP[item.category] || '';
    if (item.isMuse) {
      if (item.museSub === '自拍 / Vlog') cat = '随手拍';
      else if (item.museSub === '奇幻 / 动画 CG') cat = '动漫二次元';
      else if (['男友 POV', '时尚人像', '古风 / 东方美学'].includes(item.museSub)) cat = '人像写真';
    }
    return cat
      ? { url: `${GALLERY_BASE}site/index.html?cat=${encodeURIComponent(cat)}`, label: cat }
      : { url: GALLERY_BASE, label: '全部图库' };
  }

  /* ---------------- Shard Loader (Cache Storage) ---------------- */
  const DATA_CACHE = 'vph-data-v1';
  const shardCache = new Map();
  const shardPending = new Map();
  const fullBlobById = new Map();

  function fetchShardJson(url) {
    if (!('caches' in window) || !/^https?:$/.test(location.protocol)) {
      return fetch(url).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
    }
    return caches.open(DATA_CACHE).then((cache) =>
      cache.match(url).then((hit) => {
        if (hit) return hit.json();
        return fetch(url).then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          cache.put(url, res.clone()).catch(() => {});
          return res.json();
        });
      }),
    );
  }

  function loadShard(slug) {
    if (!slug) return Promise.resolve({});
    if (shardCache.has(slug)) return Promise.resolve(shardCache.get(slug));
    if (shardPending.has(slug)) return shardPending.get(slug);
    const url = `./prompts/${slug}.json${PROMPTS_VER ? '?v=' + PROMPTS_VER : ''}`;
    const p = fetchShardJson(url)
      .then((map) => {
        shardCache.set(slug, map);
        shardPending.delete(slug);
        for (const [id, e] of Object.entries(map)) {
          const z = e.z === '=' ? '' : e.z || '';
          fullBlobById.set(id, [e.p, z, e.c, e.l, e.a, e.o].filter(Boolean).join(' ').toLowerCase());
        }
        return map;
      })
      .catch((err) => {
        shardPending.delete(slug);
        throw err;
      });
    shardPending.set(slug, p);
    return p;
  }

  function normalizeFullEntry(raw) {
    if (!raw) return null;
    const prompt = raw.p || '';
    const promptZh = raw.z === '=' ? prompt : raw.z || '';
    return {
      prompt,
      promptZh,
      negative: raw.n || '',
      camera: raw.c || '',
      lighting: raw.l || '',
      audio: raw.a || '',
      note: raw.o || '',
    };
  }

  async function getFullPrompt(item) {
    if (!item) return null;
    if (FEATURED_FULL[item.id]) return normalizeFullEntry(FEATURED_FULL[item.id]);
    const cached = shardCache.get(item.shard);
    if (cached && cached[item.id]) return normalizeFullEntry(cached[item.id]);
    const map = await loadShard(item.shard);
    return normalizeFullEntry(map[item.id]);
  }

  function buildFullCopyText(full) {
    if (!full) return '';
    const parts = [];
    if (full.promptZh) parts.push(full.promptZh);
    if (full.prompt && full.prompt !== full.promptZh) parts.push(full.prompt);
    if (full.negative) parts.push('Negative prompt: ' + full.negative);
    return parts.join('\n\n');
  }

  /* ---------------- Metadata Search Blob ---------------- */
  const META_BLOB = new Map(
    WORKS.map((w) => [
      w.id,
      [
        w.id, w.title, w.subtitle, w.category, w.collection, w.museSub,
        w.style, w.models.join(' '), w.aspect, w.aspectBucket,
        w.tags.join(' '), w.refSlots.join(' '), w.excerpt,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    ]),
  );

  /* ---------------- Favorites ---------------- */
  const FAV_KEY = 'vph:favorites:v1';
  let favorites = new Set();
  try { favorites = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); } catch {}
  const persistFav = () => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch {}
  };

  /* ---------------- Unified Clean State ---------------- */
  // state.view: 'all' | 'muse' | 'ref' | 'fav' | 'curated' | 'cat:<categoryName>'
  const PAGE_SIZE = 36;
  const state = {
    view: 'all',
    museSub: '',
    museRefOnly: false,
    refMode: 'all', // 'all' (1765) | 'local' (35 with real refImages)
    model: '',
    aspect: '',
    q: '',
    sort: 'random', // default to random real-frame browsing so first paint is lush real frames!
    seed: Math.floor(Math.random() * 1e9),
    limit: PAGE_SIZE,
  };

  let currentFiltered = [];
  let currentDetailId = null;
  let detailRequestSeq = 0;
  let deepSearchJob = 0;
  let lastColCount = 0;

  // 严格对标在线画廊 3.1s 随机翻牌曲线（60Hz 巡航 2.0s -> 急刹 1.0s）
  const FLIP_DELAYS = [
    67, 67, 67, 67, 67, 67, 67, 67, 67, 67,
    67, 67, 67, 67, 67, 67, 67, 67, 67, 67,
    67, 67, 67, 67, 67, 67, 67, 67, 67, 67,
    83, 100, 125, 160, 217, 333,
  ];
  const FLIP_SCHEDULE = (() => {
    const out = new Array(FLIP_DELAYS.length + 1);
    out[0] = 0;
    for (let i = 0; i < FLIP_DELAYS.length; i++) out[i + 1] = out[i] + FLIP_DELAYS[i];
    return out;
  })();

  let detailRollRaf = 0;
  let detailRollLandTimer = 0;
  let detailRollSession = 0;
  let detailRolling = false;
  let detailRollHistory = [];

  /* ---------------- Decoded Image Cache & Zero-Blank Roll Feeder ---------------- */
  const loadedImgMap = new Map();
  const loadingImgMap = new Map();
  const MAX_LOADED_CACHE = 200;

  function cacheDecodedImg(id, img) {
    if (!id || !img || !img.complete || !img.naturalWidth) return;
    if (!loadedImgMap.has(id) && loadedImgMap.size >= MAX_LOADED_CACHE) {
      const oldest = loadedImgMap.keys().next().value;
      if (oldest) loadedImgMap.delete(oldest);
    }
    loadedImgMap.set(id, img);
  }

  function preloadCover(item) {
    if (!item) return Promise.resolve(null);
    const src = item.cover || item.thumb;
    if (!src) return Promise.resolve(null);
    const hit = loadedImgMap.get(item.id);
    if (hit && hit.complete && hit.naturalWidth) return Promise.resolve(hit);
    if (loadingImgMap.has(item.id)) return loadingImgMap.get(item.id);
    const p = new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      const done = () => {
        loadingImgMap.delete(item.id);
        if (im.naturalWidth > 0) {
          cacheDecodedImg(item.id, im);
          resolve(im);
        } else {
          resolve(null);
        }
      };
      im.onload = () => {
        if (typeof im.decode === 'function') im.decode().catch(() => {}).finally(done);
        else done();
      };
      im.onerror = () => {
        loadingImgMap.delete(item.id);
        resolve(null);
      };
      im.src = src;
    });
    loadingImgMap.set(item.id, p);
    return p;
  }

  function syncVisibleGalleryImgs() {
    const imgs = document.querySelectorAll('#masonryGrid .shot-card');
    imgs.forEach((card) => {
      const id = card.dataset.id;
      const im = card.querySelector('.shot-card__media img');
      if (id && im && im.complete && im.naturalWidth > 0) cacheDecodedImg(id, im);
    });
  }

  function warmRollDeck(pool, count = 16) {
    if (!pool || !pool.length) return;
    const candidates = [];
    const seen = new Set();
    const maxTries = Math.min(pool.length * 2, count * 4);
    for (let i = 0; i < maxTries && candidates.length < count; i++) {
      const w = pool[Math.floor(Math.random() * pool.length)];
      if (!w || seen.has(w.id) || loadedImgMap.has(w.id)) continue;
      seen.add(w.id);
      candidates.push(w);
    }
    let cursor = 0;
    const worker = async () => {
      while (cursor < candidates.length) {
        const w = candidates[cursor++];
        await preloadCover(w);
      }
    };
    Promise.all(Array.from({ length: Math.min(4, candidates.length) }, worker));
  }

  function drawContainedOnCanvas(canvas, img) {
    if (!canvas || !img || !img.naturalWidth || !img.naturalHeight) return false;
    const rect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : null;
    const cssW = Math.max(240, Math.round((rect ? rect.width : 520) - 20));
    const cssH = Math.max(180, Math.round((rect ? rect.height : 280) - 20));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.clearRect(0, 0, targetW, targetH);
    const scale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
    const dw = Math.round(img.naturalWidth * scale);
    const dh = Math.round(img.naturalHeight * scale);
    const dx = Math.round((targetW - dw) / 2);
    const dy = Math.round((targetH - dh) / 2);
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  /**
   * 创建零白屏翻牌帧源：
   * - 优先使用已解码缓存图（0ms 立即起跑）
   * - 同步并发拉取 18 张当前池新鲜图，解码完成后无缝注入滚轮
   * - 绝不向滚轮输出未解码图片，彻底解决公网 67ms 切图导致前面全黑的问题
   */
  function createRollFeeder(pool, target) {
    syncVisibleGalleryImgs();
    const targetReady = preloadCover(target);

    const poolIdSet = new Set(pool.map((w) => w.id));
    const cachedInPool = [];
    for (const [id, im] of loadedImgMap.entries()) {
      if (id !== target.id && poolIdSet.has(id) && im.complete && im.naturalWidth > 0) {
        const w = BY_ID.get(id);
        if (w) cachedInPool.push({ work: w, img: im });
      }
    }
    // 乱序打散缓存池
    for (let i = cachedInPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cachedInPool[i], cachedInPool[j]] = [cachedInPool[j], cachedInPool[i]];
    }

    // 兜底：若刚切换冷门池子导致池内 0 缓存，先借用全站已加载实拍图避免首帧黑屏
    const globalFallback = [];
    if (cachedInPool.length < 4) {
      for (const [id, im] of loadedImgMap.entries()) {
        if (id !== target.id && im.complete && im.naturalWidth > 0) {
          const w = BY_ID.get(id);
          if (w && w.hasRealFrame) globalFallback.push({ work: w, img: im });
        }
      }
    }

    const freshQueue = [];
    const seenFresh = new Set([target.id]);
    const freshPlan = [];
    const tries = Math.min(pool.length * 2, 64);
    for (let i = 0; i < tries && freshPlan.length < 20; i++) {
      const w = pool[Math.floor(Math.random() * pool.length)];
      if (!w || seenFresh.has(w.id) || loadedImgMap.has(w.id)) continue;
      seenFresh.add(w.id);
      freshPlan.push(w);
    }

    let firstBatchResolve = null;
    const firstBatchPromise = new Promise((r) => { firstBatchResolve = r; });
    let freshCursor = 0;
    let alive = true;
    const pump = async () => {
      while (alive && freshCursor < freshPlan.length) {
        const w = freshPlan[freshCursor++];
        const im = await preloadCover(w);
        if (alive && im) {
          freshQueue.push({ work: w, img: im });
          if (freshQueue.length >= 2 && firstBatchResolve) {
            firstBatchResolve();
            firstBatchResolve = null;
          }
        }
      }
      if (firstBatchResolve) {
        firstBatchResolve();
        firstBatchResolve = null;
      }
    };
    Promise.all(Array.from({ length: Math.min(6, freshPlan.length) }, pump));

    // 若当前池已有 >=4 张已解码图，0ms 立即开跑；冷启动最多等 260ms 让池内首批图解码
    const startGate =
      cachedInPool.length >= 4
        ? Promise.resolve()
        : Promise.race([firstBatchPromise, new Promise((r) => setTimeout(r, 260))]);

    const readyBank = cachedInPool.slice();
    let freshIdx = 0;

    return {
      targetReady,
      startGate,
      stop() { alive = false; },
      next(excludeId) {
        // 优先消费刚解码完的新鲜池内图，让每次翻牌画面新鲜丰富
        if (freshIdx < freshQueue.length) {
          const entry = freshQueue[freshIdx++];
          readyBank.push(entry);
          if (entry.work.id !== excludeId) return entry;
        }
        const source = readyBank.length ? readyBank : globalFallback;
        if (source.length === 1) return source[0];
        if (source.length > 1) {
          for (let t = 0; t < 6; t++) {
            const pick = source[Math.floor(Math.random() * source.length)];
            if (pick.work.id !== excludeId) return pick;
          }
          return source[0];
        }
        return { work: target, img: loadedImgMap.get(target.id) || null };
      },
    };
  }

  function hashSeed(str, seed) {
    let h = (seed ^ 0x811c9dc5) >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  /* ---------------- Toast & Clipboard ---------------- */
  let toastTimer = 0;
  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
  }

  async function copyText(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  /* ---------------- Aspect Ratio Calculation ---------------- */
  function cardAspectRatio(item) {
    if (item.width > 0 && item.height > 0) {
      return Math.min(1.85, Math.max(0.56, item.width / item.height));
    }
    const b = item.aspectBucket || '16:9';
    if (b === '9:16' || b === '其他竖屏') return 9 / 16;
    if (b === '2:3') return 2 / 3;
    if (b === '3:4') return 3 / 4;
    if (b === '4:5') return 4 / 5;
    if (b === '1:1') return 1;
    if (b === '4:3') return 4 / 3;
    if (b === '3:2') return 3 / 2;
    if (b === '21:9') return 1.85;
    return 16 / 9;
  }

  function getColumnCount() {
    const w = window.innerWidth;
    if (w >= 1340) return 4;
    if (w >= 720) return 3;
    return 2;
  }

  /* ---------------- Filtering & Sorting ---------------- */
  function matchesQuery(w, tokenGroups) {
    if (!tokenGroups.length) return true;
    const mBlob = META_BLOB.get(w.id) || '';
    const fBlob = fullBlobById.get(w.id) || '';
    return tokenGroups.every((g) => g.some((t) => mBlob.includes(t) || (fBlob && fBlob.includes(t))));
  }

  function computeFiltered() {
    const qRaw = state.q.trim();
    const tokenGroups = qRaw ? qRaw.split(/\s+/).filter(Boolean).map(expandToken) : [];

    const list = WORKS.filter((w) => {
      if (state.view === 'recent') {
        if (!w.isRecent) return false;
      } else if (state.view === 'muse') {
        if (!w.isMuse) return false;
        if (state.museSub && w.museSub !== state.museSub) return false;
        if (state.museRefOnly && w.refSlots.length === 0 && !w.hasLocalRef) return false;
      } else if (state.view === 'ref') {
        if (state.refMode === 'local') {
          if (!w.hasLocalRef) return false;
        } else {
          if (w.refSlots.length === 0 && !w.hasLocalRef) return false;
        }
      } else if (state.view === 'fav') {
        if (!favorites.has(w.id)) return false;
      } else if (state.view === 'curated') {
        if (w.collection !== '精选原库') return false;
      } else if (state.view.startsWith('cat:')) {
        if (w.category !== state.view.slice(4)) return false;
      }

      if (state.model && !w.models.includes(state.model)) return false;
      if (state.aspect && w.aspectBucket !== state.aspect) return false;
      if (!matchesQuery(w, tokenGroups)) return false;
      return true;
    });

    if (state.sort === 'newest') {
      list.sort((a, b) => (b.isRecent ? 1 : 0) - (a.isRecent ? 1 : 0) || (state.view === 'recent' ? a.no - b.no : b.no - a.no));
    } else if (state.sort === 'duration-asc') {
      list.sort((a, b) => {
        const da = typeof a.duration === 'number' ? a.duration : Number.POSITIVE_INFINITY;
        const db = typeof b.duration === 'number' ? b.duration : Number.POSITIVE_INFINITY;
        return da - db || a.no - b.no;
      });
    } else if (state.sort === 'duration-desc') {
      list.sort((a, b) => {
        const da = typeof a.duration === 'number' ? a.duration : Number.NEGATIVE_INFINITY;
        const db = typeof b.duration === 'number' ? b.duration : Number.NEGATIVE_INFINITY;
        return db - da || a.no - b.no;
      });
    } else if (state.sort === 'curated') {
      // 真实画面排前，纯文字入门精校放在后（除非专门看精选原库）
      if (state.view === 'curated') {
        list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.no - b.no);
      } else {
        list.sort((a, b) => (b.hasRealFrame ? 1 : 0) - (a.hasRealFrame ? 1 : 0) || a.no - b.no);
      }
    } else {
      // 随机漫游：真实视频截图始终优先在前，避免首屏出现纯文字占位图
      list.sort((a, b) => {
        if (state.view !== 'curated') {
          const rf = (b.hasRealFrame ? 1 : 0) - (a.hasRealFrame ? 1 : 0);
          if (rf !== 0) return rf;
        }
        return hashSeed(a.id, state.seed) - hashSeed(b.id, state.seed);
      });
    }
    return list;
  }

  function triggerDeepShardSearch() {
    const q = state.q.trim();
    const hint = $('shardHint');
    if (!q) {
      hint.innerHTML = '按 <kbd>/</kbd> 搜索 · 按 <kbd>R</kbd> 3 秒随机翻牌';
      return;
    }
    const targetCat = state.view.startsWith('cat:') ? state.view.slice(4) : '';
    const targetShards = targetCat
      ? [CAT_BY_NAME.get(targetCat)?.slug].filter(Boolean)
      : SHARDS.map((s) => s.slug);
    const missing = targetShards.filter((slug) => !shardCache.has(slug));
    if (!missing.length) {
      hint.textContent = `已检索全部 ${targetShards.length} 个分片正文`;
      return;
    }
    const job = ++deepSearchJob;
    hint.textContent = `正在深度检索分片正文 (0/${missing.length})…`;
    let done = 0;
    const queue = missing.slice();
    const worker = async () => {
      while (queue.length && job === deepSearchJob) {
        const slug = queue.shift();
        try { await loadShard(slug); } catch {}
        done++;
        if (job === deepSearchJob) {
          hint.textContent =
            done < missing.length
              ? `正文检索中 (${done}/${missing.length})…`
              : `已检索全部 ${targetShards.length} 个分片正文`;
          renderGallery();
        }
      }
    };
    Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));
  }

  /* ---------------- URL State & History Stack ---------------- */
  let detailPushDepth = 0;
  let closingFromPopstate = false;

  function isModifiedClick(e) {
    return !!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
  }

  function stateSignature() {
    return JSON.stringify([
      state.view,
      state.museSub,
      state.museRefOnly,
      state.refMode,
      state.model,
      state.aspect,
      state.q.trim(),
      state.sort,
    ]);
  }

  function buildSearchParams(overrides = {}) {
    const view = overrides.view !== undefined ? overrides.view : state.view;
    const museSub = overrides.museSub !== undefined ? overrides.museSub : state.museSub;
    const museRefOnly = overrides.museRefOnly !== undefined ? overrides.museRefOnly : state.museRefOnly;
    const refMode = overrides.refMode !== undefined ? overrides.refMode : state.refMode;
    const model = overrides.model !== undefined ? overrides.model : state.model;
    const aspect = overrides.aspect !== undefined ? overrides.aspect : state.aspect;
    const q = (overrides.q !== undefined ? overrides.q : state.q).trim();
    const sort = overrides.sort !== undefined ? overrides.sort : state.sort;
    const p = overrides.p !== undefined ? overrides.p : currentDetailId;

    const sp = new URLSearchParams();
    if (view.startsWith('cat:')) sp.set('cat', view.slice(4));
    else if (view !== 'all') sp.set('view', view);
    if (view === 'muse' && museSub) sp.set('muse', museSub);
    if (view === 'muse' && museRefOnly) sp.set('mref', '1');
    if (view === 'ref' && refMode === 'local') sp.set('rmode', 'local');
    if (model) sp.set('model', model);
    if (aspect) sp.set('aspect', aspect);
    if (q) sp.set('q', q);
    if (sort && sort !== 'random') sp.set('sort', sort);
    if (p) sp.set('p', p);
    return sp;
  }

  function buildHref(overrides = {}) {
    const qs = buildSearchParams(overrides).toString();
    return './index.html' + (qs ? '?' + qs : '');
  }

  function readURL() {
    const sp = new URLSearchParams(location.search);
    const cat = sp.get('cat') || '';
    const scope = sp.get('scope') || sp.get('view') || '';
    const muse = sp.get('muse') || '';

    if (cat && CAT_BY_NAME.has(cat)) state.view = `cat:${cat}`;
    else if (scope === 'recent') state.view = 'recent';
    else if (scope === 'muse' || muse) state.view = 'muse';
    else if (scope === 'ref') state.view = 'ref';
    else if (scope === 'fav' || sp.get('fav') === '1') state.view = 'fav';
    else if (scope === 'curated' || scope === 'featured') state.view = 'curated';
    else state.view = 'all';

    state.museSub = muse;
    state.museRefOnly = sp.get('mref') === '1';
    state.refMode = sp.get('rmode') === 'local' ? 'local' : 'all';
    state.model = sp.get('model') || '';
    state.aspect = sp.get('aspect') || '';
    state.q = sp.get('q') || '';
    const s = sp.get('sort') || '';
    state.sort = ['random', 'newest', 'curated', 'duration-asc', 'duration-desc'].includes(s)
      ? s
      : (state.view === 'recent' ? 'newest' : 'random');
  }

  function syncURL({ push = false } = {}) {
    try {
      const qs = buildSearchParams().toString();
      const next = location.pathname + (qs ? '?' + qs : '') + location.hash;
      const cur = location.pathname + location.search + location.hash;
      if (next === cur) return false;
      const st = { vph: true, p: currentDetailId || null };
      if (push) history.pushState(st, '', next);
      else history.replaceState(st, '', next);
      return true;
    } catch {
      return false;
    }
  }

  /* ---------------- Render: Clean Single-Source Sidebar ---------------- */
  function renderSidebar() {
    const views = [
      { id: 'all', name: '全部画面', count: WORKS.length },
      ...(RECENT_COUNT > 0 ? [{ id: 'recent', name: '最近更新', count: RECENT_COUNT, isRecent: true }] : []),
      { id: 'muse', name: 'Muse 专区', count: META.museTotal, isMuse: true },
      { id: 'ref', name: '含参考图', count: META.refImageNeeded },
      { id: 'fav', name: '我的收藏', count: favorites.size },
    ];

    $('viewNav').innerHTML = views
      .map((v) => {
        const href = buildHref({ view: v.id, museSub: '', museRefOnly: false, p: null });
        const cls = v.isMuse ? ' nav-item--muse' : v.isRecent ? ' nav-item--recent' : '';
        const dotHtml = v.isMuse
          ? '<span class="led-dot" aria-hidden="true"></span>'
          : v.isRecent
            ? '<span class="recent-dot" aria-hidden="true"></span>'
            : '<span class="nav-item__dot" aria-hidden="true"></span>';
        const countLabel = v.isRecent ? `+${fmt(v.count)}` : fmt(v.count);
        return `<a class="nav-item${state.view === v.id ? ' is-active' : ''}${cls}" href="${esc(href)}" data-view="${v.id}" aria-current="${state.view === v.id ? 'page' : 'false'}">
             <span class="nav-item__left">
               ${dotHtml}
               <span class="nav-item__name">${esc(v.name)}</span>
               ${v.isRecent && LATEST_SHORT ? `<span class="nav-item__date">${esc(LATEST_SHORT)}</span>` : ''}
             </span>
             <span class="nav-item__count">${countLabel}</span>
           </a>`;
      })
      .join('');

    $('catNav').innerHTML = CATS.map((c) => {
      const vid = `cat:${c.name}`;
      const active = state.view === vid;
      const href = buildHref({ view: vid, museSub: '', museRefOnly: false, p: null });
      return `<a class="nav-item${active ? ' is-active' : ''}" href="${esc(href)}" data-view="${esc(vid)}" aria-current="${active ? 'page' : 'false'}">
                <span class="nav-item__left">
                  <span class="nav-item__dot" aria-hidden="true"></span>
                  <span class="nav-item__name">${esc(c.name)}</span>
                </span>
                <span class="nav-item__count">${fmt(c.count)}</span>
              </a>`;
    }).join('');

    const curActive = state.view === 'curated';
    const curHref = buildHref({ view: 'curated', museSub: '', museRefOnly: false, p: null });
    $('curatedNav').innerHTML = `
      <a class="nav-item${curActive ? ' is-active' : ''}" href="${esc(curHref)}" data-view="curated" aria-current="${curActive ? 'page' : 'false'}">
        <span class="nav-item__left">
          <span class="nav-item__dot" aria-hidden="true"></span>
          <span class="nav-item__name">入门精校 · 精选原库</span>
        </span>
        <span class="nav-item__count">${fmt(CURATED_COUNT)}</span>
      </a>`;
  }

  /* ---------------- Render: Masthead & Contextual Subbar ---------------- */
  function renderMastheadAndSubbar() {
    let kicker = '01 // SINGULARITY VIDEO ARCHIVE';
    let title = '全部画面';
    let titleEn = 'Archive';
    let desc = `${fmt(WORKS.length)} 条带真实画面的视频提示词，按原片画幅自然排布，悬停一键复制、点击看完整分镜。`;
    let count = WORKS.length;

    if (state.view === 'recent') {
      kicker = `NEW // LATEST UPDATE · ${LATEST_DATE || 'FRESH'}`;
      title = '最近更新';
      titleEn = 'Fresh';
      desc = `${LATEST_DATE || '本期'} 最新入库 ${fmt(RECENT_COUNT)} 条带实拍封面的视频提示词，涵盖 Kling 4.5、GPT-6.3 Astra、Grok 与 Opus 5.5。`;
      count = RECENT_COUNT;
    } else if (state.view === 'muse') {
      kicker = '02 // MUSE VIDEO DEDICATED';
      title = 'Muse 专区';
      titleEn = 'Studio';
      desc = `汇聚 329 条 Muse 专题与 48 条案例实测（已归并 14 个清晰方向），自拍 Vlog、男友 POV、多镜头卡点与变装。`;
      count = META.museTotal;
    } else if (state.view === 'ref') {
      kicker = '03 // IMAGE-TO-VIDEO REFERENCE';
      title = '含参考图配方';
      titleEn = 'Reference';
      desc = `${fmt(META.refImageNeeded)} 条图生视频/参考图提示词（其中 ${fmt(LOCAL_REF_COUNT)} 条自带本地参考输入图对比，其余可直达在线画廊配图）。`;
      count = state.refMode === 'local' ? LOCAL_REF_COUNT : META.refImageNeeded;
    } else if (state.view === 'fav') {
      kicker = '04 // PERSONAL COLLECTION';
      title = '我的收藏';
      titleEn = 'Saved';
      desc = '保存在本地浏览器中的收藏镜头，支持一键导出纯文本 .txt 提示词合集。';
      count = favorites.size;
    } else if (state.view === 'curated') {
      kicker = 'CURATED // TEXTBOOK SHOTS';
      title = '入门精校';
      titleEn = 'Curated';
      desc = '48 条带完整中英双语、运镜、光影、声音拆解与导演笔记的入门范例。';
      count = CURATED_COUNT;
    } else if (state.view.startsWith('cat:')) {
      const catName = state.view.slice(4);
      const info = CAT_BY_NAME.get(catName);
      kicker = `CATEGORY // ${(info ? info.en : catName).toUpperCase()}`;
      title = catName;
      titleEn = info ? info.en : '';
      desc = info ? info.blurb : '';
      count = info ? info.count : 0;
    }

    $('viewKicker').textContent = kicker;
    $('viewTitle').innerHTML = `${esc(title)}${titleEn ? ` <em>${esc(titleEn)}</em>` : ''}`;
    $('viewDesc').textContent = desc;
    $('viewCount').textContent = `${fmt(count)} SHOTS`;

    // Contextual subbar — ONLY shown when active view actually needs sub-controls!
    const subbar = $('subbar');
    if (state.view === 'recent') {
      subbar.hidden = false;
      const mCounts = new Map();
      for (const w of WORKS) {
        if (!w.isRecent) continue;
        for (const m of w.models) mCounts.set(m, (mCounts.get(m) || 0) + 1);
      }
      const chips = [
        { name: '', label: `全部新增 (${LATEST_SHORT || 'NEW'})`, count: RECENT_COUNT },
        ...[...mCounts.entries()].sort((a, b) => b[1] - a[1]).map(([name, c]) => ({ name, label: name, count: c })),
      ];
      subbar.innerHTML = chips
        .map(
          (c) =>
            `<button type="button" class="sub-pill${state.model === c.name ? ' is-active' : ''}" data-recent-model="${esc(c.name)}">
               <span>${esc(c.label)}</span><b>${fmt(c.count)}</b>
             </button>`,
        )
        .join('');
    } else if (state.view === 'muse') {
      subbar.hidden = false;
      const chips = [
        { name: '', label: '全部 Muse', count: META.museTotal },
        ...MUSE_SUBS.map((s) => ({ name: s.name, label: s.name, count: s.count })),
      ];
      subbar.innerHTML =
        chips
          .map(
            (c) =>
              `<button type="button" class="sub-pill${state.museSub === c.name ? ' is-active' : ''}" data-muse-sub="${esc(c.name)}">
                 <span>${esc(c.label)}</span><b>${fmt(c.count)}</b>
               </button>`,
          )
          .join('') +
        `<label class="sub-check">
           <input type="checkbox" id="museRefOnlyCheck" ${state.museRefOnly ? 'checked' : ''}>
           <span>仅看参考图模板</span>
         </label>`;
    } else if (state.view === 'ref') {
      subbar.hidden = false;
      subbar.innerHTML = `
        <button type="button" class="sub-pill${state.refMode === 'all' ? ' is-active' : ''}" data-ref-mode="all">
          <span>全部参考图配方</span><b>${fmt(META.refImageNeeded)}</b>
        </button>
        <button type="button" class="sub-pill${state.refMode === 'local' ? ' is-active' : ''}" data-ref-mode="local">
          <span>自带实拍参考输入图</span><b>${fmt(LOCAL_REF_COUNT)}</b>
        </button>
        <a class="sub-pill" href="${esc(GALLERY_BASE)}" target="_blank" rel="noopener noreferrer" style="margin-left:auto;text-decoration:none">
          <span>去在线画廊找更多参考图</span><span class="arrow-accent">↗</span>
        </a>`;
    } else if (state.view === 'fav' && favorites.size > 0) {
      subbar.hidden = false;
      subbar.innerHTML = `
        <button type="button" class="sub-pill is-active" id="exportFavBtn">导出全部 ${fmt(favorites.size)} 条收藏为 .txt ↓</button>`;
    } else {
      subbar.hidden = true;
      subbar.innerHTML = '';
    }
  }

  function renderSelects() {
    $('aspectSelect').innerHTML =
      '<option value="">全部画幅</option>' +
      ASPECT_BUCKETS.map((a) => `<option value="${esc(a.name)}">${esc(a.name)}（${fmt(a.count)}）</option>`).join('');

    $('modelSelect').innerHTML =
      `<option value="">全部模型（${MODELS.length}）</option>` +
      MODELS.map((m) => `<option value="${esc(m.name)}">${esc(m.name)}（${fmt(m.count)}）</option>`).join('');

    $('aspectSelect').value = state.aspect;
    $('modelSelect').value = state.model;
    $('sortSelect').value = state.sort;
  }

  /* ---------------- Render: Shortest-Column Natural Masonry Gallery ---------------- */
  function buildCardElement(item) {
    const ratio = cardAspectRatio(item);
    const isFav = favorites.has(item.id);
    const durTxt = typeof item.duration === 'number' ? `${item.duration}s` : '';
    const brTxt = [durTxt, item.aspectBucket || item.aspect].filter(Boolean).join(' · ');
    const metaLeft = item.isMuse ? `Muse · ${item.museSub}` : item.category;
    const metaRight = item.models[0] || '';

    const tlBadges = [];
    if (item.isRecent) tlBadges.push('<span class="micro-tag micro-tag--new">NEW</span>');
    if (item.isMuse && state.view !== 'muse') tlBadges.push('<span class="micro-tag micro-tag--muse"><span class="led-dot" aria-hidden="true"></span>MUSE</span>');
    if (item.hasLocalRef) tlBadges.push(`<span class="micro-tag micro-tag--ref">实图参考 ×${item.refImages.length}</span>`);
    else if (item.refSlots.length) tlBadges.push(`<span class="micro-tag micro-tag--slot">REF ×${item.refSlots.length}</span>`);

    const itemHref = buildHref({ p: item.id });
    const el = document.createElement('article');
    el.className = 'shot-card';
    el.dataset.id = item.id;
    el.innerHTML = `
      <div class="card-hover-ops">
        <button type="button" class="hover-op" data-copy-id="${esc(item.id)}" title="一键复制提示词">复制</button>
        <button type="button" class="hover-op${isFav ? ' is-fav' : ''}" data-fav-id="${esc(item.id)}" aria-pressed="${isFav}" title="${isFav ? '取消收藏' : '收藏'}">★</button>
        <a class="hover-op hover-op--tab" href="${esc(itemHref)}" target="_blank" rel="noopener noreferrer" title="在新标签页打开" aria-label="在新标签页打开《${esc(item.title)}》">↗</a>
      </div>
      <a class="shot-card__media" href="${esc(itemHref)}" style="aspect-ratio:${ratio.toFixed(4)}" data-open-id="${esc(item.id)}" aria-label="查看《${esc(item.title)}》完整提示词（按住 Cmd/Ctrl 或中键可新标签打开）">
        <img src="${esc(item.thumb || item.cover)}" alt="${esc(item.title)}" loading="lazy" decoding="async">
        <span class="shot-card__vignette" aria-hidden="true"></span>
        ${tlBadges.length ? `<div class="card-badge-tl">${tlBadges.join('')}</div>` : ''}
        <div class="card-badge-bl"><span class="shot-no-hover">NO. ${pad4(item.no)}</span></div>
        ${brTxt ? `<div class="card-badge-br"><span class="micro-tag micro-tag--spec">${esc(brTxt)}</span></div>` : ''}
      </a>
      <a class="shot-card__cap" href="${esc(itemHref)}" data-open-id="${esc(item.id)}">
        <h3 class="shot-card__title">${esc(item.title)}</h3>
        <div class="shot-card__meta">
          <span class="shot-card__cat">${esc(metaLeft)}</span>
          <span class="shot-card__model">${esc(metaRight)}</span>
        </div>
      </a>`;
    const imgEl = el.querySelector('.shot-card__media img');
    if (imgEl) {
      if (imgEl.complete && imgEl.naturalWidth > 0) cacheDecodedImg(item.id, imgEl);
      else imgEl.addEventListener('load', () => cacheDecodedImg(item.id, imgEl), { once: true });
    }
    return el;
  }

  function renderGallery() {
    currentFiltered = computeFiltered();
    const visible = currentFiltered.slice(0, state.limit);
    const colCount = getColumnCount();
    lastColCount = colCount;

    const grid = $('masonryGrid');
    grid.innerHTML = '';

    const hasActiveFilter = !!(state.q.trim() || state.model || state.aspect || state.museSub || state.museRefOnly || (state.view === 'ref' && state.refMode === 'local'));
    $('resetFiltersBtn').hidden = !hasActiveFilter;

    $('resultSummary').textContent = currentFiltered.length ? `共 ${fmt(currentFiltered.length)} 条` : '0 条匹配';
    const dParts = [];
    if (visible.length) dParts.push(`已显示 ${fmt(visible.length)}`);
    if (state.aspect) dParts.push(state.aspect);
    if (state.model) dParts.push(state.model);
    if (state.museSub) dParts.push(state.museSub);
    if (state.q.trim()) dParts.push(`「${state.q.trim()}」`);
    $('resultDetail').textContent = dParts.join(' · ');

    const empty = currentFiltered.length === 0;
    $('emptyState').hidden = !empty;
    if (empty) {
      $('emptyTitle').textContent = state.view === 'fav' ? '还没有收藏任何镜头' : '没有找到匹配镜头';
      $('emptyDesc').textContent =
        state.view === 'fav'
          ? '悬停画面点右上角 ★ 即可收藏，随时一键导出 .txt 提示词合集。'
          : '试试放宽搜索词或筛选条件，也可以直接点 3 秒随机翻牌找灵感。';
    } else {
      // 最短列均衡排布（预计算高度比 + 标题区常量，0 跳动）
      const cols = Array.from({ length: colCount }, () => {
        const div = document.createElement('div');
        div.className = 'masonry-col';
        return { el: div, h: 0 };
      });
      for (const item of visible) {
        let best = cols[0];
        for (let i = 1; i < cols.length; i++) if (cols[i].h < best.h) best = cols[i];
        best.el.appendChild(buildCardElement(item));
        best.h += 1 / cardAspectRatio(item) + 0.28;
      }
      const frag = document.createDocumentFragment();
      cols.forEach((c) => frag.appendChild(c.el));
      grid.appendChild(frag);
    }

    const remain = currentFiltered.length - visible.length;
    $('loadMoreWrap').hidden = empty;
    if (!empty) {
      if (remain > 0) {
        $('loadMoreBtn').hidden = false;
        $('loadMoreLabel').textContent = `再加载 ${Math.min(PAGE_SIZE, remain)} 条`;
        $('loadMoreMeta').textContent = `已加载 ${fmt(visible.length)} / ${fmt(currentFiltered.length)} · 触底自动续载`;
      } else {
        $('loadMoreBtn').hidden = true;
        $('loadMoreMeta').textContent = `END OF ARCHIVE · 共 ${fmt(currentFiltered.length)} 条`;
      }
    }
  }

  /* ---------------- Similar Shots ---------------- */
  function findSimilar(item, count = 6) {
    const tagSet = new Set(item.tags);
    const modelSet = new Set(item.models);
    const scored = [];
    for (const w of WORKS) {
      if (w.id === item.id || !w.hasRealFrame) continue;
      let s = 0;
      if (w.category === item.category) s += 4;
      if (item.isMuse && w.isMuse) s += 4;
      if (item.museSub && w.museSub === item.museSub) s += 6;
      if (item.aspectBucket && w.aspectBucket === item.aspectBucket) s += 1;
      for (const t of w.tags) if (tagSet.has(t)) s += 3;
      for (const m of w.models) if (modelSet.has(m)) s += 2;
      if (s >= 4) scored.push({ w, s });
    }
    scored.sort((a, b) => b.s - a.s || a.w.no - b.w.no);
    return scored.slice(0, count).map((x) => x.w);
  }

  /* ---------------- Detail Modal + Real Ref Compare + 3s Spotlight Flip ---------------- */
  function updateDetailNavAndFav() {
    if (!currentDetailId) return;
    const pool = currentFiltered.length ? currentFiltered : WORKS;
    const idx = pool.findIndex((x) => x.id === currentDetailId);
    const item = BY_ID.get(currentDetailId);
    if (!item) return;

    $('detailIndex').textContent = idx >= 0 ? `第 ${fmt(idx + 1)} / ${fmt(pool.length)} 条` : `全库 #${pad4(item.no)}`;
    $('detailPrevBtn').disabled = idx <= 0;
    $('detailNextBtn').disabled = idx < 0 || idx >= pool.length - 1;

    const isFav = favorites.has(item.id);
    $('detailFavBtn').setAttribute('aria-pressed', String(isFav));
    $('detailFavBtn').querySelector('span').textContent = isFav ? '★ 已收藏' : '★ 收藏';
    $('detailRollBackBtn').hidden = detailRollHistory.length < 2;
  }

  let detailFeeder = null;

  function cancelDetailRoll() {
    detailRollSession++;
    if (detailFeeder) {
      detailFeeder.stop();
      detailFeeder = null;
    }
    if (detailRollRaf) {
      cancelAnimationFrame(detailRollRaf);
      detailRollRaf = 0;
    }
    clearTimeout(detailRollLandTimer);
    detailRolling = false;
    $('detailModal').classList.remove('is-rolling', 'is-winner');
    $('detailRerollBtn').classList.remove('is-spin');
    $('detailRollBadge').hidden = true;
    $('detailRollBadge').classList.remove('is-done');
    $('detailCopyAllBtn').disabled = false;
    const canvas = $('detailRollCanvas');
    if (canvas) canvas.hidden = true;
    $('detailMainImg').hidden = false;
  }

  function renderDetailRollFrame(item, decodedImg) {
    $('detailCodeLabel').textContent = `SHOT ${pad4(item.no)} // ${item.category}`;
    $('detailDots').innerHTML = dotWordmarkSVG(pad4(item.no));
    $('detailTitle').textContent = item.title;
    $('detailSubtitle').textContent = item.subtitle;
    const canvas = $('detailRollCanvas');
    if (decodedImg && canvas && drawContainedOnCanvas(canvas, decodedImg)) {
      canvas.hidden = false;
      $('detailMainImg').hidden = true;
    } else if (item.cover || item.thumb) {
      if (canvas) canvas.hidden = true;
      $('detailMainImg').hidden = false;
      $('detailMainImg').src = item.cover || item.thumb;
      $('detailMainImg').alt = item.title;
    }
    $('detailStageTag').textContent = '3 秒随机翻牌中';
    $('detailThumbs').hidden = true;
    $('detailZhBlock').hidden = true;
    $('detailEnBlock').hidden = false;
    $('detailPromptEn').textContent = item.excerpt ? `${item.excerpt}…` : '正在随机翻牌…';
    $('detailNegBlock').hidden = true;
    $('detailFacts').hidden = true;
    $('detailNoteWrap').hidden = true;
    $('detailLoading').hidden = true;
  }

  function rollDetailFlip() {
    const rawPool = currentFiltered.length ? currentFiltered : WORKS;
    const realPool = rawPool.filter((w) => w.hasRealFrame);
    const pool = realPool.length >= 2 ? realPool : rawPool;
    if (!pool.length) return showToast('当前池为空');

    cancelDetailRoll();
    const session = ++detailRollSession;
    detailRolling = true;

    const pickRandom = (excludeId) => {
      if (pool.length === 1) return pool[0];
      let c = pool[Math.floor(Math.random() * pool.length)];
      if (c.id === excludeId) c = pool[(pool.indexOf(c) + 1) % pool.length];
      return c;
    };

    const target = pickRandom(currentDetailId);
    const shardWarm = loadShard(target.shard).catch(() => null);
    const feeder = createRollFeeder(pool, target);
    detailFeeder = feeder;

    const dlg = $('detailModal');
    if (!dlg.open) dlg.showModal();
    dlg.classList.add('is-rolling');
    dlg.classList.remove('is-winner');
    $('detailRerollBtn').classList.add('is-spin');
    $('detailRollBadge').hidden = false;
    $('detailRollBadge').classList.remove('is-done');
    $('detailRollLed').classList.add('is-pulsing');
    $('detailRollText').textContent = '3 秒随机翻牌中…';
    $('detailCopyAllBtn').disabled = true;
    $('detailPrevBtn').disabled = true;
    $('detailNextBtn').disabled = true;

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finishLock = () => {
      if (session !== detailRollSession || !dlg.open) return;
      feeder.stop();
      detailFeeder = null;
      detailRollRaf = 0;
      detailRolling = false;
      const canvas = $('detailRollCanvas');
      if (canvas) canvas.hidden = true;
      $('detailMainImg').hidden = false;
      dlg.classList.remove('is-rolling');
      dlg.classList.add('is-winner');
      $('detailRerollBtn').classList.remove('is-spin');
      $('detailRollBadge').classList.add('is-done');
      $('detailRollLed').classList.remove('is-pulsing');
      $('detailRollText').textContent = 'LOCKED · 已翻牌锁定';
      $('detailCopyAllBtn').disabled = false;

      if (detailRollHistory[detailRollHistory.length - 1] !== target.id) {
        detailRollHistory.push(target.id);
        if (detailRollHistory.length > 30) detailRollHistory.shift();
      }
      openDetail(target.id, { preserveRollBanner: true });
      warmRollDeck(pool, 12);

      detailRollLandTimer = setTimeout(() => {
        if (session !== detailRollSession) return;
        $('detailRollBadge').hidden = true;
        $('detailRollBadge').classList.remove('is-done');
        dlg.classList.remove('is-winner');
      }, 1100);
    };

    if (reduceMotion) {
      Promise.all([shardWarm, Promise.race([feeder.targetReady, new Promise((r) => setTimeout(r, 600))])]).finally(finishLock);
      return;
    }

    feeder.startGate.then(() => {
      if (session !== detailRollSession || !dlg.open) return;
      let startAt = 0;
      let stepIdx = 0;
      let lastId = currentDetailId || '';
      const finalStep = FLIP_DELAYS.length;

      const loop = (now) => {
        if (session !== detailRollSession || !dlg.open) return;
        if (!startAt) startAt = now;
        if (now - startAt >= FLIP_SCHEDULE[stepIdx]) {
          if (stepIdx < finalStep) {
            const entry = feeder.next(lastId);
            lastId = entry.work.id;
            renderDetailRollFrame(entry.work, entry.img);
            if (stepIdx === finalStep - 5) $('detailRollText').textContent = '即将锁定…';
            stepIdx++;
          } else {
            Promise.all([shardWarm, Promise.race([feeder.targetReady, new Promise((r) => setTimeout(r, 600))])]).finally(finishLock);
            return;
          }
        }
        detailRollRaf = requestAnimationFrame(loop);
      };
      detailRollRaf = requestAnimationFrame(loop);
    });
  }

  async function openDetail(id, { preserveRollBanner = false, push = true } = {}) {
    const item = BY_ID.get(id);
    if (!item) return;
    if (!preserveRollBanner) cancelDetailRoll();
    const seq = ++detailRequestSeq;
    currentDetailId = id;
    if (detailRollHistory.length === 0) detailRollHistory.push(id);

    const openTabBtn = $('detailOpenTabBtn');
    if (openTabBtn) openTabBtn.href = buildHref({ p: id });

    $('detailCodeLabel').textContent = `SHOT ${pad4(item.no)} // ${item.category}`;
    $('detailDots').innerHTML = dotWordmarkSVG(pad4(item.no));
    $('detailBadges').innerHTML = [
      item.isMuse ? `<span class="pill pill--live"><span class="led-dot"></span>Muse · ${esc(item.museSub)}</span>` : `<span class="pill">${esc(item.collection)}</span>`,
      item.hasLocalRef ? `<span class="pill pill--ref">含实拍参考图 ×${item.refImages.length}</span>` : item.refSlots.length ? `<span class="pill pill--ref">需参考图 ×${item.refSlots.length}</span>` : '',
    ]
      .filter(Boolean)
      .join('');

    $('detailTitle').textContent = item.title;
    $('detailSubtitle').textContent = item.subtitle;
    const pills = [
      item.category,
      item.style,
      typeof item.duration === 'number' ? `${item.duration}s` : '',
      item.aspect || item.aspectBucket,
      ...item.models,
    ].filter(Boolean);
    $('detailPills').innerHTML = pills.map((p) => `<span class="pill">${esc(p)}</span>`).join('');

    // Left stage: Uncropped cover + real reference input image switcher!
    $('detailMainImg').src = item.cover || item.thumb || '';
    $('detailMainImg').alt = item.title;
    $('detailStageTag').textContent = item.hasRealFrame ? '成片封面画面' : '精校范例封面';

    const thumbsEl = $('detailThumbs');
    if (item.hasLocalRef && item.refImages.length > 0) {
      thumbsEl.hidden = false;
      const slides = [
        { src: item.cover, label: '成片封面' },
        ...item.refImages.map((src, i) => ({ src, label: `参考图 ${i + 1}` })),
      ];
      thumbsEl.innerHTML = slides
        .map(
          (s, i) =>
            `<button type="button" class="ref-thumb-btn${i === 0 ? ' is-active' : ''}" data-slide-src="${esc(s.src)}" data-slide-label="${esc(s.label)}">
               <img src="${esc(s.src)}" alt="${esc(s.label)}" loading="lazy">
               <span>${esc(s.label)}</span>
             </button>`,
        )
        .join('');
    } else {
      thumbsEl.hidden = true;
      thumbsEl.innerHTML = '';
    }

    // Reference bar + Online Gallery smart referral
    const g = galleryTargetFor(item);
    if (item.hasLocalRef) {
      $('detailRefBar').innerHTML = `
        <div class="detail-ref-bar__info">
          <span class="led-dot" aria-hidden="true"></span>
          <span>已附带 <strong>${item.refImages.length} 张真实参考输入图</strong>，点上方缩略图切换对比</span>
        </div>
        <a class="mini-btn" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">更多「${esc(g.label)}」参考图 ↗</a>`;
    } else if (item.refSlots.length > 0) {
      $('detailRefBar').innerHTML = `
        <div class="detail-ref-bar__info">
          <span class="led-dot" aria-hidden="true"></span>
          <span>需配参考图：</span>
          ${item.refSlots.map((s) => `<span class="ref-slot-chip">${esc(s)}</span>`).join('')}
        </div>
        <a class="mini-btn" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">去在线画廊挑「${esc(g.label)}」参考图 ↗</a>`;
    } else {
      $('detailRefBar').innerHTML = `
        <div class="detail-ref-bar__info">
          <span class="led-dot led-dot--muted" aria-hidden="true"></span>
          <span>可直接文生视频；想提升主体一致性可配首帧图</span>
        </div>
        <a class="mini-btn" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">逛在线画廊「${esc(g.label)}」↗</a>`;
    }

    // Similar shots with real thumbnails (semantic links for native new-tab + Back history)
    const sims = findSimilar(item, 6);
    $('detailSimilarWrap').hidden = sims.length === 0;
    $('detailSimilarGrid').innerHTML = sims
      .map(
        (s) =>
          `<a class="sim-card" href="${esc(buildHref({ p: s.id }))}" data-open-id="${esc(s.id)}">
             <img src="${esc(s.thumb || s.cover)}" alt="${esc(s.title)}" loading="lazy">
             <span>${esc(s.title)}</span>
           </a>`,
      )
      .join('');

    $('detailTags').innerHTML = item.tags
      .map((t) => `<a class="tag-btn" href="${esc(buildHref({ q: t, p: null }))}" data-tag-search="${esc(t)}">#${esc(t)}</a>`)
      .join('');

    $('detailZhBlock').hidden = true;
    $('detailEnBlock').hidden = true;
    $('detailNegBlock').hidden = true;
    $('detailFacts').hidden = true;
    $('detailNoteWrap').hidden = true;
    $('detailLoading').hidden = false;

    updateDetailNavAndFav();
    const dlg = $('detailModal');
    if (!dlg.open) dlg.showModal();
    $('detailScroll').scrollTop = 0;
    if (push) {
      if (syncURL({ push: true })) detailPushDepth++;
    } else {
      syncURL({ push: false });
    }

    try {
      const full = await getFullPrompt(item);
      if (seq !== detailRequestSeq || !full) return;
      $('detailLoading').hidden = true;

      const hasZh = !!full.promptZh;
      const hasEn = !!full.prompt && full.prompt !== full.promptZh;
      $('detailZhBlock').hidden = !hasZh;
      $('detailEnBlock').hidden = !hasEn;
      $('detailPromptZh').textContent = full.promptZh || '';
      $('detailPromptEn').textContent = full.prompt || '';

      $('detailNegBlock').hidden = !full.negative;
      $('detailNegative').textContent = full.negative || '';

      const durTxt = [typeof item.duration === 'number' ? `${item.duration} 秒` : '', item.aspect || item.aspectBucket]
        .filter(Boolean)
        .join(' · ');
      const facts = [
        ['factCameraWrap', 'detailCamera', full.camera],
        ['factLightingWrap', 'detailLighting', full.lighting],
        ['factAudioWrap', 'detailAudio', full.audio],
        ['factDurWrap', 'detailDur', durTxt],
      ];
      let visibleFacts = 0;
      for (const [wrapId, valId, val] of facts) {
        const show = !!val;
        $(wrapId).hidden = !show;
        $(valId).textContent = val || '';
        if (show) visibleFacts++;
      }
      $('detailFacts').hidden = visibleFacts === 0;

      $('detailNoteWrap').hidden = !full.note;
      $('detailNote').textContent = full.note || '';
    } catch {
      if (seq !== detailRequestSeq) return;
      $('detailLoading').hidden = true;
      $('detailEnBlock').hidden = false;
      $('detailPromptEn').textContent = item.excerpt + '（分片加载失败，请通过本地服务器访问）';
    }
  }

  function stepDetail(dir) {
    const pool = currentFiltered.length ? currentFiltered : WORKS;
    const idx = pool.findIndex((x) => x.id === currentDetailId);
    if (idx < 0) return;
    const next = idx + dir;
    if (next >= 0 && next < pool.length) openDetail(pool[next].id);
  }

  /* ---------------- Fullscreen 3-Second Spotlight Flip Modal ---------------- */
  const PICK_POOLS = [
    { id: 'current', label: '当前视图', get: () => (currentFiltered.length ? currentFiltered : WORKS) },
    { id: 'real', label: '全部实拍画面', get: () => WORKS.filter((w) => w.hasRealFrame) },
    { id: 'muse', label: 'Muse 专区', get: () => WORKS.filter((w) => w.isMuse) },
    { id: 'ref', label: '含参考图', get: () => WORKS.filter((w) => w.refSlots.length > 0 || w.hasLocalRef) },
    { id: '16:9', label: '横屏 16:9', get: () => WORKS.filter((w) => w.hasRealFrame && w.aspectBucket === '16:9') },
    { id: '9:16', label: '竖屏 9:16', get: () => WORKS.filter((w) => w.hasRealFrame && w.aspectBucket === '9:16') },
  ];

  const pickState = {
    poolId: 'real',
    keyword: '',
    phase: 'idle',
    current: null,
    history: [],
    historyIdx: -1,
    rafId: 0,
    session: 0,
    feeder: null,
  };

  function cancelPickRoll() {
    pickState.session++;
    cancelAnimationFrame(pickState.rafId);
    pickState.rafId = 0;
    if (pickState.feeder) {
      pickState.feeder.stop();
      pickState.feeder = null;
    }
  }

  function getPickPool(poolId = pickState.poolId, kw = pickState.keyword) {
    const def = PICK_POOLS.find((p) => p.id === poolId) || PICK_POOLS[1];
    const base = def.get();
    const q = kw.trim();
    const groups = q ? q.split(/\s+/).filter(Boolean).map(expandToken) : [];
    return groups.length ? base.filter((w) => matchesQuery(w, groups)) : base;
  }

  function renderPickConsole() {
    const pool = getPickPool();
    const def = PICK_POOLS.find((p) => p.id === pickState.poolId) || PICK_POOLS[1];
    const rolling = pickState.phase === 'rolling';
    const hasResult = pickState.phase === 'result' && !!pickState.current;

    $('pickPoolKicker').textContent = `POOL // ${def.label}`;
    $('pickPoolStatus').textContent = rolling ? '3 秒随机翻牌中…' : hasResult ? 'LOCKED · 已锁定' : `候选池 ${fmt(pool.length)} 条`;
    $('pickTopLed').classList.toggle('is-pulsing', rolling);
    $('pickTopLed').classList.toggle('led-dot--off', pool.length === 0);
    $('pickChipLed').classList.toggle('is-pulsing', rolling);
    $('pickChipLed').classList.toggle('led-dot--off', pool.length === 0);

    $('pickPoolGrid').innerHTML = PICK_POOLS.map((p) => {
      const cnt = getPickPool(p.id, pickState.keyword).length;
      const sel = p.id === pickState.poolId;
      return `<button type="button" role="radio" aria-checked="${sel}" class="sub-pill${sel ? ' is-active' : ''}" data-pick-pool="${p.id}" ${rolling ? 'disabled' : ''}>
                <span>${esc(p.label)}</span><b>${fmt(cnt)}</b>
              </button>`;
    }).join('');

    $('pickEmptyAlert').hidden = pool.length > 0;
    $('pickRollBtn').disabled = rolling || pool.length === 0;
    $('pickRollLabel').textContent = rolling ? '3 秒翻牌中…' : hasResult ? '再翻一条' : '开始 3 秒随机翻牌';

    $('pickSecondaryBtns').hidden = !hasResult;
    $('pickInspectBtn').hidden = !hasResult;
    $('pickQuickBar').hidden = !hasResult;
    $('pickBackBtn').disabled = !hasResult || pickState.historyIdx <= 0;
    $('pickQuickBackBtn').disabled = !hasResult || pickState.historyIdx <= 0;

    $('pickStageHint').textContent = hasResult ? '已锁定，直接复制提示词或查看完整分镜。' : rolling ? '60fps 高速抽帧中…' : '圈好池子，按下开摇或按 R。';
    $('pickStageMeta').textContent = hasResult && pickState.current ? `SHOT ${pad4(pickState.current.no)}` : `${fmt(pool.length)} IN POOL`;

    const hWrap = $('pickHistoryWrap');
    hWrap.hidden = pickState.history.length === 0;
    if (pickState.history.length) {
      const start = Math.max(0, pickState.history.length - 8);
      $('pickHistoryTrack').innerHTML = pickState.history
        .slice(start)
        .map((item, off) => {
          const idx = start + off;
          return `<button type="button" class="pick__history-pill${idx === pickState.historyIdx ? ' is-active' : ''}" data-pick-jump="${idx}" ${rolling ? 'disabled' : ''}>#${pad4(item.no)}</button>`;
        })
        .join('');
    }
  }

  function ensurePickCardDOM() {
    const wrap = $('pickCardWrap');
    let card = wrap.querySelector('.pick-card');
    if (card) return card;
    wrap.innerHTML = `
      <article class="pick-card">
        <div class="pick-card__bar">
          <span data-pk="code"></span>
          <span class="pick-card__state">
            <span data-pk="state"></span>
            <span class="led-dot" data-pk="led"></span>
          </span>
        </div>
        <div class="pick-card__media">
          <canvas class="roll-canvas" data-pk="canvas" hidden aria-hidden="true"></canvas>
          <img data-pk="img" alt="" decoding="async">
        </div>
        <div class="pick-card__body">
          <h3 data-pk="title"></h3>
          <p class="pick-card__excerpt" data-pk="excerpt"></p>
          <dl class="pick-card__stats">
            <div><dt>CATEGORY</dt><dd data-pk="cat"></dd></div>
            <div><dt>ASPECT</dt><dd data-pk="aspect"></dd></div>
            <div><dt>DURATION</dt><dd data-pk="dur"></dd></div>
            <div><dt>MODEL</dt><dd data-pk="model"></dd></div>
          </dl>
        </div>
      </article>`;
    return wrap.querySelector('.pick-card');
  }

  function renderPickCard(decodedImg = null) {
    const wrap = $('pickCardWrap');
    const item = pickState.current;
    const def = PICK_POOLS.find((p) => p.id === pickState.poolId) || PICK_POOLS[1];

    if (!item) {
      const pool = getPickPool();
      wrap.innerHTML = `
        <div class="pick-placeholder">
          <div class="pick-placeholder__dots">${dotWordmarkSVG(pool.length > 0 ? '?' : '000')}</div>
          <strong>${pool.length > 0 ? '池子圈好了，开始翻牌。' : '当前池为空'}</strong>
        </div>`;
      return;
    }

    const rolling = pickState.phase === 'rolling';
    const card = ensurePickCardDOM();
    card.classList.toggle('pick-card--rolling', rolling);
    card.classList.toggle('pick-card--landed', !rolling);

    card.querySelector('[data-pk="code"]').textContent = `SHOT ${pad4(item.no)}`;
    card.querySelector('[data-pk="state"]').textContent = rolling ? 'ROLLING // 翻牌中' : `LOCKED // ${def.label}`;
    card.querySelector('[data-pk="led"]').classList.toggle('is-pulsing', rolling);
    card.querySelector('[data-pk="title"]').textContent = item.title;
    card.querySelector('[data-pk="excerpt"]').textContent = item.excerpt;
    card.querySelector('[data-pk="cat"]').textContent = item.museSub || item.category;
    card.querySelector('[data-pk="aspect"]').textContent = item.aspectBucket || item.aspect || '—';
    card.querySelector('[data-pk="dur"]').textContent = typeof item.duration === 'number' ? item.duration + 's' : '—';
    card.querySelector('[data-pk="model"]').textContent = item.models[0] || '—';

    const canvas = card.querySelector('[data-pk="canvas"]');
    const imgEl = card.querySelector('[data-pk="img"]');
    const cachedIm = decodedImg || loadedImgMap.get(item.id) || null;

    if (rolling && cachedIm && drawContainedOnCanvas(canvas, cachedIm)) {
      canvas.hidden = false;
      imgEl.hidden = true;
    } else {
      canvas.hidden = true;
      imgEl.hidden = false;
      const src = item.cover || item.thumb || '';
      if (imgEl.getAttribute('src') !== src) imgEl.src = src;
      imgEl.alt = item.title;
    }
  }

  function rollPick() {
    const pool = getPickPool();
    if (!pool.length) {
      renderPickConsole();
      renderPickCard();
      return;
    }
    cancelPickRoll();
    const session = pickState.session;

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pickRandom = (excludeId) => {
      if (pool.length === 1) return pool[0];
      let c = pool[Math.floor(Math.random() * pool.length)];
      if (c.id === excludeId) c = pool[(pool.indexOf(c) + 1) % pool.length];
      return c;
    };

    const target = pickRandom(pickState.current?.id);
    loadShard(target.shard).catch(() => {});
    const feeder = createRollFeeder(pool, target);
    pickState.feeder = feeder;

    const land = (chosen) => {
      if (session !== pickState.session) return;
      feeder.stop();
      pickState.feeder = null;
      pickState.rafId = 0;
      pickState.phase = 'result';
      pickState.current = chosen;
      pickState.history = pickState.history.slice(0, pickState.historyIdx + 1);
      pickState.history.push(chosen);
      pickState.historyIdx = pickState.history.length - 1;
      renderPickConsole();
      renderPickCard(loadedImgMap.get(chosen.id) || null);
      warmRollDeck(pool, 14);
    };

    if (reduceMotion) {
      Promise.race([feeder.targetReady, new Promise((r) => setTimeout(r, 600))]).finally(() => land(target));
      return;
    }

    pickState.phase = 'rolling';
    renderPickConsole();
    // 若已有已解码图，立刻画出首帧避免任何一毫秒空白
    const initialEntry = feeder.next(pickState.current?.id);
    if (initialEntry && initialEntry.img) {
      pickState.current = initialEntry.work;
      renderPickCard(initialEntry.img);
    }

    feeder.startGate.then(() => {
      if (session !== pickState.session) return;
      let startAt = 0;
      let stepIdx = 0;
      const finalStep = FLIP_DELAYS.length;

      const tick = (now) => {
        if (session !== pickState.session) return;
        if (!startAt) startAt = now;
        if (now - startAt >= FLIP_SCHEDULE[stepIdx]) {
          if (stepIdx < finalStep) {
            const entry = feeder.next(pickState.current?.id);
            pickState.current = entry.work;
            renderPickCard(entry.img);
            if (stepIdx === finalStep - 5) $('pickPoolStatus').textContent = '即将锁定…';
            stepIdx++;
          } else {
            Promise.race([feeder.targetReady, new Promise((r) => setTimeout(r, 600))]).finally(() => land(target));
            return;
          }
        }
        pickState.rafId = requestAnimationFrame(tick);
      };
      pickState.rafId = requestAnimationFrame(tick);
    });
  }

  function openPickModal(poolId) {
    if (poolId) pickState.poolId = poolId;
    else if (state.view === 'muse') pickState.poolId = 'muse';
    else if (state.view === 'ref') pickState.poolId = 'ref';
    else if (state.view !== 'all' || state.q || state.model || state.aspect) pickState.poolId = 'current';
    else pickState.poolId = 'real';

    const dlg = $('pickModal');
    if (!dlg.open) dlg.showModal();
    renderPickConsole();
    renderPickCard();
    rollPick();
  }

  /* ---------------- Formula Modal ---------------- */
  function renderFormulaModal() {
    if (!GUIDE.parts) return;
    $('formulaEyebrow').textContent = 'PROMPT FORMULA // 7 段视频提示词公式';
    $('formulaModalTitle').textContent = (GUIDE.title || '').replace(/\n/g, ' ');
    $('formulaLead').textContent = GUIDE.lead || '';
    $('formulaParts').innerHTML = GUIDE.parts
      .map(
        (p) => `
        <article class="formula-card">
          <div class="formula-card__top"><strong>${esc(p.n)}</strong><span>${esc(p.en)}</span></div>
          <h3>${esc(p.zh)}</h3>
          <p>${esc(p.body)}</p>
          <code>${esc(p.example)}</code>
        </article>`,
      )
      .join('');
    $('formulaMistakes').innerHTML = (GUIDE.mistakes || [])
      .map(
        (m) => `
        <div class="mistake-item">
          <span class="mistake-bad">${esc(m.bad)}</span>
          <span class="mistake-good">${esc(m.good)}</span>
          <p class="mistake-why">${esc(m.why)}</p>
        </div>`,
      )
      .join('');
    $('formulaChecklist').innerHTML = (GUIDE.checklist || []).map((c) => `<li>${esc(c)}</li>`).join('');
  }

  /* ---------------- Favorites & Export ---------------- */
  function toggleFavorite(id) {
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    persistFav();
    renderSidebar();
    renderMastheadAndSubbar();
    renderGallery();
    updateDetailNavAndFav();
  }

  let copyCountSession = 0;

  async function copyPromptById(id) {
    const item = BY_ID.get(id);
    if (!item) return;
    try {
      const full = await getFullPrompt(item);
      const ok = await copyText(buildFullCopyText(full) || item.excerpt);
      if (ok) {
        copyCountSession++;
        showToast(
          copyCountSession === 1
            ? `已复制《${item.title}》 · 觉得好用欢迎右上角点颗 ★`
            : `已复制《${item.title}》提示词`,
        );
      } else {
        showToast('复制失败');
      }
    } catch {
      const ok = await copyText(item.excerpt);
      showToast(ok ? '已复制摘要' : '复制失败');
    }
  }

  async function copyRemixPromptById(id) {
    const item = BY_ID.get(id);
    if (!item) return;
    try {
      const full = await getFullPrompt(item);
      const body = buildFullCopyText(full) || item.excerpt;
      const tpl = [
        '请你作为专业 AI 视频分镜导演，保留下面参考提示词的景别、运镜、光影质感与时间轴节奏，帮我把主体 / 场景 / 服装替换成我的新需求：',
        '【在这里填入你的新主体或产品，例如：穿白色风衣的女孩 / 银色蓝牙耳机】',
        '',
        `目标模型：${item.models.join(' / ')} · 画幅：${item.aspect || item.aspectBucket || '16:9'}${typeof item.duration === 'number' ? ` · 时长：${item.duration}s` : ''}`,
        '请输出：1) 改写后的中文分镜提示词；2) 可直接复制投喂的英文提示词。',
        '',
        '--- 原始参考提示词 ---',
        body,
      ].join('\n');
      const ok = await copyText(tpl);
      showToast(ok ? '已复制 AI 二创改写模板，直接发给 AI 替换主体即可' : '复制失败');
    } catch {
      showToast('复制失败');
    }
  }

  function hydrateLiveStarCount() {
    const cacheKey = 'vph:gh_stars:v1';
    const applyCount = (n) => {
      if (!Number.isFinite(n) || n <= 0) return;
      const el1 = $('headerStarCount');
      const el2 = $('sideStarCount');
      if (el1) el1.textContent = fmt(n);
      if (el2) el2.textContent = `${fmt(n)} ↗`;
    };
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && Date.now() - cached.ts < 600000) {
        applyCount(cached.n);
        return;
      }
    } catch {}
    if (!/^https?:$/.test(location.protocol)) return;
    fetch('https://api.github.com/repos/lukaizj/video-prompt-hub', { headers: { Accept: 'application/vnd.github+json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.stargazers_count === 'number') {
          applyCount(data.stargazers_count);
          try { sessionStorage.setItem(cacheKey, JSON.stringify({ n: data.stargazers_count, ts: Date.now() })); } catch {}
        }
      })
      .catch(() => {});
  }

  async function exportFavoritesTxt() {
    if (!favorites.size) return showToast('收藏夹为空');
    showToast('正在导出收藏提示词…');
    const items = WORKS.filter((w) => favorites.has(w.id));
    const blocks = [];
    for (const item of items) {
      let full = null;
      try { full = await getFullPrompt(item); } catch {}
      blocks.push(
        [
          `=== SHOT ${pad4(item.no)} · ${item.title} (${item.subtitle}) ===`,
          `分类: ${item.category} | 模型: ${item.models.join(', ')} | 画幅: ${item.aspect || item.aspectBucket || '—'} | 时长: ${item.duration ?? '—'}s`,
          '',
          full ? buildFullCopyText(full) : item.excerpt,
          full && full.note ? `\n导演笔记: ${full.note}` : '',
        ].join('\n'),
      );
    }
    const blob = new Blob([blocks.join('\n\n' + '-'.repeat(60) + '\n\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `video-prompt-hub-favorites-${items.length}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    showToast(`已导出 ${items.length} 条收藏`);
  }

  /* ---------------- Mobile Sidebar Drawer ---------------- */
  function setSidebarOpen(open) {
    $('sidebar').classList.toggle('is-open', open);
    $('sidebarBackdrop').hidden = !open;
  }

  /* ---------------- State Update Pipeline ---------------- */
  function applyChange({ resetLimit = true, searchShards = false, scrollTop = false, push = false } = {}) {
    if (resetLimit) state.limit = PAGE_SIZE;
    renderSidebar();
    renderMastheadAndSubbar();
    renderGallery();
    syncURL({ push });
    if (searchShards) triggerDeepShardSearch();
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetFilters() {
    state.museSub = '';
    state.museRefOnly = false;
    state.refMode = 'all';
    state.model = '';
    state.aspect = '';
    state.q = '';
    $('searchInput').value = '';
    $('searchClearBtn').hidden = true;
    $('searchKbd').hidden = false;
    renderSelects();
    applyChange({ resetLimit: true, searchShards: true, push: true });
  }

  /* ---------------- Events ---------------- */
  function bindEvents() {
    // Global delegated clicks
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-contact]')) {
        setSidebarOpen(false);
        $('contactModal').showModal();
        return;
      }
      const copyBtn = e.target.closest('[data-copy-id]');
      if (copyBtn) {
        e.stopPropagation();
        copyPromptById(copyBtn.dataset.copyId);
        return;
      }
      const favBtn = e.target.closest('[data-fav-id]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.dataset.favId);
        return;
      }
      const openBtn = e.target.closest('[data-open-id]');
      if (openBtn) {
        if (isModifiedClick(e)) return; // Cmd/Ctrl/Shift/Middle click -> 原生新标签打开
        e.preventDefault();
        openDetail(openBtn.dataset.openId, { push: true });
      }
    });

    // Sidebar navigation (single-source, supports Cmd/Ctrl/Middle click new tab + Back history)
    $('sidebar').addEventListener('click', (e) => {
      const nav = e.target.closest('[data-view]');
      if (!nav) return;
      if (isModifiedClick(e)) return;
      e.preventDefault();
      const prevView = state.view;
      state.view = nav.dataset.view;
      state.museSub = '';
      state.museRefOnly = false;
      if (prevView === 'recent' && state.view !== 'recent') {
        state.model = '';
        if (state.sort === 'newest') state.sort = 'random';
      } else if (state.view === 'recent' && prevView !== 'recent') {
        state.model = '';
        state.sort = 'newest';
      }
      renderSelects();
      setSidebarOpen(false);
      applyChange({ resetLimit: true, searchShards: !!state.q.trim(), scrollTop: true, push: true });
    });

    $('mobileMenuBtn').addEventListener('click', () => setSidebarOpen(true));
    $('sidebarCloseBtn').addEventListener('click', () => setSidebarOpen(false));
    $('sidebarBackdrop').addEventListener('click', () => setSidebarOpen(false));

    // Masthead actions
    $('headerFlipBtn').addEventListener('click', () => openPickModal());
    $('emptyFlipBtn').addEventListener('click', () => openPickModal());
    $('openFormulaBtn').addEventListener('click', () => $('formulaModal').showModal());
    $('formulaCloseBtn').addEventListener('click', () => $('formulaModal').close());
    $('formulaModal').addEventListener('click', (e) => { if (e.target === $('formulaModal')) $('formulaModal').close(); });

    // Toolbar search & selects
    let searchTimer = 0;
    const syncSearchIcons = () => {
      const hasVal = $('searchInput').value.length > 0;
      $('searchClearBtn').hidden = !hasVal;
      $('searchKbd').hidden = hasVal;
    };
    $('searchInput').addEventListener('input', () => {
      syncSearchIcons();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.q = $('searchInput').value.trim();
        applyChange({ resetLimit: true, searchShards: true });
      }, 130);
    });
    $('searchInput').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        $('searchInput').value = '';
        syncSearchIcons();
        state.q = '';
        applyChange({ resetLimit: true, searchShards: true });
      }
    });
    $('searchClearBtn').addEventListener('click', () => {
      $('searchInput').value = '';
      syncSearchIcons();
      state.q = '';
      applyChange({ resetLimit: true, searchShards: true });
      $('searchInput').focus();
    });

    $('aspectSelect').addEventListener('change', (e) => { state.aspect = e.target.value; applyChange({ push: true }); });
    $('modelSelect').addEventListener('change', (e) => { state.model = e.target.value; applyChange({ push: true }); });
    $('sortSelect').addEventListener('change', (e) => {
      state.sort = e.target.value;
      if (state.sort === 'random') state.seed = Math.floor(Math.random() * 1e9);
      applyChange({ push: true });
    });
    $('shuffleBtn').addEventListener('click', () => {
      state.sort = 'random';
      state.seed = Math.floor(Math.random() * 1e9);
      $('sortSelect').value = 'random';
      applyChange();
      showToast('已换一批新画面');
    });

    // Contextual subbar events (Muse directions, Ref mode, Export fav)
    $('subbar').addEventListener('click', (e) => {
      const recM = e.target.closest('[data-recent-model]');
      if (recM) {
        state.model = recM.dataset.recentModel;
        $('modelSelect').value = state.model;
        applyChange({ push: true });
        return;
      }
      const ms = e.target.closest('[data-muse-sub]');
      if (ms) { state.museSub = ms.dataset.museSub; applyChange({ push: true }); return; }
      const rm = e.target.closest('[data-ref-mode]');
      if (rm) { state.refMode = rm.dataset.refMode; applyChange({ push: true }); return; }
      if (e.target.closest('#exportFavBtn')) { exportFavoritesTxt(); }
    });
    $('subbar').addEventListener('change', (e) => {
      if (e.target.id === 'museRefOnlyCheck') {
        state.museRefOnly = e.target.checked;
        applyChange({ push: true });
      }
    });

    $('resetFiltersBtn').addEventListener('click', resetFilters);
    $('emptyResetBtn').addEventListener('click', () => {
      state.view = 'all';
      resetFilters();
    });

    $('loadMoreBtn').addEventListener('click', () => {
      state.limit += PAGE_SIZE;
      renderGallery();
    });

    // Infinite scroll
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((en) => en.isIntersecting) && currentFiltered.length > state.limit) {
            state.limit += PAGE_SIZE;
            renderGallery();
          }
        },
        { rootMargin: '360px 0px' },
      );
      io.observe($('infiniteSentinel'));
    }

    // Re-layout masonry columns cleanly on breakpoint change
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (getColumnCount() !== lastColCount) renderGallery();
      }, 150);
    });

    // Detail modal events
    const detailDlg = $('detailModal');
    $('detailCloseBtn').addEventListener('click', () => detailDlg.close());
    detailDlg.addEventListener('click', (e) => {
      if (e.target === detailDlg) { detailDlg.close(); return; }
      const slideBtn = e.target.closest('[data-slide-src]');
      if (slideBtn) {
        $('detailMainImg').src = slideBtn.dataset.slideSrc;
        $('detailStageTag').textContent = slideBtn.dataset.slideLabel;
        detailDlg.querySelectorAll('.ref-thumb-btn').forEach((b) => b.classList.toggle('is-active', b === slideBtn));
        return;
      }
      const tagBtn = e.target.closest('[data-tag-search]');
      if (tagBtn) {
        if (isModifiedClick(e)) return;
        e.preventDefault();
        const tag = tagBtn.dataset.tagSearch;
        closingFromPopstate = true;
        detailPushDepth = 0;
        detailDlg.close();
        closingFromPopstate = false;
        currentDetailId = null;
        state.q = tag;
        $('searchInput').value = tag;
        syncSearchIcons();
        applyChange({ resetLimit: true, searchShards: true, scrollTop: true, push: true });
        return;
      }
      const partBtn = e.target.closest('[data-copy-part]');
      if (partBtn && currentDetailId) {
        const item = BY_ID.get(currentDetailId);
        getFullPrompt(item).then((full) => {
          if (!full) return;
          const text = partBtn.dataset.copyPart === 'zh' ? full.promptZh : partBtn.dataset.copyPart === 'en' ? full.prompt : full.negative;
          copyText(text).then((ok) => showToast(ok ? '已复制' : '复制失败'));
        });
      }
    });
    detailDlg.addEventListener('close', () => {
      cancelDetailRoll();
      currentDetailId = null;
      if (closingFromPopstate) return;
      if (detailPushDepth === 1) {
        detailPushDepth = 0;
        history.back();
      } else if (detailPushDepth > 1) {
        detailPushDepth = 0;
        syncURL({ push: true });
      } else {
        syncURL({ push: false });
      }
    });
    $('detailCopyAllBtn').addEventListener('click', () => { if (currentDetailId && !detailRolling) copyPromptById(currentDetailId); });
    $('detailRemixBtn').addEventListener('click', () => { if (currentDetailId && !detailRolling) copyRemixPromptById(currentDetailId); });
    $('detailRerollBtn').addEventListener('click', () => { if (!detailRolling) rollDetailFlip(); });
    $('detailRollBackBtn').addEventListener('click', () => {
      if (detailRolling || detailRollHistory.length < 2) return;
      detailRollHistory.pop();
      const prevId = detailRollHistory[detailRollHistory.length - 1];
      if (prevId) openDetail(prevId);
    });
    $('detailFavBtn').addEventListener('click', () => { if (currentDetailId) toggleFavorite(currentDetailId); });
    $('detailPrevBtn').addEventListener('click', () => stepDetail(-1));
    $('detailNextBtn').addEventListener('click', () => stepDetail(1));

    // Pick modal events
    const pickDlg = $('pickModal');
    $('pickCloseBtn').addEventListener('click', () => pickDlg.close());
    pickDlg.addEventListener('click', (e) => {
      if (e.target === pickDlg) { pickDlg.close(); return; }
      const poolBtn = e.target.closest('[data-pick-pool]');
      if (poolBtn && pickState.phase !== 'rolling') {
        pickState.poolId = poolBtn.dataset.pickPool;
        pickState.history = [];
        pickState.historyIdx = -1;
        pickState.phase = 'idle';
        pickState.current = null;
        renderPickConsole();
        renderPickCard();
        return;
      }
      const jumpBtn = e.target.closest('[data-pick-jump]');
      if (jumpBtn && pickState.phase !== 'rolling') {
        const idx = Number(jumpBtn.dataset.pickJump);
        if (idx >= 0 && idx < pickState.history.length) {
          pickState.historyIdx = idx;
          pickState.current = pickState.history[idx];
          pickState.phase = 'result';
          renderPickConsole();
          renderPickCard();
        }
      }
    });
    pickDlg.addEventListener('close', cancelPickRoll);
    $('pickKeywordInput').addEventListener('input', (e) => {
      pickState.keyword = e.target.value;
      $('pickKeywordClear').hidden = !pickState.keyword;
      renderPickConsole();
    });
    $('pickKeywordClear').addEventListener('click', () => {
      pickState.keyword = '';
      $('pickKeywordInput').value = '';
      $('pickKeywordClear').hidden = true;
      renderPickConsole();
    });
    $('pickRollBtn').addEventListener('click', rollPick);
    $('pickAgainBtn').addEventListener('click', rollPick);
    $('pickQuickRollBtn').addEventListener('click', rollPick);
    const stepPickBack = () => {
      if (pickState.historyIdx > 0) {
        pickState.historyIdx--;
        pickState.current = pickState.history[pickState.historyIdx];
        pickState.phase = 'result';
        renderPickConsole();
        renderPickCard();
      }
    };
    $('pickBackBtn').addEventListener('click', stepPickBack);
    $('pickQuickBackBtn').addEventListener('click', stepPickBack);
    const copyCurPick = () => { if (pickState.current) copyPromptById(pickState.current.id); };
    $('pickCopyBtn').addEventListener('click', copyCurPick);
    $('pickQuickCopyBtn').addEventListener('click', copyCurPick);
    $('pickInspectBtn').addEventListener('click', () => {
      if (!pickState.current) return;
      const id = pickState.current.id;
      pickDlg.close();
      openDetail(id);
    });

    // Contact modal
    const contactDlg = $('contactModal');
    $('contactCloseBtn').addEventListener('click', () => contactDlg.close());
    contactDlg.addEventListener('click', (e) => { if (e.target === contactDlg) contactDlg.close(); });
    $('copyWxBtn').addEventListener('click', () => copyText('lukai391424').then((ok) => showToast(ok ? '已复制微信号 lukai391424' : '复制失败')));
    $('copyMpBtn').addEventListener('click', () => copyText('奇点造物所').then((ok) => showToast(ok ? '已复制公众号「奇点造物所」' : '复制失败')));

    // Global keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (e.key === '/' && !typing && !detailDlg.open && !pickDlg.open && !contactDlg.open && !$('formulaModal').open) {
        e.preventDefault();
        $('searchInput').focus();
        $('searchInput').select();
        return;
      }
      if ((e.key === 'r' || e.key === 'R') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !contactDlg.open && !$('formulaModal').open) {
        e.preventDefault();
        if (detailDlg.open) { if (!detailRolling) rollDetailFlip(); }
        else if (pickDlg.open) rollPick();
        else openPickModal();
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && detailDlg.open && currentDetailId) {
        e.preventDefault();
        toggleFavorite(currentDetailId);
        return;
      }
      if (detailDlg.open) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepDetail(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepDetail(1); }
      }
    });

    // Back to top
    const toTop = $('toTopBtn');
    window.addEventListener('scroll', () => { toTop.classList.toggle('is-visible', window.scrollY > 700); }, { passive: true });
    toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

    // Popstate full sync (supports Back/Forward across detail modal, similar shots, and views without losing scroll)
    window.addEventListener('popstate', () => {
      const prevSig = stateSignature();
      readURL();
      const nextSig = stateSignature();
      if (prevSig !== nextSig) {
        $('searchInput').value = state.q;
        syncSearchIcons();
        renderSelects();
        renderSidebar();
        renderMastheadAndSubbar();
        renderGallery();
        if (state.q.trim()) triggerDeepShardSearch();
      }
      const pid = new URLSearchParams(location.search).get('p');
      if (pid && BY_ID.has(pid)) {
        detailPushDepth = Math.max(0, detailPushDepth - 1);
        openDetail(pid, { push: false });
      } else if (detailDlg.open) {
        closingFromPopstate = true;
        detailPushDepth = 0;
        detailDlg.close();
        closingFromPopstate = false;
      } else {
        detailPushDepth = 0;
      }
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    readURL();
    $('emptyDots').innerHTML = dotWordmarkSVG('000');
    $('footerMeta').textContent = `${fmt(META.total)} SHOTS · ${fmt(META.museTotal)} MUSE · ${fmt(META.modelCount)} MODELS · ${META.updatedAt}`;
    $('searchInput').value = state.q;
    $('searchClearBtn').hidden = !state.q;
    $('searchKbd').hidden = !!state.q;

    renderSelects();
    renderSidebar();
    renderMastheadAndSubbar();
    renderGallery();
    renderFormulaModal();
    bindEvents();
    hydrateLiveStarCount();

    if (state.q.trim()) triggerDeepShardSearch();
    const pid = new URLSearchParams(location.search).get('p');
    if (pid && BY_ID.has(pid)) openDetail(pid, { push: false });

    // 首屏渲染稳定后静默预热一批实拍与 Muse 封面，确保翻牌首帧零空白
    setTimeout(() => {
      syncVisibleGalleryImgs();
      warmRollDeck(WORKS.filter((w) => w.isMuse && w.hasRealFrame), 10);
    }, 800);
  }

  init();
})();
