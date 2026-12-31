<div align="center">
  <a href="https://lukaizj.github.io/video-prompt-hub/">
    <img src="assets/singularity-logo.png" alt="Singularity Video Prompt Hub" width="112">
  </a>
  <h1>Video Prompt Hub</h1>
  <p><a href="README.md">简体中文</a> · <b>English</b></p>
  <p><b>Turn great shots into words — 6,279 AI video prompts &amp; visual frames (Seedance 2.5 · Veo 3.1 · Sora 2 · Kling 4.0 · Muse Video · Hailuo · Wan 3.0)</b></p>
  <p>
    <a href="https://github.com/lukaizj/video-prompt-hub/stargazers"><img src="https://img.shields.io/github/stars/lukaizj/video-prompt-hub?style=flat-square&label=Stars&color=d2b483&labelColor=111110" alt="GitHub Stars"></a>
    <img src="https://img.shields.io/badge/Prompts-6%2C279-d2b483?style=flat-square&labelColor=111110" alt="6,279 Prompts">
    <img src="https://img.shields.io/badge/Muse%20Studio-377%20Prompts%20%C2%B7%2014%20Tracks-4fbf6a?style=flat-square&labelColor=111110" alt="Muse Studio 377">
    <img src="https://img.shields.io/badge/Taxonomy-15%20Categories%20%C2%B7%2079%20Models-383834?style=flat-square&labelColor=111110" alt="15 Categories · 79 Models">
    <img src="https://img.shields.io/badge/Status-Continuously%20Updated-383834?style=flat-square&labelColor=111110" alt="Continuously Updated">
    <a href="https://linux.do"><img src="https://img.shields.io/badge/LINUX%20DO-Community-F5B041.svg?style=flat-square&labelColor=111110" alt="LINUX DO" /></a>
  </p>
  <p>
    <a href="https://lukaizj.github.io/video-prompt-hub/">
      <img src="https://img.shields.io/badge/Try%20Now-Open%20Video%20Prompt%20Gallery%20%E2%86%97-d2b483?style=for-the-badge&labelColor=111110" alt="Open Live Video Prompt Gallery">
    </a>
    &nbsp;
    <a href="https://lukaizj.github.io/prompt-gallery/">
      <img src="https://img.shields.io/badge/Sister%20Site-Prompt%20Gallery%20(27%2C036%20Images)%20%E2%86%97-4fbf6a?style=for-the-badge&labelColor=111110" alt="Open Prompt Gallery">
    </a>
  </p>
  <p>
    <a href="#categories">Categories</a>
    &nbsp;·&nbsp;
    <a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?view=muse">Muse Studio</a>
    &nbsp;·&nbsp;
    <a href="#open-dataset">Open Dataset</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/lukaizj/video-prompt-hub/releases">Offline Dataset Release</a>
    &nbsp;·&nbsp;
    <a href="#contact">Contact</a>
  </p>
</div>

<p align="center">
  <a href="https://lukaizj.github.io/video-prompt-hub/">
    <img src="docs/preview.webp" alt="Video Prompt Hub Preview (Click to Open Live Gallery)" width="880">
  </a>
</p>

<p align="center">
  <img src="docs/samples.webp" alt="Sample Frames: Muse / Cyberpunk / Commercial Storyboard / Ramen Ad" width="880">
</p>

<table align="center" width="100%">
  <tr>
    <th align="center" width="50%">Dedicated Muse Studio (377 Prompts · 14 Tracks)</th>
    <th align="center" width="50%">Reference Frame Switcher &amp; One-Click AI Remix</th>
  </tr>
  <tr>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?view=muse"><img src="docs/preview-muse.webp" width="100%" alt="Muse Studio Preview"></a></td>
    <td align="center"><img src="docs/preview-detail.webp" width="100%" alt="Detail Inspector Preview"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/demo-flip.webp" alt="3-Second 60fps Spotlight Random Flip Demo" width="880">
</p>

<p align="center">
  <sub>6,279 curated AI video generation prompts with real preview frames across 15 categories, 79 video models, and a dedicated 377-prompt Muse Studio — zero-dependency sharded static site with bilingual search, reference-image pairing, and 3-second spotlight flip.</sub>
</p>

---

## Highlights

- **Darkroom Gallery Craft + Single-Source Navigation**: Obsidian darkroom aesthetic with a crisp left sidebar index and an immediate visual waterfall canvas on the right — zero stacked menu clutter.
- **Zero-Reflow Natural Masonry**: Precomputes real pixel dimensions for all 6,279 frames at build time so 9:16 vertical Muse portraits and 16:9 widescreen cinema frames render uncropped with zero layout shift.
- **Dedicated Muse Studio (377 Prompts · 14 Tracks)**: Unifies 329 Muse collection entries + 48 community Muse Video cases into 14 clean sub-tracks (Selfie Vlog, Boyfriend POV, Multi-Shot Beat Sync, Traditional Aesthetics, Fashion, Dance, Transitions, etc.) with a one-click reference-template filter.
- **Reference-Image Comparison & Sister Gallery Pairing**: Prompts with bundled input reference frames let you toggle between output cover and input reference shots right in the darkroom stage; all 1,765 image-to-video recipes detect reference slots (`Image 1` / `Picture 1`) and link straight to matching categories in **[Prompt Gallery](https://lukaizj.github.io/prompt-gallery/)** (27,036 AI images).
- **Fast First Paint & Sharded Offline Cache**: Replaces a 15 MB monolith with a compact dictionary-encoded `site/works.js` + 15 on-demand category shards (`site/prompts/*.json`) + `Cache Storage` + `Service Worker`.
- **Bilingual Full-Text Search & Local Favorites**: Press `/` to search with 30+ Chinese–English video synonym groups, combine 11 normalized aspect ratios with 79 models, bookmark favorites locally, export `.txt` bundles, and browse 6 visual similar shots per item.
- **3-Second Spotlight Random Flip (`R`)**: `requestAnimationFrame`-locked 60fps cruise-and-brake roulette with pre-decoded canvas rendering (zero blank frames), available both inside the detail inspector (`Reroll` / `Back`) and in the full-screen flip console (6 pools + keyword flavor + history).
- **One-Click AI Remix Template**: Inside every prompt detail modal, copy a ready-to-paste director remix prompt to feed into ChatGPT / Claude / Gemini — preserving camera movement, lighting, and shot rhythm while swapping in your own product or subject.

## Categories

<p align="center"><sub>Click any category to jump straight to its filtered view in the Live Gallery</sub></p>

<table align="center" width="100%">
  <tr>
    <td align="center" width="20%"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E7%94%B5%E5%BD%B1%E5%8F%99%E4%BA%8B"><b>Cinematic</b></a><br><sub>1,199</sub></td>
    <td align="center" width="20%"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%8A%A8%E4%BD%9C%E7%89%B9%E6%95%88"><b>Action &amp; VFX</b></a><br><sub>937</sub></td>
    <td align="center" width="20%"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E8%87%AA%E7%84%B6%E9%A3%8E%E5%85%89"><b>Nature</b></a><br><sub>747</sub></td>
    <td align="center" width="20%"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%8F%A3%E6%92%AD%E8%AE%B2%E8%A7%A3"><b>Talking &amp; Explainer</b></a><br><sub>521</sub></td>
    <td align="center" width="20%"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E4%BA%A7%E5%93%81%E5%B9%BF%E5%91%8A"><b>Product &amp; Commercial</b></a><br><sub>518</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E7%94%9F%E6%B4%BB%20Vlog"><b>Life &amp; Vlog</b></a><br><sub>502</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E6%8A%BD%E8%B1%A1%E5%8A%A8%E6%95%88"><b>Abstract &amp; Motion</b></a><br><sub>340</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%88%9B%E6%84%8F%E7%A4%BE%E4%BA%A4"><b>Viral &amp; Social</b></a><br><sub>319</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E9%9F%B3%E4%B9%90%E8%88%9E%E8%B9%88"><b>Music &amp; Dance</b></a><br><sub>313</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E6%B8%B8%E6%88%8F%E8%A7%92%E8%89%B2"><b>Game &amp; Character</b></a><br><sub>229</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%8A%A8%E6%BC%AB%E5%B9%BB%E6%83%B3"><b>Anime &amp; Fantasy</b></a><br><sub>225</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%8E%86%E5%8F%B2%E7%BA%AA%E5%AE%9E"><b>History &amp; Doc</b></a><br><sub>182</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E4%BA%BA%E5%83%8F%E6%97%B6%E5%B0%9A"><b>Portrait &amp; Fashion</b></a><br><sub>117</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E8%A7%86%E9%A2%91%E7%BC%96%E8%BE%91"><b>Editing &amp; Remix</b></a><br><sub>104</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?cat=%E5%9F%8E%E5%B8%82%E5%BB%BA%E7%AD%91"><b>City &amp; Architecture</b></a><br><sub>26</sub></td>
  </tr>
  <tr>
    <td align="center" colspan="2"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?view=muse"><b>★ Muse Studio ↗</b></a> <sub>377 · 14 Tracks</sub></td>
    <td align="center" colspan="2"><a href="https://lukaizj.github.io/video-prompt-hub/site/index.html?view=ref"><b>Reference-Image Recipes ↗</b></a> <sub>1,765</sub></td>
    <td align="center"><a href="https://lukaizj.github.io/video-prompt-hub/"><b>Browse All ↗</b></a> <sub>6,279</sub></td>
  </tr>
</table>

## Open Dataset

| Path | Description |
| :--- | :--- |
| [`data/prompts.json`](data/prompts.json) | Full metadata and bilingual prompts for all 6,279 video entries (15 MB) |
| [`data/by-category/`](data/by-category/) | 15 per-category JSON exports (`cine.json`, `action.json`, `life.json`, etc.) |
| [`data/catalog.csv`](data/catalog.csv) | Lightweight 6,279-row catalog (title, category, Muse track, model, aspect, duration, ref slots) |
| [`data/media.json`](data/media.json) | Cover and local reference-input image mappings |
| [`data/facets.json`](data/facets.json) | Aggregated facet counts for categories, Muse tracks, models, and normalized aspects |
| [Offline Dataset Release (`v0.3.1`)](https://github.com/lukaizj/video-prompt-hub/releases) | Bundled prompts JSON, 15 category exports, CSV catalog, and `SHA256SUMS.txt` |

## Run Locally

Zero third-party dependencies (requires Node.js >= 18):

```bash
git clone https://github.com/lukaizj/video-prompt-hub.git
cd video-prompt-hub
npm start
```

Open <http://127.0.0.1:4173/> in your browser.

Rebuild sharded assets, validate data, and run unit tests:

```bash
npm run build
npm run validate
npm test
```

## Companion Projects

- **[Prompt Gallery](https://github.com/lukaizj/prompt-gallery)** ![Stars](https://img.shields.io/github/stars/lukaizj/prompt-gallery?style=flat-square&color=d2b483&labelColor=111110) — 27,036 AI images & copy-ready prompts ([Live Gallery ↗](https://lukaizj.github.io/prompt-gallery/)).
- **[gzh-article-pipeline](https://github.com/lukaizj/gzh-article-pipeline)** ![Stars](https://img.shields.io/github/stars/lukaizj/gzh-article-pipeline?style=flat-square&color=d2b483&labelColor=111110) — End-to-end WeChat Official Account AI publishing Skill.
- **[NVPUSA](https://github.com/lukaizj/nvpusa)** ![Stars](https://img.shields.io/github/stars/lukaizj/nvpusa?style=flat-square&color=4fbf6a&labelColor=111110) — Darkroom contact-sheet aesthetic inspiration & local static archive.

## Content Notice

Curated for learning, research, and creative inspiration. Please verify applicable rights and comply with local regulations and platform policies before commercial use or redistribution; open an Issue for any removal request.

---

## Contact

> [!TIP]
> [Issues](https://github.com/lukaizj/video-prompt-hub/issues), PRs, and [Stars](https://github.com/lukaizj/video-prompt-hub) are always welcome.

<table align="center" width="100%">
  <tr>
    <th align="center" width="50%">WeChat Official Account: 奇点造物所</th>
    <th align="center" width="50%">Maintainer WeChat (note <code>开源</code> or <code>视频库</code>)</th>
  </tr>
  <tr>
    <td align="center"><img src="assets/mp-qidian-card.png" width="260" alt="WeChat Search: 奇点造物所" /></td>
    <td align="center"><img src="assets/wechat-card.png" width="260" alt="WeChat Search: lukai391424" /></td>
  </tr>
</table>

<details open>
<summary><strong>WeChat Community Group &amp; Sponsorship</strong></summary>
<br>
<table align="center" width="100%">
  <tr>
    <th align="center" width="50%">AI Tools WeChat Group (Group 2)</th>
    <th align="center" width="50%">Sponsor</th>
  </tr>
  <tr>
    <td align="center"><img src="assets/wechat-group-2-0107.webp" width="160" alt="AI Tools WeChat Group 2" /></td>
    <td align="center"><img src="assets/sponsor.png" width="160" alt="WeChat Sponsor" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Scan to join (if expired, add maintainer WeChat with note <code>开源</code>)</sub></td>
    <td align="center"><sub>Buy the author an iced Americano</sub></td>
  </tr>
</table>
</details>

## Star History

<a href="https://www.star-history.com/#lukaizj/video-prompt-hub&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=lukaizj/video-prompt-hub&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=lukaizj/video-prompt-hub&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=lukaizj/video-prompt-hub&type=Date" />
 </picture>
</a>
