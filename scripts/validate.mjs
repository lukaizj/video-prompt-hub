#!/usr/bin/env node
// Video Prompt Hub — 数据校验 CLI
// 用法: node scripts/validate.mjs

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readData, validateAll } from './lib/validate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = readData(root);
const { errors, warnings, stats } = validateAll(data);

if (errors.length) {
  console.error(`❌ 校验失败：${errors.length} 个错误`);
  for (const e of errors.slice(0, 60)) console.error('  - ' + e);
  process.exit(1);
}
if (warnings.length) for (const w of warnings) console.warn('⚠️  ' + w);

console.log('✅ Video Prompt Hub 数据校验通过');
console.log(
  `   提示词 ${stats.total} 条 · 精选 ${stats.featured} 条 · Muse 专区 ${stats.museTotal} 条 · 需参考图 ${stats.refImageNeeded} 条 · 分类 ${Object.keys(stats.categories).length} 个 · 模型 ${Object.keys(stats.models).length} 个`,
);
console.log('   分类分布: ' + Object.entries(stats.categories).map(([k, v]) => `${k} ${v}`).join(' / '));
console.log('   专题分布: ' + Object.entries(stats.collections).map(([k, v]) => `${k} ${v}`).join(' / '));
console.log('   Muse 细分: ' + Object.entries(stats.museSubs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' / '));
console.log(`   时长: ${stats.duration.min}–${stats.duration.max}s，平均 ${stats.duration.avg}s · 提示词正文 ${(stats.promptChars / 10000).toFixed(0)} 万字`);
console.log('   模型覆盖 TOP10: ' + Object.entries(stats.models).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k}×${v}`).join(' · '));
