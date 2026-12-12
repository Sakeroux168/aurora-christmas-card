# 极光圣诞贺卡

极光下的粒子圣诞树会随开场动画点亮。拖动可以转动树，点击夜空可以放烟花。打开「定制祝福」填写收件人和祝福语，导入照片后点击树上的相框，就能在照片转盘中浏览。「下载 HTML」会把祝福和照片一起保存在一份可以离线打开的贺卡里。

[打开贺卡](https://sakeroux168.github.io/aurora-christmas-card/) · [查看任务 001 验收报告](reports/001.md)

## 本地打开与构建

直接用浏览器打开仓库根目录的 `index.html` 即可使用。修改 `src/` 后，在项目目录用 Node.js 运行以下命令，再刷新浏览器。构建只使用 Node.js 内置模块。

```sh
node build.mjs
```

提交源码变更时一并提交重新生成的 `index.html`，GitHub Pages 从 `main` 分支根目录发布。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/template.html` | 页面结构、默认贺卡数据和内联占位符 |
| `src/style.css` | 布局、控件和 CSS 动画 |
| `src/app.js` | Canvas 绘制、交互、定制和导出 |
| `src/font.css` | 标题用 Great Vibes 字体的内嵌 WOFF2 子集 |
| `src/font-license.txt` | 字体版权声明和 SIL Open Font License 1.1 全文 |
| `build.mjs` | 将源码、字体和许可证合并为单个 HTML |
| `index.html` | 可以发布、离线打开的构建成品 |
| `tasks/` | 按编号保存的任务单 |
| `reports/` | 各任务的实现、实测结果、问题和待定事项 |
