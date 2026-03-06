# TimeMark Design System (Style T: The Thread)

> **Design Concept**: 时间是一条连续的线。记录是节点，未来是轨迹。极简、温暖、秩序。
> **Keywords**: Minimalist, Warm, Orderly, Flow.

## 1. 核心配色 (Color Palette)

采用了低饱和度的莫兰迪色系与高对比的强调色。

### Primary (主色 & 背景)
- **Warm Canvas (底色)**: `#f6f5f2` (CMYK: 2, 2, 3, 0) - 一种温暖的米灰色，护眼且高级。
- **Ink Black (墨黑)**: `#2c2926` (CMYK: 60, 60, 60, 90) - 用于主要文字、图标。

### Accent (强调色)
- **Seal Red (印泥红)**: `#b92b27` - 用于“当前状态”、录音按钮、高亮数据。
- **Thread Grey (线灰)**: `rgba(44, 41, 38, 0.2)` - 用于时间线。

### Functional (功能色)
- **Focus Blue**: `#3b82f6` - 深度工作
- **Rest Yellow**: `#facc15` - 休息/娱乐
- **Future Dash**: `rgba(44, 41, 38, 0.1)` - 未来虚线

## 2. 字体排版 (Typography)

利用 Serifs 和 Sans-Serifs/Mono 的对比来建立信息层级。

### Font Stack
- **Serif (标题/内容)**: `Noto Serif SC` (宋体). 用于页面标题、卡片标题、大段文字。传达人文感。
- **Monospace (数据/时间)**: `Space Mono` (等宽). 用于时间戳 (`08:00`)、时长 (`2h 30m`)、标签。传达记录的精准感。

### Hierarchy
- **H1 (Page Title)**: Noto Serif SC, 32px/700
- **H2 (Card Title)**: Noto Serif SC, 20px/700
- **Body**: Noto Serif SC, 14px/400
- **Label**: Space Mono, 12px/400, Uppercase

## 3. 品牌标识 (Logo & Icon)

### Logo Concept
- **Thread T Mark**: 以「纵向时间线 + 顶部横向笔画」构成抽象字母 `T`，并融合过去/现在/未来三个节点。
- **Node Semantics**:
	- 顶部红点（`#b92b27`）：当前时刻 / 正在发生
	- 中部空心点（`#2c2926` 边框）：可编辑记录节点
	- 底部实心点（`#2c2926`）：已沉淀轨迹
- **Brand Tone**: 保持克制、秩序感与轻人文气质，不使用高饱和或拟物复杂效果。

### Logo Usage
- **Background Priority**: 首选 `#f6f5f2` 或白底；深色底需保留足够对比。
- **Clear Space**: 四周至少保留 `0.5x`（x 为 logo 主圆直径）的留白。
- **Minimum Size**:
	- UI 内品牌角标：`24px`
	- Favicon：`16px`（仅保留 mark，不带文字）
	- PWA / App Icon：`192px+`
- **Wordmark**: 中文主名使用「时刻」，英文副标使用 `TimeMark`（`Space Mono` 全大写）。
- **Dark Variant**: 深色模式下自动切换到亮色字标与暗底 mark（通过 `prefers-color-scheme: dark` 与 `.dark` token 覆盖）。

### Icon System（已落地）
- **App/PWA**: `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`
- **App/PWA Dark**: `public/icon-dark-192.png`, `public/icon-dark-512.png`, `public/icon-maskable-dark-512.png`
- **Web/Favicon**: `public/favicon.ico`, `public/favicon-32x32.png`, `public/favicon-16x16.png`, `public/apple-touch-icon.png`
- **Web/Favicon Dark**: `public/favicon-dark-32x32.png`, `public/favicon-dark-16x16.png`, `public/apple-touch-icon-dark.png`
- **Vector Source**: `public/brand/timemark-mark.svg`, `public/brand/timemark-logo.svg`, `public/brand/timemark-mark-dark.svg`, `public/brand/timemark-logo-dark.svg`

## 4. 核心组件 (Components)

### The Thread (轨迹线)
时间轴的核心视觉元素，贯穿整个应用体验。
- **Line Style**: Solid (`1px` width) for Past; Dashed for Future.
- **Node (节点)**: Circular, typically `10px` with `2px` border. Active nodes pulse or have a solid fill.
- **Alignment**:
    - **Mobile**: Left-aligned (with padding).
    - **Desktop**: Left-aligned at 200px (approx 25% width) to create a scanning line.

### The Card (时间卡片)
- **Background**: `#ffffff` (White)
- **Shadow**: `0 4px 12px rgba(44, 41, 38, 0.05)` (Subtle warm shadow)
- **Border Radius**: `12px`
- **Behavior**: Hover elevates the card (`-2px`).

### The Switcher (视图切换)
用于统计页（Stats）的时间维度切换。
- **Options**: [ 日 | 周 | 月 | 年 ]
- **Default**: 日 (Day)
- **Visual**: Pill-shaped container, active item is Black with White text.

### Navigation (Sidebar / Dock)
- **Mobile**: Floating Dock at bottom center.
- **Desktop**: Fixed Sidebar (Width: 260px). Requires User Profile section at the bottom.

## 5. 布局规范 (Layout)

### Mobile Application
- **Files**: `mobile_home.html`, `mobile_stats.html`, `mobile_settings.html`
- **Structure**: Vertical scroll, single column.
- **Navigation**: Persistent floating dock.

### Desktop Application
- **Files**: `desktop_home.html`, `desktop_stats.html`, `desktop_settings.html`
- **Sidebar**: Fixed on left.
- **Home Layout**: "Thread Flow". Time on left (Left col), Line in middle, Content cards on right (Right col). strictly uses Flexbox to prevent overlap.
- **Stats Layout**: "Dashboard Grid". Combined charts and key metrics.

## 6. 动效原则 (Motion)

- **Slide In**: Elements should gently slide up (`translateY(10px) -> 0`) upon loading.
- **Pulse**: The "Current/Active" indicator should have a subtle breathing animation.
- **Hover**: Interactive elements (Cards, Buttons) must utilize hover states for feedback.
