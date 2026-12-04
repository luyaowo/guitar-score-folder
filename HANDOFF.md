# 吉他谱夹项目交接

更新时间：2026 年 12 月 4 日

## 先读这里

这个项目已经从产品想法进入可运行原型阶段。网页生产构建可以通过，V2/V3 界面重写已完成，Capacitor iOS 工程也已经在 iPad Air 11 英寸模拟器中编译、安装并启动。

**2026 年 11 月 20 日做了重要方向校准**：将「单向连续谱展开」与「定时自动滚动」解耦。过去把产品绑死在“精细手动框选 + 定时匀速滚动”，存在整理门槛高、自动滚动跟真人节奏打架的问题；调整后的核心公式为：

> **收好图片谱（不散不丢） → 10 秒单向展开（消灭第 3 页跳回第 1 页卡顿） → 人掌控推进（半屏步进 / 蓝牙脚踏板，自动滚动降为可选）**

当前工作的重点是**进入阶段 2：在真实 iPad 上用 3 首真实吉他谱完成连续练琴验收**（阶段 1 的三项最小代码升级已于 2026-11-20 完成并通过生产构建与 iOS 同步）。没有通过真机验证前，不要提前接入 AI 或云服务，也不要把项目描述成已经完成。

建议新 Agent 按这个顺序了解项目：

1. 阅读本文件，确认当前边界和四阶段路线。
2. 阅读 [`DESIGN.md`](./DESIGN.md)，了解当前「且记 v1.8」纸墨版 Design Token 与界面约束。
3. 如需回顾早期背景与演进过程，可查阅归档目录中的 [`历史文档/吉他谱夹-产品概念.md`](./历史文档/吉他谱夹-产品概念.md) 与 [`历史文档/吉他谱夹-第一版计划.md`](./历史文档/吉他谱夹-第一版计划.md)。
4. 运行网页版本，检查源码和当前交互。

## 产品解决什么问题

用户已经有很多纸质谱、图片谱和 PDF，面临三个真实痛点：

1. **收纳分散易丢**：纸质谱每次都要找且容易散乱；图片存在 iPad 相册里也不好按曲目管理，看不到变调夹与调式。
2. **图片谱在平板上不好翻页**：双手弹琴时手动拖动或翻页非常打断节奏。
3. **跨页反复连蓝牙脚踏板都会卡顿**：例如第 3 页需要跳回第 1 页时，普通脚踏板只能前后翻页，必须连踩多下，中间必然卡顿。

产品定位是**面向中文图片谱与 PDF 的轻量个人电子谱夹**，不是课程平台、社区、商城，也不是 Guitar Pro 一类专业制谱软件。

## 已确认的产品形态

一句话概括：**收好图片谱（不散不丢） + 10 秒单向展开（消灭往回跳） + 自己掌控推进（半屏步进 / 蓝牙脚踏板，自动滚动可选）**。

- **整理阶段**：优先支持 10 秒“整页一键铺开 + 复制整页排单向顺序”（如 `1 → 2 → 3 → 1 → 3`）；需要截取某页局部时，采用“默认满宽、只切上下”的极速横切。
- **演奏阶段**：因为路线已经展平成单向往前，用户既可以用蓝牙脚踏板或屏幕大热区**无脑向前半屏步进**（节奏完全由人掌控），也可以在弹熟后按需开启定时滚动或参考音频同步滚动。
- **长期 AI 方向（降维 AI）**：不让 AI 全量识别并重绘六线谱（零容错、幻觉校对成本太高），只让 AI 当“剪辑师”——**保留原图画质**，由视觉模型识别段落上下边界与反复结构，直接输出单向展开路线供用户 5 秒微调。

## 第一版停止线

第一版需要回答三个问题：

1. 导入并整理一首带反复的歌，能否控制在 **10～30 秒**内、不让人嫌麻烦？
2. 「单向展开 + 半屏步进 / 蓝牙脚踏板（或可选自动滚动）」能不能在真机 iPad 上顺畅弹完一首歌，不再因跨页跳段或翻页卡顿？
3. 用 3 首真实新歌连续练 3 天后，还会不会想回到纸质谱或系统相册？

如果连续三次练琴仍然更愿意看纸质谱，应先重新判断产品价值，不继续接入 AI、云同步或更多设置。

## 当前完成状态

### 已实现

- React、TypeScript 和 Vite 网页主体。
- Capacitor iOS 外壳和 Xcode 工程。
- JPG、PNG、WebP 和多页 PDF 导入。
- 谱页排序、拖动、上移、下移、旋转和删除。
- 歌名、歌手与谱页本地保存。
- MP3、M4A 和 WAV 参考音频导入、保存和播放。
- 本地谱库、歌曲编辑与删除。
- 每首歌总时长和每页停留时间设置。
- 开始前 3、5、8、10 秒倒数。
- 从原谱框选片段并加入连续谱时间线。
- 连续谱片段改名、排序、复制、重新裁切和删除。
- 连续谱按片段高度分配滚动时间。
- 片段带音频时间点时，按参考歌曲时间推动谱面。
- 演奏暂停、继续、回到开头和保存上次位置。
- 演奏时申请屏幕常亮（进入演奏屏即尝试常亮，切到后台自动暂停并释放）。
- 演奏页半屏平滑步进（每次推进约 60% 屏高）、通用蓝牙脚踏板按键监听（`ArrowRight` / `PageDown` / `ArrowDown` / `Space` 前进，`ArrowLeft` / `PageUp` / `ArrowUp` 回退，`Home` 回开头）及屏幕大热区轻点；手动步进/滚动与进度、位置保存保持同步，并自动暂停自动滚动。
- 单向路线编辑器支持「按原页序铺开全部页」（10 秒展开整页反复），局部裁切默认「全宽上下横切」并支持切换「自由框选」及一键「选整页」。
- 谱夹收纳支持变调夹（Capo 1–12）、常用吉他调式标注与「正在练」一键标记及谱库分段筛选（向后兼容旧 IndexedDB 数据，无破坏性迁移）。
- 20 个常见和弦图和本曲和弦抽屉（同时修复了此前 V2 重写中遗漏的和弦抽屉默认隐藏、倒计时底色与 wakeWarning 居中样式）。
- 2026-12-04 网页 / PWA 发布准备完成：移除 `src/validationRoute.ts` 硬编码演示路线；补齐 `deletePerformanceScore` 与「恢复原谱」入口；新增 `src/utils/sampleScore.ts` 本地生成无版权《小星星（弹唱示范谱）》一键体验；补齐 `public/manifest.webmanifest`、纸墨版 `favicon.svg` 与 180×180 `apple-touch-icon.png`，并通过 `npm run cap:sync`。

### 已验证

- 2026 年 9 月 2 日执行 `npm run build`，TypeScript 与 Vite 生产构建通过。
- 完成 V2 界面一轮整体重写（压平历史 CSS 地层 + 统一 token + 修正视觉问题），见下节「2026-09-02 界面重写」。
- **2026-09-02 iPad Air 11 英寸模拟器验收**：新版 UI 已同步进 iOS 工程并成功构建+签名+安装+启动（详见「iOS 模拟器验收」小节）。
- 《愿你余生漫长》已经完成一次路线样本验证。

### iOS 模拟器验收（2026-09-02）

完成了 UI 重写与 iOS 工程同步后的模拟器完整链路：

| 步骤 | 命令/产物 | 结果 |
|---|---|---|
| 同步网页到 iOS | `npm run cap:sync`（先 build + cap sync ios） | ✓ 新 assets 进入 `ios/App/App/public/` |
| 模拟器构建 | `xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -derivedDataPath /private/tmp/guitar-score-ios-signed-build build` | ✓ **BUILD SUCCEEDED** |
| 签名验证 | `codesign --verify --deep --strict --verbose=2` | ✓ `valid on disk` + `satisfies its Designated Requirement` |
| 启动设备 | `xcrun simctl boot <iPad Air 11 M4 UDID>` | ✓ Booted |
| 安装启动 | `xcrun simctl install` + `simctl launch com.fanluyao.guitarscorefolder` | ✓ 运行中（无 `-67056` 黑屏错误） |
| 视觉验收 | 竖屏截图直接识图确认 | ✓ 左侧窄栏只有音符/谱库/导入/锁 4 个图标，**无「吉他谱夹」竖排文字**；空状态卡片正常 |

**模拟器已知限制**：
- 模拟器是全新沙盒，IndexedDB 为空 → 谱库显示「放进第一首谱」空状态。数据需在 App 内通过 UI 导入（图片/PDF/音频的文件选择器 simctl 无法驱动，需人工或真机阶段）。
- 横屏旋转未完成（macOS UI Scripting 权限限制，Simulator 菜单脚本取不到）；横屏布局已由 web 版 1194×834 CDP 截图等效验证（相同 CSS + Vite 产物）。

### 2026-09-02 界面重写

2026-09-02 完成过一轮 V2/V3 界面重写（旧备份与旧截图已于 2026-11-21 清理，相关脚本归档于 `历史文档/旧实验与验收脚本/`），后已由 2026-11-21 纸墨版 Design Token 重构全面取代：

| 修改 | 真实问题 | 状态 |
|---|---|---|
| `global.css` | 新增间距/字号/--blue-pressed/--radius-pill/--shadow-cover/`.player` 域 token；删除零引用旧 token（`--surface-grouped`/`--surface-selected`/`--label-*`/`--ios-red`/`--shadow-overlay`/`--shadow-control`） | 完成 |
| `LibraryScreen.module.css` | 压平 6 层；**修 iPad 竖屏品牌逐字竖排**（`display:none` 非 `font-size:0`）；删 hover 上浮；宋体只留歌名；删负字距；主内容 1240→1180 | 完成 |
| `SongDetailScreen.module.css` | 压平 8 层；开始演奏唯一强 CTA 并收窄、演奏设置降 tinted；连续谱去卡 hairline；歌名 34px；抽屉加 grabber/减暗遮罩/分段对比度/stepper 边界/inset 分隔；负字距清零；删 Avenir；加 min-width:44px 触控 | 完成 |
| `PlayerScreen.module.css` | 10 处裸 oklch → `--player-*` token；控制条淡出删 `translateY` 只留 opacity；680→767 断点 | 完成 |
| `ImportScreen.module.css` | 820→767、560/620 折并 767（断点字段改，层结构保留——因旧 token `--brass-*`/`--surface-*`/`--ios-blue` 仍被此文件真实引用，未删） | 完成 |
| `PerformanceScoreEditorScreen.module.css` | 头部三层收敛；AI 横幅压至 57px（规范 ≤56 差 1px）；恢复建议路线降文字钮；时间线操作行并进卡片（单条 359→106/96px 降约 40%）；红删除钮默认墨色 hover 才危险；画布暖纸；四种蓝归一；删负字距；**900 断点保留＋注释**；保 `.sourcePaper { position: relative }` | 完成 |
| `ChordDiagram.module.css` | 删 Avenir；barre/dot/card 旧 token → 新 token | 完成 |
| `CroppedBlobImage.module.css` | white → `--paper-bright` | 完成 |

**验证证据**（dev server + Chrome DevTools CDP 驱动 headless Chrome）：
- 5 屏视口档 computed-style 快照 diff（验收脚本已归档至 `历史文档/旧实验与验收脚本/`），有意变更清单外零回归。
- 835/1194 竖屏品牌不竖排（豆包视觉确认）。
- Editor 全交互链：拖选→加入时间线→改名→复制→上移→删除→保存 均通过 CDP 模拟。
- `npm run build` 每次修改后通过。
- console 干净（仅 vite/React 开发提示）。

**2026-11-21 Design Token 统一（对齐「且记」v1.8 纸墨体系）**：
- 新增单一事实源 `src/styles/tokens.css`，引入且记同款适配版朱雀仿宋（`public/fonts/QieJiPaper-Regular.ttf` + `ZhuqueFangsong-OFL.txt`）；
- 彻底清零三代历史遗留变量（`--brass-*`/`--sage`/`--ios-*`/`--surface-*`/`--separator`/`--radius-sm/md/lg`）；
- 彻底重写 1,087 行的 `ImportScreen.module.css`（压平历史层、阴影 26→0），并统一重写其余 5 个组件 CSS，全站阴影由 55 处收敛至 9 处（仅谱页纸影与弹出抽屉），字号收敛为 6 档配对阶梯（12/14/16/18/24/28px）；
- 同步更新 `DESIGN.md`、`index.html` theme-color，并通过 `npm run cap:sync` 同步至 `ios/App/App/public/`。

### 还没有完成

- 没有在真实 iPad 上完成阶段 2 连续练琴自测（可通过局域网 Safari 快速体验，或通过 Xcode 签名安装原生壳）。
- 模拟器内尚未导入真实数据（谱库空状态）——App 内 UI 导入需要人工点击文件选择器。
- 没有证明真机上的本地数据在更新、退出和重新打开后都稳定保留。
- 没有用至少三首真实新谱（含跨页反复弹唱谱）连续练琴验证方案是否成立。
- 没有形成可重复运行的端到端自动测试。以前的浏览器验收结果和截图还在，但验证脚本没有作为正式测试套件保留在项目中。
- 没有制作正式 App 图标和启动图，目前仍是 Capacitor 默认资源；未初始化 Git 仓库。
- 没有接入降维 AI（原图切分与自动展开路线）。

## 当前已知问题

### iPad 竖屏侧栏 —— 已修复

此前谱库在 iPad 竖屏窄侧栏品牌名称逐字竖排，**已于 2026-09-02 修复**：`LibraryScreen.module.css` 在 768-1023 竖屏改用 `display:none` 隐藏品牌文字，只保留品牌图标 + 图标导航（非 `font-size:0`）。验证：834 竖屏截图豆包视觉确认无竖排文字。

### 硬编码样本路线 —— 已移除

此前用于早期验证的 `src/validationRoute.ts`（《愿你余生漫长》硬编码路线）已于 2026-12-04 移除，替换为 `src/utils/sampleScore.ts` 生成的无版权公共领域示范谱（用户点击「试试内置示范谱」后按需写入本地谱库，可自由编辑或删除）。

### iOS 模拟器签名

在 iOS 26.5 模拟器中，不要使用 `CODE_SIGNING_ALLOWED=NO` 生成最终测试包。未签名包可以安装，但启动时会停在黑屏，系统日志会出现启动资源安全错误 `-67056`。

模拟器构建应让 Xcode 使用 `Sign to Run Locally`。此前验证通过的构建方式没有关闭签名。

### iOS 目标范围

当前 Xcode 工程的目标设备族是 iPhone 和 iPad，产品设计却优先面向 iPad。下一步需要决定是保留 iPhone 兼容，还是把第一版明确限制为 iPad。不要在没有产品决定时擅自改动目标设备族。

### 版本库

截至 2026 年 9 月 1 日，从项目目录和上级 `微信公众号` 目录执行 Git 状态检查时，没有识别到 Git 仓库。开始较大改动前，建议先确认用户是否希望初始化版本库。未经同意不要替用户初始化或提交。

## 技术结构

| 部分 | 当前方案 | 说明 |
| --- | --- | --- |
| UI | React + TypeScript | 单页应用，路由由 `App.tsx` 内部状态管理 |
| 构建 | Vite | `base: './'`，适配 Capacitor 本地资源 |
| iOS 外壳 | Capacitor 8 | 复用网页主体，不需要从头用 Swift 重写 |
| PDF | PDF.js | 导入时逐页渲染为 WebP |
| 本地数据 | Dexie + IndexedDB | 保存歌曲、谱页 Blob、音频 Blob 和连续谱 |
| 图标 | Lucide React | 线性图标，纯图标按钮需要 `aria-label` |
| 原生代码 | Capacitor 默认 Swift 外壳 | 当前没有业务 Swift 页面 |

应用 ID：`com.fanluyao.guitarscorefolder`

应用显示名：`吉他谱夹`

网页版本：`0.1.0`

iOS 最低版本：15.0

iOS 工程：[`ios/App/App.xcodeproj`](./ios/App/App.xcodeproj)

## 页面和代码入口

### 应用导航

`src/App.tsx` 管理五个页面：

- `library`：谱库。
- `import`：新建或重新整理谱页。
- `detail`：演奏准备和设置。
- `arrange`：连续谱编辑器。
- `player`：全屏演奏。

当前没有 URL 路由或深链接，刷新会回到谱库，但本地数据不会因此删除。

### 关键文件

| 文件 | 作用 |
| --- | --- |
| `src/components/LibraryScreen.tsx` | 谱库列表、空状态、编辑和删除入口 |
| `src/components/ImportScreen.tsx` | 图片、PDF、音频导入和谱页整理 |
| `src/components/SongDetailScreen.tsx` | 演奏准备、滚动时间、倒数和和弦设置 |
| `src/components/PerformanceScoreEditorScreen.tsx` | 框选原谱和编辑连续谱时间线 |
| `src/components/PlayerScreen.tsx` | 自动滚动、音频同步、屏幕常亮和演奏控制 |
| `src/db.ts` | Dexie 数据库、查询和保存事务 |
| `src/types.ts` | 歌曲、谱页、音频和连续谱的数据结构 |
| `src/utils/fileImport.ts` | 图片与 PDF 导入、PDF 转图和谱页旋转 |
| `src/utils/sampleScore.ts` | 本地生成的无版权《小星星》2 页弹唱示范谱与预置单向路线 |
| `src/chords.ts` | 20 个常见和弦数据 |
| `src/styles/global.css` | 纸张主题、颜色、字体和基础交互变量 |
| `capacitor.config.ts` | App ID、应用名和 iOS WebView 配置 |
| `DESIGN.md` | 当前设计规范与 iPadOS 对齐规则 |

## 数据与隐私

数据库名是 `guitar-score-folder-v1`，当前有三次 schema 版本：

- v1：歌曲和谱页。
- v2：增加连续谱。
- v3：增加参考音频。

主要表：

- `songs`
- `pages`
- `audioTracks`
- `performanceScores`

图片、PDF 转换后的页面和音频都以 Blob 保存在当前浏览器或 App 的 IndexedDB 中。当前没有账号、后端、云同步、分析埋点或上传接口。删除歌曲会删除 App 内保存的副本，不会修改用户原始文件。

导入限制：

- 图片和 PDF 单次合计不超过 50 MB。
- 一首歌最多 20 页。
- PDF 导入后以 2 倍视口渲染为质量 0.94 的 WebP。
- 参考音频不超过 100 MB。
- 音频接受 MP3、M4A 和 WAV。

## 如何运行

### 最简单的网页体验

双击 [`打开吉他谱夹.command`](./打开吉他谱夹.command)。终端窗口需要在使用期间保持打开。

也可以手动运行：

```sh
cd /Users/fanluyao/微信公众号/吉他谱夹
npm install
npm run dev
```

同一 Wi-Fi 下，可在 iPad Safari 打开 Vite 输出的 `Network` 地址。

### 生产构建

```sh
cd /Users/fanluyao/微信公众号/吉他谱夹
npm run build
```

### 同步 iOS 工程

网页代码修改后必须重新同步，否则 Xcode 仍会运行旧的 `ios/App/App/public`：

```sh
cd /Users/fanluyao/微信公众号/吉他谱夹
npm run cap:sync
```

这个命令会先执行生产构建，再同步到 iOS 工程。

### 打开 Xcode

```sh
open /Users/fanluyao/微信公众号/吉他谱夹/ios/App/App.xcodeproj
```

真实 iPad 安装需要：

1. 在 Xcode 登录用户自己的 Apple 账号。
2. 在 App target 的 Signing & Capabilities 中选择 Team。
3. 连接并信任 iPad。
4. 选择该 iPad 作为运行设备。
5. 点击 Run。

不要把模拟器 ZIP 当成真机安装包。它不能直接安装到真实 iPad。

### 命令行构建模拟器版本

```sh
cd /Users/fanluyao/微信公众号/吉他谱夹
xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -sdk iphonesimulator \
  -derivedDataPath /private/tmp/guitar-score-ios-signed-build \
  build
```

构建产物位于：

```text
/private/tmp/guitar-score-ios-signed-build/Build/Products/Debug-iphonesimulator/App.app
```

## 测试素材

第一首样本是《愿你余生漫长》。当前机器上曾用于验证的文件：

- 音频：`/Users/fanluyao/Downloads/王贰浪+-+愿你余生漫长.mp3`
- 谱面第 1 页：`/var/folders/vb/5yzhm2d519l829sn890dhb5c0000gn/T/codex-clipboard-ea13cdd3-f20c-489b-8d45-7e9ec583bfd1.png`
- 谱面第 2 页：`/var/folders/vb/5yzhm2d519l829sn890dhb5c0000gn/T/codex-clipboard-16840ef1-c294-4def-a616-cb93ded21959.png`

后两个路径位于系统临时目录，随时可能失效。失效后请让用户重新提供，不要假设这些图片长期存在，也不要擅自复制或发布带版权水印的谱面。

## AI 与语音实验的真实边界

当前 App 安装包没有内嵌 Whisper、WhisperKit、Core ML 大模型或任何云端 AI API。

`历史文档/旧实验与验收脚本/transcribe-singing.swift` 是独立研发实验，用 Apple Speech 分析音频时间，不参与 App 运行。运行它可能下载系统语音资源，未经用户明确同意不要执行。

此前下载的 `mlx-community/whisper-large-v3-turbo` 只用于 Mac 上分析第一首样本，没有进入项目依赖，也没有打进 App。实验结论是：Whisper 直接转写带伴奏的中文演唱会出现重复幻觉。音频适合帮助定位时间，不适合单独决定谱面内容和歌曲路线。

**校准后的 AI 策略（降维 AI：只当剪辑师，不做全量音符重绘）**：

- **为什么不做“全量六线谱 OMR 重绘”**：国内中文图片六线谱格式极不统一，且弦号/品位数字容错率为 0；一旦识别有 10% 错音，人工逐小节校对的成本会反杀收益（仅纯“歌词 + 和弦名”的无六线谱场景才适合重绘）。
- **真正可落地的方向**：保持**原图画质不重绘**（零错音幻觉），仅在新建连续谱时经用户确认，将压缩后的谱页图片发给云端多模态视觉模型，让 AI 识别每行谱子的上下边界（`yStart` / `yEnd`）、歌词段落与反复记号（`|: :|`、1 房 / 2 房、`D.S.`），直接返回单向播放顺序 JSON（如 `[{ pageIndex, yStart, yEnd, label }]`），填入连续谱编辑器供用户 5 秒微调确认。
- API 密钥由轻量中转服务保护，不写进 App，也不默认把用户电脑当服务器；识别结果保存在本地，之后完全离线演奏。
- 无论 AI 是否成功，原谱和手动连续谱都必须能继续使用。AI 只能生成新版本，不能覆盖原谱或已经确认的手动路线。

## 设计方向

界面追求 Kindle 的安静阅读感和“且记”的微暖纸张感，遵循 Apple Human Interface Guidelines 的信息层级、触控尺寸和设置组织方式。

设计约束以 [`DESIGN.md`](./DESIGN.md) 为准，几个不能回退的原则：

- 谱面是视觉中心，工具界面需要安静退场。
- 主色是暖纸色、墨色和低饱和墨蓝。
- 不使用紫蓝渐变、玻璃卡片、成功绿或通用 AI 工作台样式。
- 不把 AI 建议做成高饱和彩色中心模块。
- 主要触控目标至少 44 × 44pt。
- 演奏设置放在按需打开的底部抽屉。
- 演奏模式不保留常驻导航。
- 和弦图只表示常见指法，不宣称唯一标准。

## 下一步建议（2026-11-20 校准后的四阶段路线）

### 阶段 1：最小代码升级（直击收纳、整理成本与翻页控制权）

1. **演奏页增加「半屏步进 + 蓝牙脚踏板」**（`src/components/PlayerScreen.tsx`）：
   - 监听蓝牙翻页脚踏板常用键（`ArrowRight` / `PageDown` / `Space` 向前平滑滚动约 55%～65% 屏高，`ArrowLeft` / `PageUp` 回退），同时支持轻点屏幕大热区步进。
   - 手动步进或拖动时自动暂停自动滚动，互不抢控制权；定时滚动和音频同步滚动保留为熟曲可选模式。
2. **连续谱编辑器减负，把整理时间压到 10～30 秒**（`src/components/PerformanceScoreEditorScreen.tsx`）：
   - 增加「按原页序一键铺开」（如先一键生成 `1 → 2 → 3`，再复制第 1 页拖到末尾变成 `1 → 2 → 3 → 1`，10 秒解决跨页反复）。
   - 局部裁切默认改为「全宽上下横切」（左右默认 100% 宽度，只需上下拖动边界，比四边拉框快一倍）。
3. **谱夹收纳微补强**（`src/types.ts`、`src/components/LibraryScreen.tsx`、`src/components/SongDetailScreen.tsx`）：
   - 增加变调夹（如 `Capo 2`）、调式（如 `G 调`）标注，展示在谱库封面下方与歌曲页。
   - 增加轻量分组/筛选：`正在练` / `全部`。

### 阶段 2：真机 iPad 残酷自测（分水岭）

完成阶段 1 后，先不继续打磨 UI 或堆功能，直接用真机 iPad 实测（最快可先通过 `npm run dev` 在同一 Wi-Fi 下用 iPad Safari 打开局域网地址，满意后再用 Xcode 签名安装原生壳）：

1. 挑 **3 首最近真正想练、且包含跨页反复的新谱**（不要只用硬编码样本《愿你余生漫长》），连续练 3 天。
2. 验证三个指标：
   - 导入 + 整理一首歌能否控制在 10～30 秒内、不觉得烦？
   - 单向展开 + 半屏步进 / 蓝牙脚踏板，能否彻底消除跨页回跳卡顿？
   - 3 天后是否仍愿意打开它，而不是退回纸质谱或系统相册？
3. 在真机原生壳上确认本地数据退出重开后保留、屏幕常亮与后台恢复正常。

这一步没有通过前，不接入 AI。

### 阶段 3：验证成立后，再接「降维 AI」（只做切图排路线，不做全量重绘）

如果阶段 2 证明单向连续谱 + 人控推进成立，唯独复杂多段反复手动排仍有负担：

- 在编辑器增加可选按钮「AI 自动展开路线」；
- 上传压缩后的谱页图片给多模态视觉模型，仅返回原图切分纵坐标与单向顺序 JSON（不重绘音符），直接填入编辑器供用户 5 秒微调确认。

### 阶段 4：工程收尾（决定长期自用或发布时再做）

- 征得用户同意后初始化 Git 仓库做版本备份；
- 替换 Capacitor 默认 App 图标和启动图（若决定上架 App Store）；
- 决定第一版是否只支持 iPad，检查分屏和旋转布局；
- 视需要补充端到端自动验收测试。

## 接手时不要做的事

- 不要把项目重写成纯 Swift，现有 React 主体需要继续复用。
- 不要先做登录、云同步、课程、社区或商城。
- 不要下载或内嵌大型模型，除非用户明确批准并理解包体和隐私影响。
- 不要把 Mac 当默认云端服务器。
- 不要让脚踏板替代单向连续谱，也不要排斥脚踏板——正确组合是「单向展开消灭跨页回跳 + 脚踏板/半屏步进掌控节奏」。
- 不要追求全量六线谱 OMR 重绘，未来 AI 优先走「保留原图 + 版面切分与单向路线展开」的降维方案。
- 不要把固定 BPM 当成静态图片谱的准确滚动依据。
- 不要把《愿你余生漫长》的硬编码路线描述成通用 AI。
- 不要删除或覆盖用户原谱。
- 不要把模拟器成功写成真机成功。
- 不要为了显得完整，编造测试、识别准确率、用户数据或发布状态。

## 完成下一轮工作的最低交付

下一位 Agent 完成一轮修改后，至少应留下：

- 修改了什么，以及对应的真实问题。
- 运行过的构建或测试命令。
- 测试设备和尺寸。
- 成功证据与仍未通过的部分。
- 是否改动数据结构、iOS 签名或用户文件。
- 更新本文件中已经过期的状态。

