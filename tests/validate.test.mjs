import test from 'node:test';
import assert from 'node:assert/strict';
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
} from '../scripts/lib/validate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('数据集通过全量校验', () => {
  const data = readData(root);
  const result = validateAll(data);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('规模与分布符合预期（含 Muse 专区与参考图统计）', () => {
  const data = readData(root);
  const stats = summarize(data);
  assert.equal(stats.total, 6279);
  assert.equal(stats.featured, 8);
  assert.equal(Object.keys(stats.categories).length, 15);
  assert.equal(Object.keys(stats.collections).length, 3);
  assert.equal(stats.collections['Muse 专题'], 329);
  assert.equal(stats.collections['精选原库'], 48);
  assert.equal(stats.museTotal, 377);
  assert.ok(stats.refImageNeeded >= 1700);
  assert.equal(Object.values(stats.categories).reduce((a, b) => a + b, 0), 6279);
  assert.ok(Object.keys(stats.models).length >= 50);
  // 标准画幅归一化应控制在 <= 12 档
  assert.ok(Object.keys(stats.aspectBuckets).length <= 12);
});

test('id 唯一，分类与专题引用存在', () => {
  const data = readData(root);
  const prompts = data.promptsFile.prompts;
  const ids = prompts.map((p) => p.id);
  assert.equal(new Set(ids).size, prompts.length);
  const cats = new Set(data.categories.map((c) => c.name));
  const colls = new Set(data.collections.collections.map((c) => c.name));
  for (const p of prompts) {
    assert.ok(cats.has(p.category), p.id + ' unknown category');
    assert.ok(colls.has(p.collection), p.id + ' unknown collection');
  }
});

test('不得包含任何归属/出处字段', () => {
  const data = readData(root);
  for (const p of data.promptsFile.prompts) {
    for (const k of ['source', 'sources', 'url', 'author', 'author_name', 'credit', 'origin', 'via']) {
      assert.equal(k in p, false, `${p.id} has forbidden key ${k}`);
    }
  }
});

test('每条提示词都有正文与可展示元数据', () => {
  const data = readData(root);
  for (const p of data.promptsFile.prompts) {
    assert.ok(p.prompt.length >= 1, p.id);
    assert.ok(p.title.length > 0, p.id);
    assert.ok(p.subtitle.length > 0, p.id);
    assert.ok(Array.isArray(p.models) && p.models.length > 0, p.id);
    assert.ok(Array.isArray(p.tags) && p.tags.length > 0, p.id);
  }
});

test('标准画幅、Muse 归并与参考图槽位识别正常', () => {
  assert.equal(bucketAspect('16:9'), '16:9');
  assert.equal(bucketAspect('1413:875'), '3:2');
  assert.equal(bucketAspect('853:960'), '4:5');
  assert.equal(bucketAspect(''), '');

  assert.equal(isMusePrompt({ collection: 'Muse 专题', models: ['Muse Video'] }), true);
  assert.equal(isMusePrompt({ collection: '视频案例库', models: ['Muse Video'] }), true);
  assert.equal(isMusePrompt({ collection: '视频案例库', models: ['MuseSteamer'] }), false);

  assert.equal(normalizeMuseSub({ collection: 'Muse 专题', subcategory: '自拍Vlog', models: ['Muse Video'] }), '自拍 / Vlog');
  assert.equal(normalizeMuseSub({ collection: 'Muse 专题', subcategory: '男友POV视角互动', models: ['Muse Video'] }), '男友 POV');
  assert.equal(normalizeMuseSub({ collection: '视频案例库', subcategory: 'ugc', models: ['Muse Video'] }), '案例库实测');

  assert.deepEqual(detectRefSlots({ prompt: 'Use Image1 and <Picture 2> as reference' }), ['Image 1', 'Picture 2']);
  assert.deepEqual(detectRefSlots({ prompt: 'A calm ocean sunset at 24fps' }), []);
});

test('校验器能发现被破坏的数据（含 media.json 校验）', () => {
  const data = readData(root);
  const bad1 = structuredClone(data);
  delete bad1.promptsFile.prompts[0].title;
  assert.equal(validateAll(bad1).ok, false);

  const bad2 = structuredClone(data);
  bad2.promptsFile.prompts[1].id = bad2.promptsFile.prompts[0].id;
  assert.equal(validateAll(bad2).ok, false);

  const bad3 = structuredClone(data);
  bad3.promptsFile.prompts[0].source = 'x';
  assert.equal(validateAll(bad3).ok, false);

  const bad4 = structuredClone(data);
  bad4.categories[0].count = 1;
  assert.equal(validateAll(bad4).ok, false);

  const bad5 = structuredClone(data);
  bad5.media = { items: { 'vph-0001': { refImages: 'not-an-array' } } };
  assert.equal(validateAll(bad5).ok, false);
});

test('构建产物完整（site/works.js、15 个分片、sw.js、catalog.csv）', () => {
  assert.ok(fs.existsSync(path.join(root, 'site', 'index.html')));
  assert.ok(fs.existsSync(path.join(root, 'site', 'works.js')));
  assert.ok(fs.existsSync(path.join(root, 'site', 'sw.js')));
  assert.ok(fs.existsSync(path.join(root, 'data', 'catalog.csv')));
  const shards = fs.readdirSync(path.join(root, 'site', 'prompts')).filter((f) => f.endsWith('.json'));
  assert.equal(shards.length, 15);
});
