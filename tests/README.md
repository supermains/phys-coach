# 测试说明

## 目录

| 文件 | 作用 |
|---|---|
| `01-exam-curve.mjs` | 自习随等级、难度压低得分、倒 U 收益、压力反比、模拟考 3/4/2 节奏 |
| `02-camp-and-heat.mjs` | 上课随等级衰减、外培难度匹配、全模块、价格冷却、低分更亏 |
| `03-all-module.mjs` | 自习全模块、散步时全模块顺带、价格缓慢回落 |
| `04-price-curves.mjs` | 预赛饱和 / 复赛线性 / 决赛加速 三条曲线形状 |
| `05-preview-scan.mjs` | 7 活动 × 3 考试难度 × 5 外培难度 × 2 模块范围，预览不得出现 NaN |
| `06-state-leak.mjs` | “全模块”状态不会写进非法字段 |
| `07-efficiency-table.mjs` | 打印各等级下每种行动“每点体力收益”（调平衡用） |
| `08-heat-table.mjs` | 打印三档连续买卷的价格序列 |
| `browser/*.mjs` | 真实浏览器点击流测试（需要 Edge + CDP 9333） |

## 跑测试

```bash
# 只需 Node（用 DSH 自带的那个）
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node" tests/run-all.mjs

# 浏览器测试
"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --headless=new --no-sandbox \
  --allow-file-access-from-files --remote-debugging-port=9333 --user-data-dir=/tmp/e2e about:blank &
node tests/browser/exam.mjs
```

含随机采样的测试失败时会自动重试一次（`run-all.mjs` 内置）。

## 写新测试的约定

- 用 `new URL('../index.html', import.meta.url)` 定位游戏文件，别写绝对路径。
- 在 Node 里用最小 DOM 桩加载 `<script>`，通过 `window.PhysCoach` 的 `getState / act / advance / reset` 驱动。
- 断言用 `check(cond, msg)` 收集，最后统一打印 `PASS` / `FAIL`。
