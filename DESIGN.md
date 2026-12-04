# 吉他谱夹设计规范（纸墨版 · 对齐「且记」v1.8）

> 更新时间：2026 年 11 月 21 日 · 单一 Token 源见 [`src/styles/tokens.css`](./src/styles/tokens.css)

## 1. 视觉气质与原则

界面是一本安静、耐看的个人电子谱夹，追求 **Kindle 纸张感** 与 **「且记」v1.8 的纸墨体系**：整张暖纸铺开，通过统一字体、留白和 1px 细墨线建立层级，几乎不使用浮影与彩色卡片。真实谱页始终是唯一主角，功能控件退回纸面与细线，只在必要时出现。

| 原则 | 具体规则 |
| --- | --- |
| 整纸铺开，去卡片化 | 应用主面使用暖纸 `#f5f4ed`，内容与列表直接落在纸面上，靠 1px 细线分隔，不再给普通区块套白底圆角卡片和浮影。 |
| 一种书卷字体 | 全站阅读与界面统一使用「且记」适配版朱雀仿宋（`QieJi Paper`，已统一垂直居中度量），后备 `Songti SC`、`STSong`；仅和弦符号与数字字母按需使用系统无衬线。 |
| 唯一强强调色 | 全屏只在最核心的主动作（如「开始演奏」「导入乐谱」「保存并进入演奏」）使用深藏墨蓝 `#1b365d` 实底；次操作统一为透明纸底 + `1px solid #a5ad9d` 细描边。 |
| 极简阴影 | 全站阴影收敛为 2 档：真实谱页纸影（`--shadow-paper`）与弹出抽屉/控制条（`--shadow-sheet`）；普通按钮、表单、列表零阴影。 |
| iPad 触控友好 | 所有主要交互目标保持 `44 × 44pt`（`--touch-target`），按压缩放至 `0.96`，支持 `prefers-reduced-motion`。 |

---

## 2. Design Tokens（单一事实源：`src/styles/tokens.css`）

### 2.1 颜色 Token（对齐且记 v1.8）

| 类别 | Token | 色值 | 用途 |
| --- | --- | --- | --- |
| 纸面 | `--desk` | `#e9e7df` | 侧栏底 / 编辑器原谱桌面底 |
| 纸面 | `--paper` | `#f5f4ed` | 应用主纸面 |
| 纸面 | `--paper-bright` | `#faf9f5` | 谱页底面、浮层与抽屉纸面 |
| 纸面 | `--paper-subtle` | `#eeede4` | 分段控件底槽、极轻按压反馈 |
| 墨色 | `--ink` | `#181817` | 主文字、标题、主图标 |
| 墨色 | `--ink-soft` | `#4f4d47` | 歌手、次级文字与图标 |
| 墨色 | `--ink-muted` | `#64715f` | 灰绿辅助文字：时间、页数、空状态说明 |
| 墨色 | `--ink-faint` | `#8d9587` | 弱提示、占位符、禁用态 |
| 强调 | `--accent` | `#1b365d` | 深藏墨蓝：唯一主操作、选中态、和弦指位 |
| 强调 | `--accent-pressed` | `#132846` | 主操作按压 / 悬停态 |
| 强调 | `--accent-wash` | `#e8edf0` | 极淡灰蓝选中底（导航当前项、分段选中态） |
| 危险 | `--danger` / `--danger-wash` | `#7c4a42` / `#f4ecea` | 红褐危险色：仅删除确认与错误提示 |
| 线条 | `--border` | `#a5ad9d` | 次按钮、输入框底线与表单细描边 |
| 线条 | `--focus` | `#557492` | 键盘焦点环 |
| 线条 | `--line` / `--line-soft` | `#e2e4d8` / `#e8e5db` | 单行分隔线 / 工具栏底线 |

### 2.2 演奏暗色护眼域（`PlayerScreen` 专用）

| Token | 色值 | 用途 |
| --- | --- | --- |
| `--player-bg` | `#1e1d1a` | 深暖墨炭底，提升白亮谱纸阅读对比 |
| `--player-ink` / `--player-ink-soft` / `--player-ink-muted` | `#ebe8df` / `#b6b2a6` / `#8e8a7f` | 顶部歌名、状态与结束标记 |
| `--player-control-bg` / `--player-control-ink` | `rgba(24,24,23,.86)` / `#f5f4ed` | 顶部图标钮与倒计时蒙层 |
| `--player-warn-bg` / `--player-warn-ink` | `#ebe5d3` / `#3d3524` | 屏幕常亮提示条 |
| `--player-count-accent` | `#e5d8b8` | 倒计时大数字 |

### 2.3 字体与 6 档配对字号 / 行高

使用 `public/fonts/QieJiPaper-Regular.ttf`（朱雀仿宋 OFL 开源，统一垂直度量 850 / -150 / 200；协议保留在 `public/fonts/ZhuqueFangsong-OFL.txt`）。全站严禁组件内随意裸写零散字号，统一引用以下 6 档：

| Token | 字号 / 行高 | 使用范围 |
| --- | --- | --- |
| `--type-display` / `--line-display` | `28px / 36px` | 谱库主标题、歌曲页主歌名、总时长数字 |
| `--type-title` / `--line-title` | `24px / 32px` | 编辑器主标题、抽屉标题、空状态标题 |
| `--type-group` / `--line-group` | `18px / 28px` | 分组标题、书架歌名、和弦名称 |
| `--type-body` / `--line-body` | `16px / 24px` | 正文、歌手、输入框、主动作按钮 |
| `--type-control` / `--line-control` | `14px / 20px` | 导航、分段控件、次按钮、表单选项 |
| `--type-meta` / `--line-meta` | `12px / 16px` | 页数、时间、变调夹/调式小签、辅助说明 |

任何动态时间、页码与进度必须使用 `font-variant-numeric: tabular-nums`。

### 2.4 间距、圆角与阴影

- **间距**：严格使用 `--space-1` 至 `--space-8`（`4 / 8 / 12 / 16 / 20 / 24 / 28 / 32px`）。
- **圆角**：`--radius-paper: 2px`（谱页）、`--radius-control: 8px`（按钮/输入框）、`--radius-group: 12px`（分段容器/分组）、`--radius-sheet: 16px`（抽屉/演奏控制条）、`--radius-pill: 999px`。
- **阴影**：仅 `--shadow-paper`（真实谱页）与 `--shadow-sheet`（浮层抽屉与演奏控制条）2 档。

---

## 3. 组件与布局约束

- **顶栏**：统一使用 `--paper` 同色纸面 + 底部 `1px solid var(--line-soft)`，最小高 `60px`，无阴影。
- **主按钮**：`--accent` 实底 + `--paper-bright` 文字，无阴影，最小高 `44–48px`。
- **次按钮**：透明底 + `1px solid var(--border)` 细描边，悬停仅微调为 `--paper-subtle` 或 `--accent-wash`。
- **危险操作**：默认墨色，悬停或确认时才呈现 `--danger` 红褐与 `--danger-wash`。
- **分段切换**：`--paper-subtle` 底槽 + `--accent-wash` 选中块 + `--accent` 文字（谱库「全部 / 正在练」、歌曲页倒数、编辑器「上下横切 / 自由框选」完全统一）。
- **谱库封面与标签**：真实首张谱页直接作为封面（`1px solid var(--line)` + `--shadow-paper`）；变调夹与调式使用细描边小签（`1px solid var(--line)`），不堆砌高饱和色块。
- **去除装饰噪音**：不使用圆圈图标底、不使用彩色眉标叠字、不使用紫蓝渐变或毛玻璃卡片、不使用 `transition: all`。

---

## 4. 响应式断点

| 断点 | 适用范围 | 行为 |
| --- | --- | --- |
| `≥ 1024px` | 全局 / iPad 横屏 | 谱库左侧 `224px` 浅书桌侧栏 + 主内容居中（最大 `1120px`） |
| `768px – 1023px` | iPad 竖屏 | 谱库侧栏收窄至 `76px` 纯图标（`display: none` 隐藏文字，不竖排） |
| `≤ 900px` | 连续谱编辑器专用 | 编辑器原谱与时间线切换为单列 |
| `≤ 767px` | 手机 / 窄分屏 | 谱库切换为顶部导航栏，双列封面书架；导入页与歌曲页转为单列 |
