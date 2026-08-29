---
name: 我的生活台
description: 沉浸、安静、通透的本地个人生活管理界面
colors:
  canvas-blue: "#1c2d47"
  canvas-deep: "#0d1728"
  glass-surface: "rgba(16, 30, 52, .46)"
  luminous-text: "#f7f9ff"
  secondary-text: "#c8d4e4"
  quiet-accent: "#9ebaf4"
  accent-text: "#d4e1ff"
  danger-text: "#ffb4b4"
typography:
  display:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "38px"
    fontWeight: 610
    lineHeight: 1
    letterSpacing: "-0.03em"
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "10px"
    fontWeight: 620
    lineHeight: 1.2
    letterSpacing: "0.035em"
rounded:
  control: "11px"
  card: "20px"
  feature-card: "22px"
spacing:
  xs: "8px"
  card-gap: "18px"
  section: "24px"
  page-inline: "44px"
components:
  button-primary:
    backgroundColor: "rgba(215, 228, 255, .18)"
    textColor: "{colors.luminous-text}"
    rounded: "{rounded.control}"
    height: "40px"
    padding: "0 14px"
  card-glass:
    backgroundColor: "{colors.glass-surface}"
    textColor: "{colors.luminous-text}"
    rounded: "{rounded.card}"
    padding: "22px"
---

# Design System: 我的生活台

## Overview

**Creative North Star: "暮色生活画布"**

整个应用是一张连续的深蓝暮色画布。侧栏、工具栏和内容卡片像同一环境中的不同材质层，而不是互相拼接的后台面板。macOS“天气”App 是材质、空间与动效参照，但所有信息和操作仍明确属于个人生活管理。

**Key Characteristics:**

- 深海军蓝、灰蓝、靛青与少量低饱和紫色构成统一环境。
- 半透明侧栏和深色玻璃卡片共享背景透色、细边框与低透明阴影。
- 信息层级依赖字号、字重、间距和透明度，不依赖高饱和色块。
- 动效短促自然，背景变化缓慢，操作反馈克制。

## Colors

采用受控的全画布色彩策略：深色环境占主导，灰蓝负责空间过渡，柔和靛蓝仅用于关键状态和局部环境光。浅色主题提高背景亮度与饱和度，但不回到纯白后台。

**The One Atmosphere Rule.** 八个页面只允许轻微色温变化，所有页面必须看起来属于同一个暮色环境。

## Typography

显示与正文都使用 Apple 系统字体栈，并为中文提供苹方与微软雅黑回退。中文标题采用 610 左右的中等字重，最大页面标题为 38px；短标签使用较小字号和适度字距。日期与数字使用等宽数字特性，不引入独立技术字体。

**The Quiet Hierarchy Rule.** 标题不超过营销式尺度，层级优先由字号、字重与透明度建立。

## Layout

桌面端保持左侧导航与右侧内容结构。侧栏为 272px；顶部信息并入内容环境；主内容左右内边距为 44px，最大宽度为 1600px。1180px 以下将双栏业务区域改为单栏；900px 以下侧栏缩至 218px；720px 以下改为 82px 图标导航；所有已检查视口不得产生横向溢出。

## Elevation & Depth

深度由背景环境光、20–36px 的真实 `backdrop-filter`、低透明度浅色边框和宽而淡的偏移阴影共同建立。卡片阴影为环境层级，不形成明显黑边；侧栏、工具栏和内容层都能透出同一背景。

**The Shared Material Rule.** 禁止独立纯白或纯黑面板；玻璃材质必须表达层级关系，而不是装饰性发光。

## Shapes

主要卡片使用 20px 圆角，样板空状态使用 22px，普通控件使用 11px。状态标签可使用紧凑小圆角，按钮不做过度圆润胶囊。所有边框保持 1px。

## Components

### Buttons

- **Primary:** 40px 高、11px 圆角、低饱和半透明浅色填充，使用细边框与轻微内高光。
- **Secondary:** 同尺寸的更低透明度材质，不与主操作争夺注意力。
- **Hover / Focus:** 仅提高背景和边框亮度；按下缩放至 98%；键盘焦点使用 2px 浅色轮廓。

### Chips

- **Style:** 状态筛选由一层深色玻璃承载，未选项透明、选中项使用较亮半透明填充。
- **State:** 切换通过 160–180ms 的颜色、边框和 1px 位移完成。

### Cards / Containers

- **Corner Style:** 普通卡片 20px，功能性空状态 22px。
- **Background:** 深色半透明渐变，透出页面环境光。
- **Shadow Strategy:** 宽、淡、有偏移的环境阴影配合 1px 边框。
- **Internal Padding:** 18–24px，根据内容密度调整。

### Inputs / Fields

- **Style:** 深色半透明输入面、1px 低透明边框、10–12px 圆角。
- **Focus:** 使用全局浅色焦点轮廓；文字与占位符保持可读层级。

### Navigation

侧栏使用 36px 模糊与轻微饱和度增强。默认项为浅色次级文字；悬停只增加少量亮度；选中项使用低透明填充与细边框，不使用大块高饱和蓝色。

## Do's and Don'ts

### Do:

- **Do** 保留线性图标、可见焦点、真实状态和清晰操作层级。
- **Do** 使用轻微淡入、位移、亮度和边框变化表达状态。
- **Do** 让空状态成为与内容对齐、尺寸适中的安静玻璃卡片。
- **Do** 尊重 `prefers-reduced-motion`。

### Don't:

- **Don't** 加入天气、云朵、温度、降雨或地图内容。
- **Don't** 使用白底后台、霓虹、电竞、彩虹描边或营销式大标题。
- **Don't** 添加虚假 macOS 窗口按钮、无意义统计卡或代码中不存在的功能。
- **Don't** 用 Emoji 替代线性功能图标。
