# CitizenZ OS Design System

## Product context

- **Product:** 市民 Z 的私有个人工作流系统。
- **Purpose:** 连接机会、内容生产、知识资产、Skill 孵化、商业验证和数据复盘。
- **Primary user:** 市民 Z。
- **Project type:** 高信息密度的个人工作台。

## Design read

CitizenZ OS 是个人编辑部和工作流作战台的结合。它应当像一个真实运转的系统，而不是通用 SaaS 后台，也不使用赛博朋克式的虚构未来感。

## Design dials

- **Design variance:** 5/10
- **Motion intensity:** 3/10
- **Visual density:** 7/10

## Aesthetic

- 默认使用克制的浅色主题。
- 暖灰中性表面，墨黑文字，钴蓝作为唯一品牌强调色。
- 橙色和绿色只表示真实状态，不承担装饰用途。
- 用网格、边界和排版组织内容，减少卡片、阴影和胶囊组件。
- 允许少量编辑排版变化，但数据列表保持严格对齐。
- 深度只用于表达界面层级：固定导航、当前工作面和可操作区域可以轻微抬升，普通内容保持平面。

## Typography

- **Display and brand:** Bricolage Grotesque
- **Chinese UI and body:** Noto Sans SC
- **Data, dates and IDs:** IBM Plex Mono
- **Loading:** Fontsource 自托管字体包；字体文件随构建产物发布，并使用 `font-display: swap`

## Color tokens

- `--paper: #F2F0E9`
- `--surface: #FBFAF6`
- `--ink: #191A17`
- `--muted: #686962`
- `--line: #D6D2C7`
- `--blue: #2855DF`
- `--blue-soft: #E5EAFF`
- `--orange: #D85A2E`
- `--green: #23715A`

## Spacing and shape

- Base unit: 4px
- Density: compact but readable
- Main spacing scale: 4, 8, 12, 18, 24, 36, 48, 72
- Radius: 4px controls, 8px grouped surfaces
- Elevation: `--shadow-low` 用于分组表面，`--shadow-medium` 只用于当前主工作面
- Avoid shadows unless elevation carries real meaning

## Layout

- Desktop uses a narrow left navigation and wide work surface.
- The overview begins with the real production chain, not a generic card grid.
- Tables and ledgers use consistent numeric columns and restrained separators.
- Below 820px, navigation becomes a horizontal strip and every multi-column surface collapses explicitly.

## Motion

- Use 160ms transitions for hover/press feedback and 340ms for view or surface entry.
- Page entry uses opacity plus a 10-12px vertical offset; data strips may use short staggered entry.
- Hover elevation should never exceed 4px and must settle immediately on press.
- Do not use scroll hijacking, parallax, decorative looping or cursor effects.
- Respect `prefers-reduced-motion`.

## Content rules

- Display only real data or clearly marked unavailable states.
- Never invent traffic, revenue, conversion or task health figures.
- Do not expose local paths, full private documents, client information, credentials or network configuration.
- Keep copy functional and direct. Avoid marketing filler.
