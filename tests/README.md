# 测试说明

## 目录

共 **91 个 Node 测试**（编号到 95，19 / 23 / 33 / 42 为历史空号）＋ **6 个浏览器测试**。

| 文件 | 作用 |
|---|---|
| `01-exam-curve.mjs` | 自习随等级、难度压低得分、倒 U 收益、压力反比、模拟考节奏；理论5~8道综合大题、每题总分为5的倍数 |
| `02-camp-and-heat.mjs` | 上课随等级衰减、外培难度匹配、全模块、价格冷却、低分更亏 |
| `03-all-module.mjs` | 自习全模块、散步时全模块顺带、价格缓慢回落 |
| `04-price-curves.mjs` | 预赛饱和 / 复赛线性 / 决赛加速 三条曲线形状 |
| `05-preview-scan.mjs` | 7 活动 × 3 考试难度 × 5 外培难度 × 2 模块范围，预览不得出现 NaN |
| `06-state-leak.mjs` | “全模块”状态不会写进非法字段；高压顺带自习 ×0.8 |
| `07-efficiency-table.mjs` | 各等级下每种行动“每点体力收益”表 + 数值/方向断言 |
| `08-heat-table.mjs` | 三档连续买卷价格序列 + 涨价/衰减/回落方向断言 |
| `09-groups.mjs` | 分组 / 助理教练 / 独立体力 / 薪资 / 存档；真测 6 组上限 |
| `10-move-lock.mjs` | 换组锁定（含顺带自习） |
| `11-traits.mjs` | 学习能力 / 勤奋 / 放松不变 / 考试修正 |
| `12-talents.mjs` | 天赋开局、效果、散步消除、外培获得、高压刷新（固定种子随机） |
| `13-names.mjs` | 随机姓名（不重名 / 长度 / 每局不同 / 读档保持） |
| `14-sport.mjs` | 体育锻炼（全体 -36 / 习惯类削弱 / 小概率改掉） |
| `15-ceiling.mjs` | 潜力上限（中性全 S / 保底 A+ / 触顶打折） |
| `16-curve.mjs` | 成长曲线（早熟 / 标准 / 晚成）+ 废牌筛除 |
| `17-contest.mjs` | 两学年比赛链路；省队S资格与统计、集训队、教练经验、里程碑插画、病假不参赛、高三淘汰保留奖项 |
| `18-retire.mjs` | 退役（高一不判定 / 高二落榜 3 周后判定 / 谈话有效 / 谈话压到 <10% 归零） |
| `20-facility.mjs` | 设施投资（等级 / 费用 / 收益加成） |
| `21-markup.mjs` | 渲染标记完整；外培「35 关系点」提示、考试卡无 `[[` 原始标记、方法论 +0.0% |
| `22-grade.mjs` | 年级（初三 / 高一 / 高二） |
| `24-recruit.mjs` | 招生（4~5 人 / 初三入学 / 年级独立推进） |
| `25-expel.mjs` | 劝退（扣人 / 压力 / 学费 −20% 持续 2 次结算 / 退役周免学费 / 保底一人） |
| `26-capacity.mjs` | 分组容量（初始 8 / 扩建 +2 / 费用随人数 / 换组限制 / 招生坐满） |
| `27-reputation.mjs` | 关系点（模拟考不封顶 / Lv1 免费 / Lv2 要关系点 / Lv3 维护与降档） |
| `28-fame.mjs` | 名声（比赛计分 / 年级倍率 / 不衰减 / 称号阈值） |
| `29-exchange.mjs` | 生源额度折算（正常 / 关系点抵钱 / 钱抵关系点 / 50% 上限 / 不足拦截） |
| `30-methodology.mjs` | 方法论（学习 +0.1%/点·封顶 20% / 选拔 0.05 分位/点·封顶 50 / 新手下限） |
| `31-archive.mjs` | 历年成绩（比赛后写入个人 contestLog） |
| `32-preset.mjs` | 安排方案（记录 / 保存 / 跨周套用 / 中断 / 清空） |
| `34-academic.mjs` | 课内考试（750 分制 / 每学年 4 次 / 目标线 / 拨款 / 决赛免考，固定种子随机） |
| `35-national-source.mjs` | 全国级生源（省级 4 档解锁 / 名声门槛 / ¥25000+60 关系点 / 可连续加档） |
| `36-scout-unlimited.mjs` | 生源档位（县开局 6、市开局 1 / 连买 120 档不截断 / 读档保留 / 省与全国可连续加档） |
| `37-contest-spread.mjs` | 赛场分布（sd 标定 / 省与全国切线护栏） |
| `38-subsidy.mjs` | 新校生均补贴（前 72 回合 early / 之后 late / 封顶 300、1300 / 到期停止） |
| `39-elite-train.mjs` | 尖子组体力 + 重点培养（扣费 / 一次性 / 解除上限 / 4 回合结束） |
| `40-shortfall.mjs` | 经费不足提示（周结算缺口 / 行政楼还差金额 / 充足时不提示） |
| `41-contractor.mjs` | 竞赛机构（解锁 / 冷却 / 倍率 / 教练成长 / 赠教练 / 宽限 / 培训费折扣实扣） |
| `43-help.mjs` | 帮助（首次弹出 / 5 步教程 / 目录章节 / 关闭重开） |
| `44-coach.mjs` | 主教练成长（经验 / 等级 / 技能点 / 教学效果 / 重置与冷却） |
| `45-events.mjs` | 学生事件（弹窗 / 选项代价 / 技能门槛 / 教练经验 / 关闭） |
| `46-art.mjs` | 里程碑插画（入队 / 去重 / 优先级 / 弹窗 / 关闭） |
| `47-school-class.mjs` | 竞赛班建制（兴趣小组 / 竞赛班 / 拔尖班 / 一次性投入 / 三处倍率） |
| `48-history.mjs` | 年度报告 / 校史馆（真实 awards 口径 / 快照 / 去重 / 趋势图） |
| `49-high3.mjs` | 高三出口（准备度 / 冲刺 / 集训队 top2 / 奖励 / 大学档位） |
| `50-alumni.mjs` | 校友 UI（统计 / 筛选 / 名单 / 关闭） |
| `51-bond.mjs` | 师生关系（谈心 / 冷却 / 事件 / 课内辅导 / 毕业捐赠 / 名单标签） |
| `52-eval.mjs` | 教育局评估（三项判定 / 信任 / 评级门槛 / 结局） |
| `53-achievements.mjs` | 成就（解锁 / 去重 / 跨存档 / 成就点） |
| `54-ui-state.mjs` | UI 状态（不入档 / 重置 / 旧档迁移 / 旧档 `facilities.coach` → 教练实体迁移） |
| `55-route.mjs` | 学生路线（推导 / 指定 / 阳奉阴违 / 窗口 / 批量） |
| `56-flavor.mjs` | 路线提醒时机 / 日志趣味事件 |
| `75-info-leak.mjs` | 信息泄露（名次与考试预览只读观测估计 / 熟练收益取整） |
| `76-contest-estimate.mjs` | 赛场预估（按赛场分布 + 观测估计给出名次/分数区间、置信度、市预赛达标率） |
| `77-live-replay.mjs` | 赛事实时回放：真实标记（心算判零/肾上腺素/怯场/路线/高压）、分数线、回放总分对齐、状态类天赋影响过程不改分、实验考试（理论 3h 320 + 实验独立 1h；2 道大题/4 小问 / 80 分；总分 400） |
| `78-p0-fixes.mjs` | P0 修复：自动/手动拨款一致（不重复发）、pauseMoney 纯预测、赤字红线可见（信息条 X/8、日志、评估、撤并原因）、管理技能事件折扣、省二退役单独档 |
| `79-downgrade-warn.mjs` | 临时降级（只减维护、不返还、恢复按原价 50%、实验室上限/重建）、升级前现金流预检与风险提示、暂停卡止损入口、黄牌整改（首次 8 周黄牌 / 整改年清零 / 再犯撤并） |
| `80-bonus-installments.mjs` | 奖金分期：40% 即发 + 60% 分 12 个月（每月 1 期、尾差守恒、同周不重发、省复赛/邀请赛、待发奖金 UI 与结果文案） |
| `81-bonus-cover.mjs` | 赤字自动提前兑现待发奖金：默认开启、全额/部分补齐、关闭照旧记赤字、按到期先后、预检/暂停/信息条/设置与帮助 |
| `82-logo.mjs` | Logo 接入（C 方案「极简黑板·粉笔槽」）：资产齐全、favicon.ico 三帧、顶栏换图、标题页品牌锁定、theme-color |
| `83-contest-e5.mjs` | 2024 第41届参考标定 + 经济补偿：320理论/400全能赛场、5~8道综合大题、省队1.5%、奖金与40%分期、切线（文件名沿用 e5） |
| `84-upgrade-level.mjs` | 申报升级按级别（不按学年）：条件固定 3/11、6/14；当前评级期间累计省一、升级清零、失败保留；设施/实验室一次性关系点 15/60/200、恢复半价；UI/帮助/旧档迁移 |
| `85-class-stamina.mjs` | 竞赛班建制新投入（竞赛班 ¥60,000+150 关系点+80 名声 / 拔尖班 ¥200,000+900 关系点+150 名声）与体力奖励（竞赛班 +1、拔尖班 +2/组；尖子组叠加至 7；课表扩展、存档、UI/帮助） |
| `86-camp-award.mjs` | 高三最高奖项识别：省赛 `qualified`=省队、决赛 `team`=集训队；真实决赛结算路径、毕业奖项加分（省队 18 / 集训队 45）与集训队保送 top2 |
| `87-county-ceiling.mjs` | 县生源上限 A（无 S）、取消小/大天才、潜力上限六次方平滑递减、触顶后保留 1% 象征性增长、重点培养 ¥200,000 |
| `74-ui-wiring.mjs` | UI 点击链路静态检查（选择器里的 data-* 都必须有处理分支） |
| `73-school-events.mjs` | 学校事件（触发 / 友好效果 / 对手胜负 / 经费不足 / 迁移） |
| `72-schools.mjs` | 学校生态（生成 / 实力年度更新 / ace 换代 / 拨款池 / 赛场 ace / 迁移） |
| `71-milestone.mjs` | 里程碑（首次 A / 熟练满 100 / 省一 / 省队 / 去重 / 迁移） |
| `70-recruit-pool.mjs` | 招生候选池（池大小 / 初步评估 / 勾选入学 / 名额上限 / 候选人评估上限 2） |
| `69-measure.mjs` | 知识观测（日常粗估 / 考试升级 / 光环与破除 / 勤奋调制 / 迁移） |
| `68-scout.mjs` | 隐藏属性侦察（评估 / 成本 / 冷却 / 区间收窄 / 五档词 / 被动观测 / 迁移） |
| `67-idea.mjs` | 创意讨论（触发 / 冷却 / 成功率 / 顿悟 / 失败代价 / 放弃 / 加成分层） |
| `66-standing.mjs` | 全省名次常驻面板（开局即有名次 / 训练上升 / 离队下跌 / 历史封顶 60） |
| `65-invitational.mjs` | 季度邀请赛（时间点 / 资格门 / 全部体力 / 奖励 / 一次 / 月度成长评审） |
| `64-sim-seed.mjs` | sim 与浏览器同种子初始名单对拍 |
| `63-seed.mjs` | 可复现种子（URL seed / RNG 状态存档 / 同操作结果一致） |
| `62-affinity.mjs` | 亲和发现 3 次 / 单科自动遍历 / 单风格自动遍历 / 已确认考试加成 |
| `61-reload-schedule.mjs` | 刷新读档保留课表（含习题课/考试槽）/ week / 存档版本 |
| `60-clock.mjs` | 自动时钟 / 暂停策略 / 存档 v9 / 旧档迁移 |
| `59-reform-experiment.mjs` | 考纲改革 / 训练门槛 / 外培 4 类 / 实验室 / 实验操作 |
| `58-timetable.mjs` | 组级课表 / 自动推进 / 暂停 / 教练注意力 / 考试槽位 |
| `57-v8-training.mjs` | 双指数 / 风格修正上限 / 亲和过滤 / 习题课 4 模式 / 记忆衰减 / 知识地板 / 风格解锁 / 存档迁移 |

### 浏览器测试（`tests/browser/`）

需要 Edge headless + CDP 9333，目录内每个文件是独立的一次真实点击流：

| 文件 | 作用 |
|---|---|
| `exam.mjs` | 全队自习 / 难度选择 / 模拟考节奏 / 刷新存档 |
| `stress.mjs` | 散步 / 集体吃饭 / 顺带自习 / 病假 / 刷新存档（`ui` 非枚举，需直接读 `PhysCoach.getState().ui`） |
| `camp.mjs` | 外培（先花 35 关系点真实解锁）/ 全模块扣费 / 训练五科 / 日志实际难度 / 价格冷却 |
| `all-module.mjs` | 自习全模块 / 散步全模块顺带 / 价格缓慢回落 |
| `groups-lock.mjs` | 顺带自习也锁换组（置灰 / 提示 / 拒绝 / 新周解锁） |
| `run-all.mjs` | 顺序跑上面 6 个测试并汇总 PASS/FAIL，失败 exit 1 |
| `shot.mjs` | **截图工具，不是测试**：`node tests/browser/shot.mjs <输出路径> [宽] [高] [要执行的 JS]` |

## 跑测试

```bash
# 只需要 Node（用 DSH 自带的那个）
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/node/bin/node" tests/run-all.mjs
```

`run-all.mjs` 的行为：

- 按文件名顺序跑全部 `NN-*.mjs`，最后打印 `全部通过（60/60 个测试）` 或失败数量。
- 含随机采样的测试失败时会**自动重试一次**；如果重试通过，会显式打印「首轮失败后重试通过」以及**首轮失败的具体原因**（不会只显示“重试通过”）。
- 校验测试数量：发现数量少于文档记录的 60 个会报错并列出缺失编号；多于 60 个会提示更新本 README。

```bash
# 浏览器测试：先起 Edge headless（CDP 9333）
"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --headless=new --no-sandbox \
  --allow-file-access-from-files --remote-debugging-port=9333 --user-data-dir=/tmp/e2e-dsh about:blank &

# 一次跑 6 个（推荐）
node tests/browser/run-all.mjs

# 或单独跑
node tests/browser/exam.mjs
```

浏览器测试跑完可 `pkill -f 'remote-debugging-port=9333'` 关掉 Edge。

## 模拟工具

`tools/sim.mjs` 是长期平衡模拟（不参与 run-all）：

```bash
node tools/sim.mjs --help
node tools/sim.mjs --seeds 3 --quiet
node tools/sim.mjs --seeds 5 --years 10 --max-groups 6 --actions 3 --detail 1
```

参数非法（如 `--seeds abc`）会打印「参数错误」并 exit 2；`--max-groups` / `--actions` 越界会自动 clamp 并打印警告。

## 写新测试的约定

- 用 `new URL('../index.html', import.meta.url)` 定位游戏文件，别写绝对路径。
- 在 Node 里用最小 DOM 桩加载 `<script>`，通过 `window.PhysCoach` 的 `getState / act / advance / reset` 驱动。
- 断言用 `check(cond, msg)` 收集，最后统一打印 `PASS` / `FAIL`；任何新测试都要在 README 表格里登记（run-all 会按表格核对数量）。
- 依赖随机数的测试请注入固定种子（参考 `tools/sim.mjs` 的 `mulberry32`），不要靠放宽阈值掩盖偶发失败。
| `88-exam-400.mjs` | 320→400：实验解锁前理论320 / 解锁后320+80 / 模块考与市预赛理论320 / scorePaper 与排名缩放 |
| `89-exam-big-problems.mjs` | 综合大题：理论5~8道、小计2~4问、每题总分5的倍数、合计320；实验2×40=80；模块考与随机覆盖 |
| `90-exam-calibration.mjs` | 2024 第41届多省参考线、理论/400字段、统一标定、模拟考缩放、帮助与省队S资格 |
| `91-rival-growth.mjs` | 公开对手成长：无隐藏追赶/稳定成长分解、同辖区+实力接近榜单、仅入省队者具名、全国仅沿用具名省队对手 |
| `92-ux-batch.mjs` | v9.38：自动招生回退 / 省队无S硬门槛 / 10·20年结算触发 / 教练助手 / 赛后诊断 |
| `93-textbook.mjs` | v9.39 校本教辅：编研/灵感融合/质量门槛/日常教材/研习/突破/年度名额/作者收益 |
| `94-exam-reweight.mjs` | v11 考纲降权：模块/风格权重、gen3/gen4成长倍率、决赛难度封顶（gen3 B/A、gen4 B、模拟考同步） |
| `95-live-queue.mjs` | 同周多组考试进入直播队列：独立 examId/组别/entries、lastExam不覆盖队列 |
