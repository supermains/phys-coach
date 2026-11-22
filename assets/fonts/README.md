# 像素字体

- `ark-pixel-12px-subset.woff2`：**方舟像素 12px**（Ark Pixel, OFL-1.1）的游戏字符子集，
  仅含 `js/`、`css/`、`index.html` 里出现过的字符（约 1100 字，31KB）。
- `Cubic_11.woff2`：**Cubic 11**（OFL-1.1），作为 Ark Pixel 缺字的兜底。
  Ark Pixel 12px 缺 `势即奖廊愈执拖搬擎斜施概滚热然窗紧翁裴警餐` 等 28 个字，
  这些字由 Cubic 11 渲染。
- 许可：`LICENSE-ark-pixel.txt`、`LICENSE-cubic-11.txt`。

## 重新生成子集

改完文案后如果出现新字，运行：

```bash
python tools/subset-font.py path/to/ark-pixel-12px-proportional-zh_hans.otf
```

需要 `fonttools` 和 `brotli`（`pip install fonttools brotli`）。
字体栈在 `css/style.css` 的 `--font-pixel`，顺序是 Ark Pixel → Cubic 11 → 系统等宽。

## 来源

- Ark Pixel：https://github.com/TakWolf/ark-pixel-font
- Cubic 11：https://github.com/ACh-K/Cubic-11 （经 fusion-pixel-font 仓库分发）
