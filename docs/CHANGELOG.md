# Changelog

## 2026-12-29 · v0.3.1 — 全量本地预览图接入

- 补齐 `data/media.json`：6,279 条全部有 `cover`（`site/media/vph-0001.jpg`–`vph-6279.jpg`，480px 本地 jpg，合计约 110MB）；`withMedia` 0 → 6,279。
- 6,134 条用原始效果预览帧，145 条原无图条目用分类配色+字形+标题生成风格占位封面。
- 35 条 ai-boost 输入图 52 张下载为 `site/media/ref/*.jpg` 并写入 `refImages`。
- 修正详情文案：不再说「纯文本提示词」，改为「左侧为效果预览图」；有原参考输入图的另注明。
- 重建 site/works.js / prompts 分片并重截 docs/screenshot-home.png。

## 2026-12-29 · v0.3.0 — 在线画廊分片架构 + 暗房点阵 UI + Muse 专区 + Bug 全量修复

### 架构与视觉重构
- **在线画廊式分片部署架构**：移除 15.2 MB 单体 `data/site-data.js`，构建生成轻量 `site/works.js` + 15 个分类正文分片 `site/prompts/*.json` + `site/sw.js` 离线缓存 + `data/by-category/*.json` + `data/catalog.csv`；根目录提供 GitHub Pages 自动跳转页 `index.html` 与 `.nojekyll`。
- **女菩萨同款暗房点阵 UI**：全面切换为 TrueJPEG 黑白暗房语言（`#111110` / `#161615` / `#1a1a19` / `#0a0a0a`、3×3 像素 LED、点阵字标 `VIDEO HUB`、精密标尺、点线引导、网点渐变按钮、12 列接触印样网格与全屏暗房手气抽选控制台）。
- **在线画廊深度引流联动**：顶栏、首屏宣传条、Muse 专区、详情参考图面板、公式区、交流弹窗与页脚全面接入 [在线画廊 Prompt Gallery](https://lukaizj.github.io/prompt-gallery/) 跳转，且详情页按题材自动映射对应画廊分类。
- **独立 Muse 专区（377 条）**：统一汇聚 329 条 Muse 专题 + 48 条案例库 Muse Video，合并去重 23 个碎片子类为 14 个清晰方向，提供首页独立板块、档案库一级标签与手气专属池。
- **参考图完整支持**：支持 `data/media.json` 与 `cover` / `thumb` / `refImages` 真实参考图渲染与多图切换；无图条目展示真比例暗房取景框，并自动识别 1,765 条提示词的参考图槽位（`Image 1` / `Picture 1` 等）。

### Review 发现并修复的 Bug
1. 修复 `duration-desc`（时长 长→短）把 625 条 `duration: null` 排在最前面的排序 Bug。
2. 修复 `aspectSelect` 画幅下拉框被 198 个非标像素比污染的问题，归一化为 11 档标准视频画幅。
3. 修复详情弹窗顶栏 `第 X / Y 条` 与右上角 `✕` 关闭按钮重叠的布局 Bug。
4. 修复 `prompt === promptZh`（171 条）时「复制完整提示词」重复复制两遍的 Bug。
5. 修复 4 项拆解参数（运镜/光影/声音/时长画幅）全为空时仍残留空白容器的 Bug。
6. 修复开启「我的收藏」时在详情弹窗取消收藏后上下翻页状态未同步的问题。
7. 修复 `popstate` 浏览器前进/后退未同步 `?p=id` 详情弹窗与筛选状态的问题。
8. 修复首页区块编号 `02 — THE LIBRARY` 排在 `01 — PROMPT FORMULA` 前面的倒挂问题。
9. 修复移动端（390px）sticky 工具栏分类按钮换行占满半屏遮挡内容的问题，以及清理残留的废弃 `.sources` 死 CSS。
10. 修复 `[hidden]` 被 `display: flex/inline-flex` 覆盖导致隐藏态加载提示/空池提示残留显示的 CSS Bug。

## 2026-12-29 · v0.2.0 — 扩库与分类重做

- 提示词库从 48 条扩到 **6,279 条**（去重后）。
- 内容分类重做为 **15 个**，新增 **3 个专题**：精选原库 48 · Muse 专题 329 · 视频案例库 5,902。
- 全库统一中性 id `vph-0001`–`vph-6279`，删除全部归属字段。
