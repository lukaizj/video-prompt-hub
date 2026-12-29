# 数据字典 · data/prompts.json & data/media.json

版本 2 · 2026-12-29 · 共 6,279 条（Muse 专区 377 条 · 需参考图 1,765 条）

## 顶层结构（data/prompts.json）

```json
{
  "version": 2,
  "updatedAt": "2026-12-29",
  "title": "Video Prompt Hub · 视频提示词库",
  "description": "个人整理的视频提示词库：…",
  "prompts": [ { … } ]
}
```

## 单条结构

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | string | 是 | 全局唯一。全库统一按 `vph-0001`–`vph-6279` 顺序编号 |
| `title` | string | 是 | 中文标题 |
| `subtitle` | string | 是 | 英文副标题 |
| `category` | string | 是 | 15 个内容分类之一（见 `categories.json`） |
| `collection` | string | 是 | 3 个专题之一：`精选原库` / `Muse 专题` / `视频案例库` |
| `subcategory` | string | 否 | 二级方向，可为空字符串（构建时 Muse 方向自动归并为 14 个标准方向） |
| `style` | string | 否 | 风格 / 主题词，可为空 |
| `models` | string[] | 是 | 适用模型，至少 1 个 |
| `aspect` | string | 否 | 原始画幅（如 `16:9`、`9:16`）；构建时额外归类到标准 `aspectBucket` |
| `duration` | number \| null | 否 | 秒数；无记录时为 `null` |
| `camera` | string | 否 | 运镜 / 机位，可空 |
| `lighting` | string | 否 | 光影，可空 |
| `audio` | string | 否 | 声音，可空 |
| `tags` | string[] | 是 | 1–8 个标签 |
| `prompt` | string | 是 | 提示词正文 |
| `promptZh` | string | 否 | 中文提示词；可空字符串。与 `prompt` 相同时界面与复制只保留一份 |
| `negative` | string | 否 | 负面提示词，可空 |
| `note` | string | 否 | 导演笔记 / 拆解，可空 |
| `featured` | boolean | 是 | 是否编辑推荐（全库 8 条，属「精选原库」） |
| `cover` | string | 否 | 可选封面/参考主图路径或链接（也可通过 `data/media.json` 外部注入） |
| `thumb` | string | 否 | 可选缩略图路径 |
| `refImages` | string[] | 否 | 可选多张参考图数组，详情弹窗支持缩略图切换 |

**禁止出现**：`source`、`sources`、`url`、`author`、`author_name`、`credit`、`origin`、`via` 等归属字段。全库统一为个人整理口径。

## 可选参考图映射（data/media.json）

无需改动 15 MB 的 `prompts.json`，直接在 `data/media.json` 的 `items` 中按 `id` 挂载参考图即可，重新 `npm run build` 后页面卡片与详情弹窗自动渲染真实参考图：

```json
{
  "updatedAt": "2026-12-29",
  "items": {
    "vph-0049": {
      "cover": "../images/vph-0049.webp",
      "refImages": ["../images/vph-0049-ref1.webp"]
    }
  }
}
```

## 构建产物（`npm run build`）

- `site/works.js`：字典压缩首屏索引（~2.3 MB 原始 / ~950 KB gzip），含 Muse 归一化方向、标准画幅桶、参考图槽位 `refSlots` 与 8 条精选全文。
- `site/prompts/<slug>.json`：15 个分类正文分片，详情与搜索按需拉取并写入 `Cache Storage`。
- `site/sw.js`：按 `?v=<hash>` 缓存索引与分片的 Service Worker。
- `data/by-category/*.json` & `data/catalog.csv` & `data/facets.json`：开放结构化数据。
