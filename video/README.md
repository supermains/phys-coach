# 物理竞赛教练模拟器 · 宣传片

三支 1080p30、无配音的横版片，全部用真实游戏画面 + 纯合成音乐。

```
video/
├── dist/                 成片（可直接发）
│   ├── whale-15s.mp4         15 秒 · 节奏样片
│   ├── whale-60s-gameplay.mp4 60 秒 · 纯玩法版（17 个机制点）
│   ├── whale-60s.mp4         60 秒 · 玩法 + 故事版
│   ├── whale-120s.mp4        2 分钟 · 完整故事版
│   └── stills/               四张封面帧
├── src/                  可复现的源文件
│   ├── trailer*.html         时间轴（所有动画是 seek(t) 的纯函数）
│   ├── capture-game.mjs      用 CDP 拍真实游戏界面
│   ├── sim-run.mjs           跑 10 年自动对局，导出事件与存档快照
│   ├── dump-snaps.mjs        从运行中的页面导出快照
│   ├── stage.mjs             把快照灌回游戏并截图
│   ├── stage-extra.mjs       行政楼 / 教学楼 / 高三名单补充截图
│   ├── render-frames.mjs     逐帧截图（可 --preview 只出几张）
│   └── audio*.py             numpy 合成配乐
├── assets/               素材（可重建，但保留以便快速重剪）
│   ├── shots/                15 秒版用的截图
│   ├── stage/                60s / 120s 版用的截图
│   └── sim/                  两轮 10 年的对局数据 + 关键存档快照
└── build/                渲染中间产物（git 忽略，可随时删）
```

## 一条命令级别的复现

```bash
# 本地静态服务 + headless Edge（CDP 9333）
python3 -m http.server 8899 --bind 127.0.0.1 &
"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --headless=new \
  --remote-debugging-port=9333 --user-data-dir=/tmp/dshv-video about:blank &

# 跑对局 → 导快照 → 截图
node /Users/mac/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node video/src/sim-run.mjs
node ... video/src/dump-snaps.mjs
node ... video/src/stage.mjs
node ... video/src/stage-extra.mjs

# 配乐
python3 video/src/audio60b.py      # → video/build/audio60b.wav

# 逐帧渲染（示例：60 秒玩法版，1800 帧约 90 秒）
SCALE=1 DUR=60 PAGE=http://127.0.0.1:8899/video/src/trailer-60b.html \
  OUTDIR=$PWD/video/build/frames60b node ... video/src/render-frames.mjs

# 编码
ffmpeg -framerate 30 -i video/build/frames60b/f_%05d.jpg -i video/build/audio60b.wav \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -shortest -movflags +faststart video/dist/out.mp4
```

> `node` 用 DSH 自带的：`/Users/mac/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node`
> `ffmpeg` 在 `.tools/bin/ffmpeg`（软链在 `~/.local/bin/ffmpeg`）
> 音频脚本直接写 `video/build/audio*.wav`。

## 各版本结构

### 60 秒玩法版（`whale-60s-gameplay.mp4`）

15 个镜头 × 4 秒，镜头切点落在 120 BPM 的小节线上：

| 时间 | 讲什么 |
|---|---|
| 0–4 | 一局三年，72 回合 |
| 4–8 | 一周三点体力，全队共用 |
| 8–12 | 五科 / D→S |
| 12–16 | 自习 / 上课 / 外培（真实行动卡） |
| 16–20 | 外培难度匹配 ×0.55 / 0.3 / 0.2 |
| 20–24 | 压力 70 打八折、过 100 病倒 |
| 24–28 | 9 条天赋，散步能消负面 |
| 28–32 | 隐藏属性：学能 / 勤奋 / 上限 / 退役倾向 |
| 32–36 | 每月模拟考，达标发钱 |
| 36–40 | 市预赛 96 分及格 |
| 40–44 | 省复赛 1,204 人 / 省队 2.5% |
| 44–48 | 决赛金 30% · 银 43% · 铜 27% / 集训队 6% |
| 48–52 | 高二三次谈话，高三当天退役 |
| 52–55 | 学费 = 60 + 14 × 团队积分 |
| 55–58 | 名声 0→200，六个称号 |
| 58–60 | 落版 |

### 60 秒故事版（`whale-60s.mp4`）

来自 `assets/sim/run2.json` 的真实 10 年对局（第 3 年取主线）：

| 时间 | 内容 |
|---|---|
| 0–6 | 一周三点体力 |
| 6.5–14 | 行动与取舍（外培 ¥220/人、压力 +40） |
| 14–21 | 压力 70 / 100 |
| 21–29 | 市预赛 96；省复赛 1,204 人、省队 2.5% |
| 29–37 | 第二年 8 人参赛，省一 0、晋级 0 |
| 37–45 | 第三年：江未晞 #29 进省队；谢青禾 #70 高三当天退役 |
| 45–52 | 决赛 111 分 #50 金牌；集训队取前 36 |
| 52–56 | 名声 127，全国知名 |
| 56–60 | 落版 |

### 2 分钟版（`whale-120s.mp4`）

同一条故事线拉长，保留完整的三年弧线（第一年 #191 → 第二年 0 晋级 → 第三年金牌）。

## 为什么这样拍

- **不录屏**：`trailer*.html` 里所有动画都是 `seek(t)` 的纯函数，同一秒永远得到同一帧，可以精确重剪、重渲。
- **不造画面**：所有界面截图都来自 `PhysCoach` 调试接口钉死的存档，数据与 `assets/sim/*.json` 一一对应。
- **不配音**：信息交给字幕卡和数字，改文案不用重录，静音也能看懂。

## 已知短板

- 15 秒版和 60 秒故事版仍保留人物名（真实对局所致）；纯玩法版是唯一完全去个人化的版本。
- 页面里细字在 1080p 下略软（截图是 2 倍像素，缩放下采样）。
- 配乐是 numpy 合成，长片（2 分钟）听感偏平，正式发布建议换真人编曲。
