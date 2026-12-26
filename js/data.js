/* ============================== 常量与配置 ============================== */

// 生源：决定新生的起点、学习能力、上限与成长曲线
const SCOUT_PIP_MIN = 6;    // 档位条至少画几格
const SCOUT_PIP_MAX = 12;   // 档位条最多画几格，超出部分用 +N 表示（档位本身不设上限）
const SOURCE_TIERS = [
  { name: '县',   recruitCost: 0,    recruitRep: 0,  fameReq: 0,   startStep: 6, stepCost: 560,   stepRep: 0,
    xp: [30, 100], apt: [0.75, 1.15], ceil: [['B', 0.35], ['A', 0.65]], curves: { early: 0.25, normal: 0.40, late: 0.35 } },
  { name: '市',   recruitCost: 400,  recruitRep: 0,  fameReq: 0,   startStep: 1, stepCost: 1200,  stepRep: 5,
    xp: [100, 230], apt: [0.90, 1.30], ceil: [['B', 0.05], ['A', 0.45], ['S', 0.50]], curves: { early: 0.30, normal: 0.40, late: 0.30 } },
  { name: '省',   recruitCost: 1200, recruitRep: 2,  fameReq: 60,  startStep: 0, stepCost: 5600,  stepRep: 21,
    xp: [150, 300], apt: [1.00, 1.40], ceil: [['B', 0.00], ['A', 0.40], ['S', 0.60]], curves: { early: 0.30, normal: 0.50, late: 0.20 } },
  { name: '全国', recruitCost: 3000, recruitRep: 5, fameReq: 120, startStep: 0, stepCost: 25000, stepRep: 60,
    xp: [250, 420], apt: [1.15, 1.50], ceil: [['B', 0.00], ['A', 0.10], ['S', 0.90]], curves: { early: 0.40, normal: 0.50, late: 0.10 } }
];

const SAVE_KEY = 'phys-coach-sim-v1';
const SAVE_BAK_KEY = 'phys-coach-sim-v1.bak';   // 上一份可用存档，主档损坏时回退
const SAVE_VERSION = 9;   // v9：时间自动推进（clock）

// 五科固定色：贯穿名单/课表/图表，用颜色代替文字
const MOD_COLORS = {
  力学: '#b5433c', 电磁学: '#3f5f8f', 热学: '#c07a3a', 光学: '#a8892f', 近代物理: '#6f5e93',
  理论力学: '#2e6b4a', 统计力学: '#3a6b7a', 电动力学: '#a3453c', 量子力学: '#5f4f8c'
};

const MODULES = ['力学', '电磁学', '热学', '光学', '近代物理'];
const TIERS = ['D', 'C', 'B', 'A', 'S'];
const TIER_XP = [0, 240, 600, 1250, 2050];
const MAX_XP = TIER_XP[TIER_XP.length - 1] + 600;   // v9.41 S 之后仍可成长：S 2050→S+ 2650（+600 XP，知识得分率0.90→0.96）
const POST_S_CEIL_FACTOR = 0.25;   // S 上限学生越过2050后，普通训练保留25%成长（仍慢于未满S）

/* ============================== v13 校历（固定 32 回合/学年） ============================== */
// 旧存档：已过去的旧学年仍按 24 回合/年（每月 2 回合）解释；从下一学年起使用新校历。
const CALENDAR = {
  legacySeasonWeeks: 24,
  legacyTurns: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  seasonWeeks: 32,
  months: [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6],
  // 7/8/9/2 月 4 回合；其余月份 2 回合（10 月也固定 2 回合；决赛选手靠个人冲刺回合多 2 回合）
  turns: [4, 4, 4, 2, 2, 2, 2, 4, 2, 2, 2, 2],
  anchors: {
    recruit: { month: 7, turn: 1 },
    city: { month: 9, turn: 1 },
    prov: { month: 9, turn: 3 },
    nation: { month: 11, turn: 1 },
    academicMonths: [8, 11, 2, 5],     // 这些月的第1回合课内考试
    invitationMonths: [8, 1, 4]        // 这些月的最后1回合邀请赛
  }
};
const ACADEMIC_MONTHS = CALENDAR.months.slice();

function calLegacyThrough(s) {
  return Math.max(0, Math.floor(Number(s && s.calendar && s.calendar.legacyThroughWeek) || 0));
}
function calLegacySeasonCount(s) { return Math.floor(calLegacyThrough(s) / CALENDAR.legacySeasonWeeks); }
function calSeasonOf(s, week) {
  const w = Math.max(1, Math.floor(Number(week) || 1));
  const lt = calLegacyThrough(s);
  if (lt > 0 && w <= lt) return Math.floor((w - 1) / CALENDAR.legacySeasonWeeks) + 1;
  const nw = w - lt;
  return calLegacySeasonCount(s) + Math.floor((nw - 1) / CALENDAR.seasonWeeks) + 1;
}
function calSeasonLength(s, season) {
  return season <= calLegacySeasonCount(s) ? CALENDAR.legacySeasonWeeks : CALENDAR.seasonWeeks;
}
function calSeasonStartWeek(s, season) {
  const lc = calLegacySeasonCount(s);
  if (season <= lc) return (season - 1) * CALENDAR.legacySeasonWeeks + 1;
  return calLegacyThrough(s) + (season - lc - 1) * CALENDAR.seasonWeeks + 1;
}
function calSeasonEndWeek(s, season) { return calSeasonStartWeek(s, season) + calSeasonLength(s, season) - 1; }
function calWeekInSeason(s, week) { return week - calSeasonStartWeek(s, calSeasonOf(s, week)) + 1; }
function calMonthTurnsFor(s, season) { return season <= calLegacySeasonCount(s) ? CALENDAR.legacyTurns : CALENDAR.turns; }
function calMonthInfo(s, week) {
  const w = Math.max(1, Math.floor(Number(week) || 1));
  const season = calSeasonOf(s, w);
  const wis = w - calSeasonStartWeek(s, season) + 1;
  const turns = calMonthTurnsFor(s, season);
  let offset = wis - 1;
  let idx = 0;
  for (; idx < 12; idx++) { if (offset < turns[idx]) break; offset -= turns[idx]; }
  if (idx >= 12) idx = 11;
  const turnInMonth = Math.max(1, Math.min(turns[idx], offset + 1));
  const month = CALENDAR.months[idx];
  const monthStartWeek = w - (turnInMonth - 1);
  return {
    season, month, monthIndex: idx, turnInMonth, turnsInMonth: turns[idx],
    weekInMonth: turnInMonth, weekInSeason: wis, seasonLength: calSeasonLength(s, season),
    monthStartWeek, isFirstTurn: turnInMonth === 1, isLastTurn: turnInMonth === turns[idx],
    legacy: season <= calLegacySeasonCount(s)
  };
}
function calWeekInfo(s, week) {
  const mi = calMonthInfo(s, week);
  return {
    year: mi.season, month: mi.month,
    weekInMonth: mi.turnInMonth, turnInMonth: mi.turnInMonth, turnsInMonth: mi.turnsInMonth,
    halfName: `第${mi.turnInMonth}/${mi.turnsInMonth}回合`,
    turnName: `第${mi.turnInMonth}/${mi.turnsInMonth}回合`,
    label: `第 ${mi.season} 年 ${mi.month} 月`, short: `${mi.season}年${mi.month}月`,
    weekInSeason: mi.weekInSeason, seasonLength: mi.seasonLength, monthIndex: mi.monthIndex,
    isFirstTurn: mi.isFirstTurn, isLastTurn: mi.isLastTurn
  };
}
function calMonthOrdinal(s, week) {
  const mi = calMonthInfo(s, week);
  return (mi.season - 1) * 12 + mi.monthIndex;
}
function calAnchorWeek(s, season, month, turn) {
  const start = calSeasonStartWeek(s, season);
  const turns = calMonthTurnsFor(s, season);
  const idx = CALENDAR.months.indexOf(month);
  if (idx < 0) return start;
  let off = 0;
  for (let i = 0; i < idx; i++) off += turns[i];
  return start + off + Math.max(0, Math.min(turns[idx] - 1, (Number(turn) || 1) - 1));
}
function calSeasonStart(s, week) { const sn = calSeasonOf(s, week); return calSeasonStartWeek(s, sn) === week; }
function calFirstTurnOfMonth(s, week) { return calMonthInfo(s, week).isFirstTurn; }
function calLastTurnOfMonth(s, week) { return calMonthInfo(s, week).isLastTurn; }
function calNextMonthFirstTurn(s, week) {
  const mi = calMonthInfo(s, week);
  return mi.monthStartWeek + mi.turnsInMonth;
}

const GROUP_CAP_BASE = 8;      // 每组初始最多容纳的学生数
const GROUP_CAP_STEP = 2;      // 每次扩建提升 2 个名额
const GROUP_CAP_MAX = 12;      // 上限
const CLASSROOM_COST_PER_HEAD = 100;   // 扩建费用 = 100 × 学生数 × 1.6^已扩建次数
const MAX_STAMINA = 3;              // 每个分组每周的基础体力
const ELITE_GROUP_CAP = 3;          // 少于这个人数算“尖子组”，每少 1 人 +1 体力
const MAX_GROUPS = 6;
const MAX_STAMINA_TOTAL = MAX_STAMINA + (ELITE_GROUP_CAP - 1) + 2;   // 单组体力上限：基础 3 + 尖子组最多 2（1 人组）+ 拔尖班 2 = 7
const MAX_PLAN_ACTIONS = 24;
const ACADEMIC = {
  base: 600, span: 150, noise: 0.05,      // 750 分制（600 + 150q）
  weights: { apt: 0.55, dili: 0.25, disp: 0.12, stress: 0.08 },
  months: [8, 11, 2, 5],                  // 每学年 4 次
  finalistSkipMonth: 11,
  targets: { '高一': 660, '高二': 670, '高三': 680 },
  fundPerStudent: 25,                     // 年级达标时每名学生拨款
  minorGap: 20, majorGap: 40,
  minorStress: 3, majorStress: 6,
  minorDisp: 0.02, majorDisp: 0.04,
  excellentGap: 30, excellentStress: -3, excellentDisp: -0.01
};
// 成就（跨存档）
const ACH_TIER_POINTS = { bronze: 1, silver: 3, gold: 8 };
const ACH_TITLES = [
  { min: 0, name: '新手上路' },
  { min: 30, name: '小有成就' },
  { min: 80, name: '金牌教练' },
  { min: 120, name: '桃李满门' }
];
const ACHIEVEMENTS = [
  // 赛场
  { id: 'first_prov', name: '初露锋芒', desc: '拿到第一个省一', cat: '赛场', tier: 'bronze',
    check: s => (s.stats && s.stats.provFirst || 0) >= 1 },
  { id: 'first_team', name: '省队集结', desc: '首次有学生进入省队', cat: '赛场', tier: 'gold',
    check: s => (s.stats && s.stats.team || 0) >= 1 },
  { id: 'first_gold', name: '金榜题名', desc: '首枚全国金牌', cat: '赛场', tier: 'gold',
    check: s => (s.stats && s.stats.natGold || 0) >= 1 },
  { id: 'first_camp', name: '国家队', desc: '首名学生进入集训队', cat: '赛场', tier: 'gold',
    check: s => (s.stats && s.stats.camp || 0) >= 1 },
  { id: 'slam', name: '大满贯', desc: '同一学年集齐省一/省队/金牌/集训队', cat: '赛场', tier: 'gold',
    check: s => {
      const sn = calSeasonOf(s, s.week);
      const hs = (s.contestHistory || []).filter(h => calSeasonOf(s, h.week) === sn);
      const hasAward = k => hs.some(h => ((h.awards && h.awards[k]) || []).length > 0);
      return hasAward('一等') && hasAward('金牌') && hs.some(h => (h.qualifiedIds || []).length > 0) && hs.some(h => (h.teamIds || []).length > 0);
    } },
  { id: 'gold10', name: '金牌收割机', desc: '累计 10 枚全国金牌', cat: '赛场', tier: 'silver',
    check: s => (s.stats && s.stats.natGold || 0) >= 10 },
  // 教学与出口
  { id: 'first_s', name: '第一个 S', desc: '教练判断已有任意一科到 S', cat: '教学', tier: 'bronze',
    check: s => typeof measureDisplay === 'function' && (s.students || []).some(x => MODULES.some(m => measureDisplay(x, m).tier === 'S')) },
  { id: 'all_s', name: '全员 S', desc: '教练判断全队五科全 S', cat: '教学', tier: 'gold',
    check: s => typeof measureDisplay === 'function' && (s.students || []).length > 0 && s.students.every(x => MODULES.every(m => measureDisplay(x, m).tier === 'S')) },
  { id: 'top2_first', name: '清北零的突破', desc: '培养出首位 top2 校友', cat: '教学', tier: 'gold',
    check: s => (s.alumni || []).some(a => a.university === 'top2') },
  { id: 'alumni20', name: '桃李满天下', desc: '校友累计 20 人', cat: '教学', tier: 'silver',
    check: s => (s.alumni || []).length >= 20 },
  // 经营
  { id: 'money10w', name: '万元户', desc: '经费达到 ¥10 万', cat: '经营', tier: 'bronze',
    check: s => (s.money || 0) >= 100000 },
  { id: 'money100w', name: '百万富翁', desc: '经费达到 ¥100 万', cat: '经营', tier: 'silver',
    check: s => (s.money || 0) >= 1000000 },
  { id: 'source_national', name: '全国生源', desc: '首次招到全国级学生', cat: '经营', tier: 'gold',
    check: s => (s.students || []).some(x => x.sourceName === '全国') },
  { id: 'facility_all3', name: '基建狂魔', desc: '题库/教室/宿舍全部 Lv3', cat: '经营', tier: 'silver',
    check: s => ['bank', 'room', 'dorm'].every(k => (s.facilities && s.facilities[k] || 0) >= 3) },
  { id: 'groups6', name: '六组满编', desc: '开满 6 个分组', cat: '经营', tier: 'silver',
    check: s => (s.groups || []).length >= 6 },
  { id: 'coach3', name: '名师团队', desc: '拥有 3 名 Lv3 外校教练', cat: '经营', tier: 'gold',
    check: s => (s.coachList || []).filter(c => c.level === 3).length >= 3 },
  // 评估与名声
  { id: 'rating_qu', name: '区重点', desc: '评级达到区重点', cat: '评估', tier: 'bronze',
    check: s => (s.schoolRating || 0) >= 2 },
  { id: 'rating_shi', name: '市重点', desc: '评级达到市重点', cat: '评估', tier: 'silver',
    check: s => (s.schoolRating || 0) >= 3 },
  { id: 'rating_sheng', name: '省示范', desc: '评级达到省示范', cat: '评估', tier: 'gold',
    check: s => (s.schoolRating || 0) >= 4 },
  { id: 'three_excellent', name: '三连省一', desc: '连续 3 个学年都拿到省一', cat: '评估', tier: 'gold',
    check: s => {
      const ys = (s.yearly || []).slice(-3);
      return ys.length === 3 && ys.every(y => y.awards && (y.awards['省一'] || 0) >= 1);
    } },
  { id: 'fame200', name: '传奇教练', desc: '名声达到 200', cat: '评估', tier: 'gold',
    check: s => (s.fame || 0) >= 200 },
  { id: 'comeback', name: '起死回生', desc: '经费曾跌破 ¥1,000，后来重新攒到 ¥20,000', cat: '评估', tier: 'silver',
    check: s => !!s.wasBroke && (s.money || 0) >= 20000 }
];

// 日志趣味小事件（纯文本，不改状态）
const FLAVOR_EVENTS = [
  { id: 'chicken', text: () => '食堂今天加鸡腿，训练馆里的气氛轻快了不少。' },
  { id: 'power', text: () => '教学楼跳闸，晚自习提前散了，走廊里一片欢呼。' },
  { id: 'cat', text: () => '校门口的橘猫生了三只小猫，课间围了一圈人。' },
  { id: 'chalk', text: () => '有人在黑板上画了教练的漫画，旁边写着“魔鬼训练”。' },
  { id: 'orange', cond: s => (s.students || []).length > 0,
    text: () => { const n = (state.students[state.week % state.students.length] || {}).name || '一名学生'; return `${n} 的家长送来一筐橘子，说是自家树上摘的。`; } },
  { id: 'rocket', cond: s => (s.students || []).length > 2,
    text: () => '几个学生在实验室偷偷做水火箭，被教导主任抓个正着。' },
  { id: 'plant', text: () => '办公室那盆绿萝开花了，老师们都说是个好兆头。' },
  { id: 'guard', cond: s => calSeasonStart(s, s.week),
    text: () => '门卫大爷说，今年来咨询的家长比往年多。' },
  { id: 'rain', text: () => '操场积了水，体育课改成在走廊里做拉伸。' },
  { id: 'diary', cond: s => (s.students || []).some(x => (x.bond || 50) >= 70),
    text: () => { const cand = state.students.filter(x => (x.bond || 50) >= 70); const x = cand[state.week % cand.length] || {}; return `${x.name || '一名学生'} 在周记里写：“想成为教练这样的人。”`; } },
  { id: 'store', text: () => '校门口小卖部的辣条涨价五毛，学生们怨声载道。' },
  { id: 'visit', text: () => '隔壁学校来交流，在训练馆门口看了很久才走。' },
  { id: 'lowTrust', cond: s => (s.schoolRating || 0) <= 1,
    text: () => '教育局的车在校门口停了一会儿，又开走了。' },
  { id: 'exam', cond: s => !!s.lastExam,
    text: () => '有学生在成绩单背面写满了演算，舍不得扔。' }
];


// ===== 学校事件（友好 / 对手，全部体面）=====
const SCHOOL_EVENT_CHANCE = 0.45;
const SCHOOL_EVENT_MIN_GAP = 10;
// 学校事件：不再区分“友好/对手”，所有事件按与该校的关系强度修正收益
const SCHOOL_EVENTS = [
  { id: 'joint_research', kind: 'coop', title: '联合教研会', weight: 10,
    text: '{school} 邀请你们参加联合教研。会上大家会分享各自的训练方法。',
    choices: [
      { id: 'go', label: '派教练参加（全队耗体力）', desc: '实力 +0.4、教练经验 +5、关系 +8；对方也会学到东西', cost: { stamina: 1 }, effects: { strength: 0.4, coachXp: 5, friend: 8, otherStrength: 0.4 } },
      { id: 'skip', label: '婉拒', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'joint_paper', kind: 'coop', title: '联合命题', weight: 8,
    text: '{school} 提议两校合出一套模拟卷，说“凑一凑更像真题”。',
    choices: [
      { id: 'pay', label: '出资 ¥2,500 合出', desc: '实力 +0.5、关系 +6；对方也拿到了卷子', cost: { money: 2500 }, effects: { strength: 0.5, friend: 6, otherStrength: 0.4 } },
      { id: 'no', label: '婉拒', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'friendly_match', kind: 'match', title: '友谊赛', weight: 9,
    text: '{school} 想约一场友谊赛，说输赢都请吃饭。',
    choices: [
      { id: 'play', label: '应约（全队耗体力）', desc: '全队压力 -4、关系点 +3、关系 +6', cost: { stamina: 1 }, effects: { stressTeam: -4, reputation: 3, friend: 6 } },
      { id: 'skip', label: '不参加', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'demo_class', kind: 'coop', title: '示范课', weight: 7,
    text: '{school} 请你去讲一堂公开课，说“给年轻老师看看”。',
    choices: [
      { id: 'go', label: '去讲（全队耗体力）', desc: '名声 +5、关系 +5；接待来往，全队压力 +3', cost: { stamina: 1 }, effects: { fame: 5, friend: 5, stressTeam: 3 } },
      { id: 'skip', label: '推掉', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'student_visit', kind: 'coop', title: '来访交流', weight: 7,
    text: '{school} 的师生来校参观，想听听你们的训练安排。',
    choices: [
      { id: 'host', label: '接待 ¥800', desc: '关系点 +2、关系 +4；接待安排，全队压力 +2', cost: { money: 800 }, effects: { reputation: 2, friend: 4, stressTeam: 2 } },
      { id: 'skip', label: '婉拒', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'joint_camp', kind: 'coop', title: '联合集训', weight: 8,
    text: '{school} 提议两校一起集训一周，说“互相逼一逼”。',
    choices: [
      { id: 'join', label: '合训（全队耗体力）', desc: '实力 +0.5、关系 +4；强度大，全队压力 +4', cost: { stamina: 1 }, effects: { strength: 0.5, friend: 4, stressTeam: 4, otherStrength: 0.4 } },
      { id: 'skip', label: '婉拒', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'friendly_contest', kind: 'match', title: '校际交流赛', weight: 9,
    text: '{school} 约你们打一场校际交流赛，说“互相学习”。',
    choices: [
      { id: 'play', label: '应战（全队耗体力）', desc: '按双方实力判胜负；赢：关系点 +8、名声 +4；输：压力 -2', cost: { stamina: 1 }, effects: { match: true, friend: 3 } },
      { id: 'skip', label: '避战', desc: '无代价，关系 -2', effects: { friend: -2 } }
    ] },
  { id: 'quota', kind: 'zero', title: '交流营名额', weight: 7,
    text: '省里给本区 1 个交流营推荐名额，{school} 也想要。',
    choices: [
      { id: 'fight', label: '争取', desc: '按双方实力判定：赢则名声 +6、关系点 +3；输则名声 -2、关系 -4', duel: { win: { fame: 6, reputation: 3 }, lose: { fame: -2, friend: -4 } } },
      { id: 'yield', label: '谦让', desc: '无代价；关系 +6，对方拿到名额（实力 +0.5）', effects: { friend: 6, otherStrength: 0.5 } }
    ] },
  { id: 'host_bid', kind: 'zero', title: '教研承办权', weight: 6,
    text: '区里要选一所学校承办下学期的教研活动，{school} 也在申办。',
    choices: [
      { id: 'bid', label: '申办（¥2,000）', desc: '实力高于对方则拿下：名声 +8、关系点 +5；否则白花并尴尬（关系 -3）', cost: { money: 2000 }, duel: { win: { fame: 8, reputation: 5 }, lose: { friend: -3 } } },
      { id: 'skip', label: '不申办', desc: '无代价；关系 +3', effects: { friend: 3 } }
    ] }
];

// 学生路线
const ROUTES = [
  { id: 'comp', name: '竞赛', short: '竞', value: 1 },
  { id: 'bal',  name: '均衡', short: '均', value: 0.5 },
  { id: 'gao',  name: '高考', short: '高', value: 0 }
];

// 教育局评估 / 学校评级
const EDU = {
  startTrust: 50,
  // 申报升级条件：按【目标评级 id】取（不是学年），见 update 说明
  // provFirst = 当前评级期间累计省一（升级成功后清零，重新累计下一级）；condition = 办学条件；财务固定为本学年 0 赤字
  // 低评级（普通/区重点）仅用于旧档/异常档迁移路径；正常开局 区重点 → 市重点 → 省示范
  upgradeTargets: [
    null,
    { provFirst: 0, condition: 2 },   // → 普通
    { provFirst: 0, condition: 5 },   // → 区重点
    { provFirst: 3, condition: 11 },  // → 市重点
    { provFirst: 6, condition: 14 }   // → 省示范（E6.5：15→14，三设施满级+3教练+拔尖班即可）
  ],
  trust: { excellent: 15, pass: 5, warn: -10, fail: -25 },
  upgradeStrength: [0, 20, 40, 60, 80],   // 申请升级所需的学校实力（按目标评级 id）
  reward: { excellent: 8000, pass: 6000, repExcellent: 8, repPass: 3 },
  grants: [0, 0, 3000, 6000, 10000],
  ratings: [
    { id: 0, name: '待整改', min: 0 },
    { id: 1, name: '普通', min: 20 },
    { id: 2, name: '区重点', min: 40 },
    { id: 3, name: '市重点', min: 60 },
    { id: 4, name: '省示范', min: 80 }
  ],
  // 生源档位 -> 所需最低评级 id（县/市/省/全国）
  sourceRating: [0, 2, 3, 4]
};

const GLOBAL_LEARN_MUL = 2.9;   // v8：训练/复习分流后提高知识收益，维持原赛场平衡    // 整体成长加速（升级费用 ×0.7 已摊入各具体常量）

const ASSIST_COSTS = [0, 840, 1400, 8400, 28000, 70000];   // 前 3 组刚需，第 4 组起是奢侈
const ASSIST_SALARIES = [0, 120, 180, 900, 2000, 4000];   // 助理教练周薪（第 4 组起很贵）
const WEEKLY_COST_PER_STUDENT = 100;   // 每周每个学生的固定成本

// 财政补贴（取代学费）：前 48 周高一点，之后进入稳态
const SUBSIDY = {
  // 生均财政补贴 = min(cap, (base + 学校实力 × perStrength) × 学生数)
  early: { base: 40, perStrength: 1.2, cap: 700, weeks: 72 },
  late:  { base: 70, perStrength: 2.6, cap: 1300 }
};

const STRESS_MAX = 100;   // 超过这个值，周末病倒
const STRESS_HIGH = 70;   // 高于这个值，学习收益打八折
const STRESS_CAP = 130;   // 展示上限，防止数值飞掉
const SICK_RESET = 45;    // 病假开始时压力回落值
const TALENTS = {
  night_owl:    { name: '习惯性熬夜', short: '熬夜', cat: 'A', good: false, desc: '压力增幅 +25%，XP 获得 +5%' },
  genius:       { name: '归纳领域大神', short: '大神', cat: 'A', good: true,  desc: 'XP 获得 +15%' },
  daiyu:        { name: '林黛玉', short: '林黛玉', cat: 'A', good: false, desc: '压力增幅 +10%' },
  adrenaline:   { name: '肾上腺素使用者', short: '肾上腺素', cat: 'B', good: true,  desc: '模拟考周成绩 ×1.05~1.15' },
  mental_math:  { name: '心算惯犯', short: '心算', cat: 'B', good: false, desc: '每道题有 6% 概率直接判零' },
  stage_fright: { name: '怯场者', short: '怯场', cat: 'B', good: false, desc: '考试成绩 ×0.9~0.95' },
  depression:   { name: '抑郁倾向', short: '抑郁', cat: 'C', good: false, desc: '压力 >=60 时 XP ×0.85~0.95' },
  optimist:     { name: '乐天派', short: '乐天', cat: 'C', good: true,  desc: '压力 <=60 时 XP ×1.05~1.15' },
  tough:        { name: '抗压狂魔', short: '抗压', cat: 'C', good: true,  desc: '压力 >=60 时压力增幅 ×0.85~0.95' }
};
const TALENT_IDS = Object.keys(TALENTS);
// 重点培养计划：花钱临时拔高一名学生的潜力上限
const TRAIN_PROGRAM = { cost: 200000, turns: 4, maxPerTurn: 2 };

// 外培资质：用关系点在行政楼一次性解锁
const CAMP_UNLOCK_REP = 35;

// 竞赛机构：外培倍率（按标称难度）、教练成长/培训费、赠送教练、年费
const CONTRACT_GRACE_WEEKS = 6;     // 续费宽限 6 回合（约 3 个月）
const CONTRACT_SWITCH_CD = 4;       // 换约冷却
const CONTRACTORS = [
  { id: 'tianli', handover: 3, name: '天立集团', level: 2, annualFee: 9000, fameReq: 25,
    campMul: { D: 1.35, C: 1.25, B: 1.10, A: 1.00, S: 1.00 },
    dailyMul: { D: 1.20, C: 1.16, B: 1.08, A: 1.00, S: 1.00 },
    campCostMul: 1.0, coachGrowth: 1.3, coachCostMul: 1.0, giftCoach: null,
    desc: '低难度倾斜：D/C 级外培与日常训练都强，冲 A/S 没有额外加成。' },
  { id: 'aipeiyou', handover: 5, name: '爱培优', level: 2, annualFee: 10000, fameReq: 30,
    campMul: { D: 1.14, C: 1.14, B: 1.14, A: 1.14, S: 1.14 },
    dailyMul: { D: 1.09, C: 1.09, B: 1.09, A: 1.09, S: 1.09 },
    campCostMul: 1.0, coachGrowth: 1.3, coachCostMul: 1.0, giftCoach: null,
    desc: '均衡型：所有难度都给一点加成，适合队伍等级混杂时。' },
  { id: 'zhima', handover: 8, name: '芝麻物理', level: 2, annualFee: 11000, fameReq: 35,
    campMul: { D: 1.00, C: 1.00, B: 1.10, A: 1.28, S: 1.32 },
    dailyMul: { D: 1.00, C: 1.00, B: 1.08, A: 1.16, S: 1.20 },
    campCostMul: 1.0, coachGrowth: 1.3, coachCostMul: 1.0, giftCoach: null,
    desc: '高难度倾斜：A/S 级外培与日常训练强，D/C 没有额外加成。' },
  { id: 'bozhihui', handover: 10, name: '博智汇', level: 3, annualFee: 35000, fameReq: 100,
    campMul: { D: 1.40, C: 1.40, B: 1.40, A: 1.40, S: 1.40 },
    dailyMul: { D: 1.15, C: 1.15, B: 1.15, A: 1.15, S: 1.15 },
    campCostMul: 0.93, coachGrowth: 1.7, coachCostMul: 0.85,
    giftCoach: { level: 3, name: '博智汇驻校教练' },
    desc: '全能型：全难度加成，教练成长快，签约送 Lv3 教练。' },
  { id: 'sibokairui', handover: 14, name: '思博凯瑞', level: 3, annualFee: 60000, fameReq: 140,
    campMul: { D: 1.50, C: 1.50, B: 1.50, A: 1.50, S: 1.50 },
    dailyMul: { D: 1.20, C: 1.20, B: 1.20, A: 1.20, S: 1.20 },
    campCostMul: 0.88, coachGrowth: 2.0, coachCostMul: 0.75,
    giftCoach: { level: 3, name: '思博凯瑞驻校教练' },
    desc: '全能型·更高档：全难度最高加成，教练成长最快，年费与名声门槛最高。' }
];
const CONTRACTOR_ID_MAP = { qiming: 'tianli', gezhi: 'aipeiyou', saixiansheng: 'zhima', jinpai: 'bozhihui' };

// 方法论：关系点持续投入（不可撤回）
const METHOD = {
  learn: { perPoint: 0.001, cap: 0.20 },   // 每点 +0.1% 学习 XP，上限 +20%
  select: { perPoint: 0.05, cap: 50 }      // 每点 +0.05 分位，上限 50 分位
};

const TALENT_CAP = 4;          // 每人最多几条天赋
const BLANK_CHANCE = 0.06;     // 心算惯犯：每道题直接判零的概率
const MOCK_SWING_MIN = 16;     // 模拟考“超常/失常”的最小判定带宽

const CURVE_SPLIT_MONTHS = 8;       // 前 8 个月算“前期”（7月~2月）；旧版16回合=8个月
const CURVES = { early: 0.3, normal: 0.4, late: 0.3 };

const CEIL_SOFT = 0.01;    // 到达潜力上限后仍保留 1% 的象征性慢速增长；接近上限前按四次方平滑递减
const CEIL_WEIGHTS = [['B', 0.30], ['A', 0.45], ['S', 0.25]];

const APT_MIN = 0.5;      // 学习能力下限
const APT_MAX = 1.5;      // 学习能力上限
const PASSIVE_GAIN = 8;   // 单人行动时，其他人顺带自习的基础收益
const PASSIVE_STRESS = 3; // 顺带自习的压力
const CRIT_CHANCE = 0.1;  // 状态爆发概率
const CRIT_MULT = 1.6;

/* ---- 考试 ---- */
const THEORY_MAX = 320;     // 理论卷满分
const EXPERIMENT_MAX = 80; // 实验卷满分
const FULL_MAX = 400;      // 实验解锁后的综合卷满分
const EXAM_MAX = THEORY_MAX; // 兼容纯理论训练类考试
const TURNS_PER_MONTH = 2;   // 旧版兼容（新校历每月回合数见 CALENDAR.turns）
const MOCK_INTERVAL = 2;     // 旧版兼容（月度评审改为每月最后1回合）

const SEASON_WEEKS = 32;      // 新校历：一个学年固定 32 回合（旧存档历史学年仍按 24 回合解释）
const CONTESTS = [
  { id: 'city',   month: 9,  turn: 1, name: '市预赛',   diff: 'prelim', line: 96 },
  { id: 'prov',   month: 9,  turn: 3, name: '省复赛',   diff: 'semi' },
  { id: 'nation', month: 11, turn: 1, name: '全国决赛', diff: 'final' }
];
// 设施：外校教练 0~3 级，提升全部学习收益
// 外校教练：可以招募、培训、分配到组
const COACH_HIRE_COST = 2100;
const COACH_SALARY = [0, 120, 240, 400];                  // 每周薪水（按等级）
const COACH_TRAIN = {   // 培训费按签约机构的教练培训折扣（coachCostMul）实扣
  2: { money: 2450, rep: 5, turns: 2 },
  3: { money: 3500, rep: 15, turns: 3 }
};
const COACH_FIRE = { money: 1000, rep: 5 };

// 主教练成长
const COACH_LEVEL_XP = [0, 300, 800, 1500, 2500];
const COACH_SKILL_MAX = 5;
const COACH_SKILLS = {
  teaching: { name: '教学' },
  psych:    { name: '心理' },
  manage:   { name: '管理' }
};
const COACH_RESPEC = { money: 5000, rep: 3, cd: 12 };

// 学校支持 / 竞赛班建制：开局兴趣小组，逐级一次性升级
// 一次性关系点按“省一奖励关系点”折算（省一 = 18 × 年级倍率：高一 54 / 高二 27 / 高三 18；按约 27~30/个）：
//   早期门槛下调：竞赛班 60,000 + 150 关系点 + 80 名声；拔尖班 300,000 + 900 关系点 + 150 名声
const SCHOOL_CLASSES = [
  { level: 1, name: '兴趣小组', learnMul: 0.94, pressureMul: 1.20, retireMul: 1.05, stamina: 0,
    cost: null, desc: '零散训练，课内仍是主要任务。' },
  { level: 2, name: '竞赛班', learnMul: 1.00, pressureMul: 1.00, retireMul: 1.00, stamina: 1,
    cost: { money: 60000, reputation: 150, fame: 80 }, desc: '固定竞赛教室与训练时间，课内压力明显缓解；每周每组体力 +1。' },
  { level: 3, name: '拔尖班', learnMul: 1.05, pressureMul: 0.85, retireMul: 0.85, stamina: 2,
    cost: { money: 200000, reputation: 900, fame: 150 }, desc: '学校重点支持，学生更稳定、训练更系统；每周每组体力 +2。' }
];

// 高三冲刺 / 高考 / 自招
const SPRINT_BASE = 20;
const SPRINT_COMP = [0, 3, 6, 10, 15];       // 五科平均等级 D/C/B/A/S
const AWARD_BONUS = { 集训队: 45, 金牌: 35, 银牌: 26, 铜牌: 20, 省队: 18, 省一: 10, 省二: 4 };
const UNIVERSITY_LINES = [
  { min: 690, name: 'top2' },
  { min: 670, name: 'C9' },
  { min: 650, name: '顶尖 985' },
  { min: 620, name: '普通 985' },
  { min: -Infinity, name: '211' }
];
const TOP2_REWARD = { money: 12000, reputation: 4, fame: 8, coachXp: 35 };
const UNIVERSITY_SCORE_SCALE = 0.95;

// 学生事件
const EVENT_CHANCE = 0.12;
const EVENT_MIN_GAP = 3;
const EVENT_STUDENT_CD = 8;
const EVENT_GLOBAL_GAP = 12;    // 同一事件全校冷却周数（8A）
const EVENT_TYPE_DECAY = 0.35;  // 过去48周出现过的同类事件权重衰减
const EVENT_DECAY_WINDOW = 48;
const RUN_LENGTHS = [10, 20];   // 周目长度：10年/20年
const RUN_LENGTH_DEFAULT = 20;
// 每周维护费：教练按年级计（每级一档）、题库按等级、教室按人数 × 等级
// 声望：模拟考超过达标线就按超出幅度给 1~5 点；比赛按学生年级乘倍率
const REP_MOCK_STEP = 10;        // 每高出达标线 10 分 +1 点，不封顶
const REP_AWARD = { 省一: 18, 省二: 8, 省队: 27, 铜牌: 0, 银牌: 15, 金牌: 27, 集训队: 45 };
const REP_GRADE_MULT = { 初三: 3, 高一: 3, 高二: 1.5, 高三: 1 };

// 名声：成就分（只增不减）；不参与收益结算，但作为机构/生源/学校支持的购买门槛
const FAME_DIMINISH = 200;   // 边际递减：得分 × 200/(200+当前名声)
const FAME_AWARD = { 省二: 5, 省一: 9, 省队: 15, 铜牌: 12, 银牌: 21, 金牌: 33, 集训队: 60 };
const FAME_TITLES = [
  { min: 200, name: '传奇教练', line: '你的名字就是一块招牌' },
  { min: 120, name: '全国知名', line: '外省学校开始来挖你的人' },
  { min: 60,  name: '省内知名', line: '省里开会时，你的名字会被点到' },
  { min: 30,  name: '市级名师', line: '市里的教练开始打听你' },
  { min: 10,  name: '小有名气', line: '校门口开始有人认得你' },
  { min: 0,   name: '无名之辈', line: '还没人知道你的名字' }
];
// 行政楼声望价目：Lv1 免费，Lv2/Lv3 需要声望
// 设施/实验室的一次性关系点代价（替代“累计省一”前置门槛；临时降级恢复仍按原价 50%）
// 省一关系点 = 18 × 年级倍率（初三/高一 3、高二 1.5、高三 1）→ 高一 54 / 高二 27 / 高三 18；按主力获奖年级高二（约 27~30/个）折算：
//   早期门槛下调：升 Lv.1：15 关系点、升 Lv.2：60 关系点；升 Lv.3 仍 200 关系点（后期投入）
const REP_FACILITY = {
  bank:  [0, 15, 60, 200],
  room:  [0, 15, 60, 200],
  dorm:  [0, 15, 60, 200],
  classroom: 2
};
// 奖金发放：一次性 30% + 周期性 70%（按月发放：游戏内 1 个月 = 2 回合，共 12 期）
const BONUS_PAYOUT = { immediateRatio: 0.4, months: 12 };
const TEMP_RESTORE_RATIO = 0.5;  // 临时降级后恢复等级：按该级原价 50% 付恢复费（经费/关系点各 50%，关系点向上取整）
const REP_TO_MONEY = 250;    // 1 点关系点可抵 ¥250
const MONEY_TO_REP = 300;    // 反向：¥300 抵 1 点关系点
const OFFSET_MAX_RATIO = 0.5;   // 任何一次升级，另一种货币最多抵 50%

const REP_LV3_UPKEEP = 1;        // 每个 Lv3 设施，每 REP_UPKEEP_EVERY 回合消耗的声望
const REP_UPKEEP_EVERY = 4;

const MAINTENANCE = {
  coach: [0, 120, 240, 400],
  bank:  [0, 100, 200, 340],
  room:  [0, 4, 8, 14]
};

const FACILITIES = {
  coach: {
    name: '外校教练',
    empty: '未聘请',
    desc: '聘请外校名师定期指导，提升全部学习收益。',
    // 仅作「等级 → 加成」查表；招募/培训费用见 COACH_HIRE_COST / COACH_TRAIN（机构签约可打折）
    levels: [
      { bonus: 0,    soft: 0    },
      { bonus: 0.10, soft: 0    },
      { bonus: 0.18, soft: 0    },
      { bonus: 0.25, soft: 0    }
    ],
    effect: v => `${v.bonus ? '+' : ''}${Math.round(v.bonus * 100)}% 学习收益 · 触顶后 ${Math.round((CEIL_SOFT + (v.soft || 0)) * 100)}%`,
    step: v => v.bonus ? `+${Math.round(v.bonus * 100)}%` : '—'
  },
  bank: {
    name: '习题库',
    desc: '成套题单与讲义，只提升「习题课」的熟练收益。',
    levels: [
      { cost: 0,    bonus: 0    },
      { cost: 1800, bonus: 0.10 },
      { cost: 2600, bonus: 0.18 },
      { cost: 3800, bonus: 0.25 }
    ],
    effect: v => v.bonus ? `习题课收益 +${Math.round(v.bonus * 100)}%` : '无额外收益',
    step: v => v.bonus ? `+${Math.round(v.bonus * 100)}%` : '—'
  },
  room: {
    name: '教室设施',
    desc: '桌椅与通风更好，降低学习带来的压力。',
    levels: [
      { cost: 0,    bonus: 0    },
      { cost: 1500, bonus: 0.08 },
      { cost: 2200, bonus: 0.15 },
      { cost: 3200, bonus: 0.22 }
    ],
    effect: v => v.bonus ? `学习压力 −${Math.round(v.bonus * 100)}%` : '无压力减免',
    step: v => v.bonus ? `−${Math.round(v.bonus * 100)}%` : '—'
  },
  dorm: {
    name: '宿舍',
    desc: '更好的住宿与作息，每周结算时自动恢复压力。',
    levels: [
      { cost: 0,    recover: 0  },
      { cost: 1600, recover: 5  },
      { cost: 2400, recover: 8  },
      { cost: 3400, recover: 12 }
    ],
    effect: v => v.recover ? `每周 −${v.recover} 压力` : '无自动恢复',
    step: v => v.recover ? `−${v.recover}/周` : '—'
  }
};

// 赛场更硬之后，单项奖金较旧版上调约 30%（E5 经济补偿：少而精，总额仍远低于旧版）
const CONTEST_REWARD = { 一等: 4700, 二等: 2600, 金牌: 13000, 银牌: 6200, 铜牌: 2900, 集训队: 26000 };

const CONTEST_FIELDS = {
  // 2024 第41届多省近似线标定（福建/广东/浙江/江苏/山东/山西/河南/河北；详见 design/docs/exam-reference-lines-2024.md）
  // 实验解锁前用 .theory（理论 320 分制）；解锁后用顶层（理论 320 + 实验 80 = 400）。
  // 省赛：省一 10%、省二 25%、省队 1.5%；国赛：金 30%、银至 73.3%、集训队 10%。
  prov:   { n: 1000, mean: 100, sd: 45, elite: { n: 200, mean: 154, sd: 30 },
            cuts: [['一等', 0.10], ['二等', 0.25]], advance: 0.015,
            theory: { n: 1000, mean: 40, sd: 40, elite: { n: 200, mean: 118, sd: 46 } } },
  // 全国决赛：单一连续分布（不再用“低分+精英”双峰）；2024 三线近似拟合：金约191/银约117/集训队约239
  nation: { n: 500, mean: 157, sd: 64,
            medal: [['金牌', 0.30], ['银牌', 0.733], ['铜牌', 1.0]], advance: 0.10,
            theory: { n: 500, mean: 126, sd: 51 } }
};

// 2024 第41届参考线（近似，口径见 design/docs/exam-reference-lines-2024.md）
const EXAM_CALIBRATION = {
  year: 2024, edition: 41,
  provinces: ['福建', '广东', '浙江', '江苏', '山东', '山西', '河南', '河北'],
  lines: {
    theory: { provFirst: 120, provSecond: 82.5, provTeam: 180, cityPass: 96 },
    full:   { provFirst: 170, provSecond: 143, provTeam: 205,
              nationGold: 183.5, nationSilver: 119, nationCamp: 242 },
    raw2024: {
      zhejiang: { teamWithExp: 280, firstWithExp: 230, teamTheory: 226, firstTheory: 190, expQualify: 179 },
      guangdong: { team: 190, first: 170 },
      jiangsu: { teamWithExp: 220 },
      hebei: { team: 188 },
      henan: { teamTheory: 133, firstTheory: 70, expQualify: 67 },
      shandong: { firstTheory: 100 },
      fujian: null, shanxi: null
    }
  }
};

// 4 个均匀随机数取平均，sd 是 1/√48；乘 4√3 才能得到 sd = 标称值
const FIELD_BELL_SCALE = 4 * Math.sqrt(3);

// v11.19：手动考试知识收益上调 50%（60/80/100 → 90/120/150），配合 55% 得分率峰值、
// 题目熟练/风格与观测收益，让“考试”成为训练之外的可选战术，而不是纯亏体力。
const DIFFS = {
  prelim: { id: 'prelim', name: '预赛', tiers: ['D', 'C'],       base: 90,  stress: 14, desc: 'D–C 难度' },
  semi:   { id: 'semi',   name: '复赛', tiers: ['C', 'B', 'A'],  base: 120, stress: 18, desc: 'C–A 难度' },
  final:  { id: 'final',  name: '决赛', tiers: ['B', 'A', 'S'],  base: 150, stress: 22, desc: 'B–S 难度' }
};

const DIFF_ORDER = ['prelim', 'semi', 'final'];

const DIFF_PENALTY = { D: 0, C: 0.11, B: 0.22, A: 0.33, S: 0.44 };   // 2024 参考分标定：由 EXAM_DIFFICULTY_ADD 统一附加
const EXAM_DIFFICULTY_ADD = 0.16;
const NATION_FINAL_SCALE = 0.94;   // 已试验0.96：国集不变但金牌膨胀（16.2→25均值），回退保持0.94

const FIT_PEAK = 0.55;

const FIT_WIDTH = 0.32;

const FIT_FLOOR = 0.08;

const EXAM_STRESS_PER_SCORE = 0.06;

const EXAM_LOW_RATIO = 0.2;        // 得分率低于 20% 视为“考崩”，额外加压

const EXAM_LOW_EXTRA_STRESS = 6;

const CAMP_GAP_MULT = {
  '-4': 0.12, '-3': 0.18, '-2': 0.35, '-1': 0.55,
  '0': 1, '1': 1.4, '2': 0.55, '3': 0.3, '4': 0.2
};

const CAMP_ALL_MODULE = '全模块';

const CAMP_PER_STUDENT = 220;      // 外培每人（单模块/全模块统一价）

const CAMP_ALL_SHARE = 0.2;        // 外培全模块时，每个模块拿多少比例（×5 = 总收益与单模块相同）

const SELF_ALL_SHARE = 0.25;       // 自习全模块时，每个模块拿多少比例

const PASSIVE_ALL_SHARE = 0.4;     // 顺带自习按全模块时的单科比例

const MOCK_LINES = [85, 100, 120, 140];   // 按生源档位的模拟考达标线（县→全国）

const MOCK_BONUS = 100;      // 达标奖励

const MOCK_BONUS_EXCELLENT = 250;  // 优秀奖励

// 全省模拟考排名：把本年级平均分放进 N 所虚拟学校的正态分布里取名次
// mu 按卷面难度给（卷子越难，全省平均越低），sigma 是校际差距
const MOCK_RANK = {
  students: 3000,              // 全省参赛人数（个体名次的分母）
  sigma: 45,                   // 个人成绩的省际离散度（比学校均值分散得多）
  mu: { prelim: 165, semi: 150, final: 135 }   // 卷子越难，全省个人均分越低
};

const TIER_MEAN = { D: 0.32, C: 0.49, B: 0.64, A: 0.76, S: 0.90 };

const TIER_NOISE = 0.10;   // 单题波动（原 ±18%，现 ±10%）

const SURNAMES = [
  '王','李','张','刘','陈','杨','黄','赵','周','吴','徐','孙','马','朱','胡','郭','何','高','罗','郑',
  '梁','谢','宋','唐','许','韩','冯','邓','曹','彭','曾','肖','田','董','袁','潘','于','蒋','蔡','余',
  '杜','叶','程','苏','魏','吕','丁','任','沈','姚','卢','姜','崔','钟','谭','陆','汪','范','金','石',
  '廖','贾','夏','韦','付','方','白','邹','孟','熊','秦','邱','江','尹','薛','闫','段','雷','侯','龙',
  '史','陶','黎','贺','顾','毛','郝','龚','邵','万','钱','严','覃','武','戴','莫','孔','向','汤','常',
  '温','康','施','文','牛','樊','葛','邢','安','齐','易','乔','伍','庞','颜','倪','庄','聂','章','鲁',
  '岳','翟','殷','詹','申','欧','耿','关','兰','焦','俞','左','柳','甘','祝','包','宁','尚','符','舒',
  '阮','柯','纪','梅','童','凌','毕','单','季','裴','霍','涂','成','苗','谷','盛','曲','翁','冉','骆'
];

// 常见学生名：单字名 + 双字名，避免过于“小说化”的用字
const GIVEN = [
  '伟','芳','娜','敏','静','丽','强','磊','军','洋','勇','艳','杰','娟','涛','明','超','霞','平','刚',
  '文','辉','力','健','宁','欣','悦','航','晨','宇','佳','琪','颖','慧','倩','雪','琳','婷','浩','然',
  '子涵','欣怡','梓涵','雨欣','诗涵','梦琪','嘉怡','俊杰','宇轩','雨泽','明轩','佳怡','欣妍','一鸣','思远','天宇',
  '晨曦','可欣','雅静','晓明','志强','建华','秀英','海燕','春梅','玉兰','国强','志伟','文博','嘉豪','子豪','宇航',
  '浩然','博文','雨萱','子轩','诗雨','佳琪','梦瑶','雨晴','欣蕊','思琪','雅琪','晓燕','丽华','建国','志刚','春生',
  '秋月','冬梅','夏雨','立新','卫东','向阳','建军','建平','文军','文静','海涛','海峰','俊峰','俊豪','家豪','家俊',
  '子健','天佑','天磊','明辉','明亮','晓峰','晓东','晓丽','晓红','晓静','小燕','小敏','小刚','小丽','小军','小华'
];

// 季度邀请赛：8 月金牌联盟 / 1 月启慧 / 4 月泛珠。
// 消耗「本周全部体力」，不产生省一/省队资格；名次给钱/名声/关系点，并小幅影响退役倾向。
// money/rep/fame 三档 = [前列(省前 10%), 中段(前 25%), 参与]
const INVITE_GOLD_TOP = 25;      // 金牌联盟只允许全省模拟考排名前25
const INVITE_PASSIVE_RATIO = 0.35; // B 方案未入选同组成员顺带自习：沿用顺带自习的35%小幅知识 XP

const INVITATIONS = [
  { id: 'gold',   month: 8, name: '金牌联盟模拟赛', diff: 'final', gate: 'shot',
    money: [2000, 1200, 400], rep: [10, 6, 2], fame: [6, 3, 1], prof: 6, retireDown: 0.06, retireUp: 0.03 },
  { id: 'qihui',  month: 1, name: '启慧邀请赛',     diff: 'final', gate: null,
    money: [1600, 900, 300],  rep: [9, 5, 2],  fame: [5, 3, 1], prof: 6, retireDown: 0.06, retireUp: 0.03 },
  { id: 'panzhu', month: 4, name: '泛珠物理联赛',   diff: 'semi',  gate: null,
    money: [1200, 700, 250],  rep: [7, 4, 1],  fame: [4, 2, 1], prof: 4, retireDown: 0.05, retireUp: 0.02 }
];

// 月度成长评审：按「本月全队等级提升总数」发关系点，替代原模拟考的关系点产出
const REP_GROWTH = { perLevel: 4, cap: 8 };

const RECRUIT_EXTRA = 4;   // 招生候选池 = 名额 + 4
const RECRUIT_CONTEST = { cost: 3000, rivalStrength: 0.5, friendLoss: 5, friendGain: 6 };  // 抢生源

const MOCK_GRACE = 4;        // 入学前 4 个回合（7、8 月）不参加模拟考

const RETIRE_BASE = { cityFail: 0.60, provNoAward: 0.48, provSecond: 0.28, provFirst: 0.14, nation: 0.08 };  // 省二单独一档（0.28），不再与无奖同档

const AUTO_STAY = 0.10;   // 低于此值直接认定留队

const AUTO_RETIRE = 0.90; // 高于此值直接认定退役

const ACTS = {
  self: {
    id: 'self', kind: 'study', name: '复习', stamina: 1, money: 0, target: 'all',
    levelGain: { D: 18, C: 26, B: 28, A: 32, S: 39 },
    spread: 0.2, stress: 7, stressSpread: 3,
    desc: '全队复习同模块：低压力巩固知识，熟练 +2/科、记本周练习防遗忘'
  },
  class: {
    id: 'class', kind: 'study', name: '知识课', stamina: 1, money: 0, target: 'all',
    gain: 48, levelFactor: { D: 1, C: 0.95, B: 0.88, A: 0.8, S: 0.72 },
    spread: 0.22, stress: 16, stressSpread: 4,
    desc: '全体同模块知识课：只涨知识，学生越强收益越低'
  },
  camp: {
    id: 'camp', kind: 'study', name: '外出培训', stamina: 2, money: 0, target: 'all',
    levelGain: { D: 74, C: 90, B: 107, A: 121, S: 132 },
    campDiff: true,
    spread: 0.18, stress: 40, stressSpread: 7,
    desc: '全组集训，按人数收费；难度与水平越匹配越有效'
  },
  drill: {
    id: 'drill', kind: 'drill', name: '习题课', stamina: 1, money: 0, target: 'all',
    stress: 14, stressSpread: 4,
    desc: '选择模式与模块/风格：组合涨熟练+风格（受亲和影响），并附带少量知识 XP；单科/单风格/综合卷各有取舍'
  },
  experiment: {
    id: 'experiment', kind: 'experiment', name: '实验课', stamina: 1, money: 0, target: 'all',
    stress: 14, stressSpread: 4,
    desc: '在实验室做实验：涨实验操作的知识与熟练，知识上限受实验室等级限制'
  },
  moduleExam: {
    id: 'moduleExam', kind: 'exam', name: '模块考试', stamina: 2, target: 'all',
    moneyByDiff: { prelim: 100, semi: 140, final: 180 },
    exam: 'module',
    desc: '全队同考一张模块卷，按得分涨该模块'
  },
  fullExam: {
    id: 'fullExam', kind: 'exam', name: '综合考试', stamina: 2, target: 'all',
    moneyByDiff: { prelim: 130, semi: 180, final: 230 },
    exam: 'full',
    desc: '全队同考一张综合卷，五科按得分涨'
  },
  selfExam: {
    id: 'selfExam', kind: 'exam', name: '自命题考试', stamina: 2, target: 'all',
    moneyByDiff: { prelim: 0, semi: 0, final: 0 },
    exam: 'self',
    desc: '全队同考一张本校教练自命题卷：不花经费，2点体力；考后作者教练获得命题经验'
  },
  walk: {
    id: 'walk', kind: 'relax', name: '散步', stamina: 1, money: 0, target: 'one',
    stress: -126, stressSpread: 12,
    desc: '一对一谈话，压力大降'
  },
  expel: {
    id: 'expel', kind: 'expel', name: '劝退', stamina: 1, money: 0, target: 'one',
    desc: '让这名学生离队：全队压力 +10、学费 −20% 两周；退役周只扣压力'
  },
  heartTalk: {
    id: 'heartTalk', kind: 'heart', name: '谈心', stamina: 1, money: 0, target: 'one',
    desc: '师生关系 +8、压力 -5；同一学生 4 回合冷却'
  },
  talk: {
    id: 'talk', kind: 'persuade', name: '退役谈话', stamina: 1, money: 0, target: 'one',
    desc: '免费谈心，退役概率最多降 35%（抗性越高越弱）'
  },
  visit: {
    id: 'visit', kind: 'persuade', name: '家访承诺', stamina: 1, money: 400, target: 'one',
    desc: '上门做工作，退役概率最多降 70%（抗性越高越弱）'
  },
  sport: {
    id: 'sport', kind: 'relax', name: '体育锻炼', stamina: 1, money: 0, target: 'all',
    stress: -36, stressSpread: 6,
    desc: '全队一起锻炼，习惯类负面天赋会削弱效果'
  },
  meal: {
    id: 'meal', kind: 'relax', name: '集体吃饭', stamina: 1, money: 180, target: 'all',
    stress: -63, stressSpread: 10,
    desc: '请全队吃饭，一起放松'
  }
};

/* ============================== v12 自命题系统 ============================== */
// 每名外校教练独立命题能力；主教练/学校只做倍率加成；自命题不花钱；旧卷不因升级变强。
const SELF_EXAM = {
  weeks: 3,
  revisionWeeks: 2,
  stamina: 2,
  thresholds: [0, 90, 230, 470, 820],
  rawCaps: [50, 60, 68, 76, 84],
  promoMul: [1.0, 1.28, 1.64],       // 外校教练 Lv1/2/3：每次升级约 ×1.28（累计 ×1.64）
  coachGrowthMul: [1.0, 1.45, 1.85], // 外校教练 Lv1/2/3：命题经验成长倍率
  useFactor: [1.0, 0.75, 0.55, 0.45, 0.35],
  noviceXp: 60,
  noviceCap: 55,
  externalQuality: 60,               // 外购卷基准质量；质量倍率 ×1.00
  qualityDivisor: 220,
  qualityMulMin: 0.85,
  qualityMulMax: 1.2,
  headTeachMul: 0.015,
  headLevelMul: 0.01,
  schoolRatingMul: 0.02,
  contractorMul: 0.03,
  rawBase: 34,
  rawLevelMul: 6,
  rawProgressMul: 8,
  rawCoachLevelMul: 3,
  rawRandom: 4,
  difficultyBonus: { prelim: 0, semi: 2, final: 4 },
  xpBase: 3,
  xpQualityMul: 0.06,
  lvTitles: ['校本题库', '年级命题组', '校际联考', '省队模拟卷', '名校联考'],
  diffLevel: { prelim: 1, semi: 2, final: 3 },
  maxQuality: 96
};

const ACT_GROUPS = [
  { title: '学习安排', ids: ['self', 'class', 'drill', 'camp', 'experiment'] },
  { title: '考核安排', ids: ['moduleExam', 'fullExam', 'selfExam'] },
  { title: '安抚学生', ids: ['talk', 'visit'], onlyWhenRetire: true },
  { title: '学生管理', ids: ['expel', 'heartTalk'] },
  { title: '放松安排', ids: ['walk', 'sport', 'meal'] }
];

const HEAT_RULES = {
  prelim: { decay: 0.65, curve: h => 1 + 0.22 * h, hint: '每周明显回落' },
  semi:   { decay: 0.97, curve: h => 1 + 0.09 * h, hint: '线性上涨，回落较慢' },
  final:  { decay: 0.95, curve: h => 1 + 0.035 * Math.pow(h, 1.8), hint: '越考越贵，回落很慢' }
};


/* ============================== v8：知识/熟练/风格 ============================== */

// 风格：初始 4 个，考纲改革逐个解锁（gen 对应改革次数）
const STYLE_DEFS = [
  { id: 'est',    name: '估算量纲型', short: '估算', gen: 1 },
  { id: 'sym',    name: '对称守恒型', short: '对称', gen: 1 },
  { id: 'crit',   name: '临界极限型', short: '临界', gen: 1 },
  { id: 'math',   name: '数学攻坚型', short: '攻坚', gen: 1 },
  { id: 'calc',   name: '微元积分型', short: '微元', gen: 2 },
  { id: 'approx', name: '近似渐近型', short: '渐近', gen: 3 },
  { id: 'var',    name: '变分原理型', short: '变分', gen: 4 }
];

// 风格 × 模块亲和（1.0 中性；0.6~1.4）；未知组合用正常效率，不额外惩罚
const STYLE_AFFINITY = {
  est:    { '力学': 1.30, '电磁学': 1.05, '热学': 1.25, '光学': 1.00, '近代物理': 1.15 },
  sym:    { '力学': 1.15, '电磁学': 1.30, '热学': 0.95, '光学': 1.10, '近代物理': 1.05 },
  crit:   { '力学': 1.05, '电磁学': 1.00, '热学': 1.20, '光学': 1.30, '近代物理': 1.00 },
  math:   { '力学': 1.10, '电磁学': 1.05, '热学': 0.85, '光学': 0.90, '近代物理': 0.90 },
  calc:   { '力学': 1.25, '电磁学': 1.20, '热学': 1.10, '光学': 1.05, '近代物理': 0.95 },
  approx: { '力学': 1.00, '电磁学': 0.95, '热学': 1.25, '光学': 0.95, '近代物理': 1.10 },
  var:    { '力学': 1.20, '电磁学': 1.00, '热学': 0.90, '光学': 1.15, '近代物理': 0.85 }
};

// 各阶段风格出现权重（初始 4 风格；改革新增风格由解锁后加入并重新归一化）
const STYLE_WEIGHTS = {
  // gen3/gen4 风格降权并归一化（prelim/semi gen3 x0.6，gen4 x0.4444）
  prelim: { est: 0.2855, sym: 0.2651, crit: 0.1835, math: 0.2039, calc: 0.0408, approx: 0.0122, var: 0.0091 },
  semi:   { est: 0.2287, sym: 0.2495, crit: 0.1872, math: 0.2287, calc: 0.0624, approx: 0.0250, var: 0.0185 },
  final:  { est: 0.17, sym: 0.23, crit: 0.18, math: 0.22, calc: 0.10, approx: 0.06, var: 0.04 }
};

// 模块阶段权重；nation 才含改革新增模块（权重表；未解锁模块会被过滤后归一化）
const MODULE_WEIGHTS = {
  prelim: { '力学': 0.25, '电磁学': 0.25, '热学': 0.18, '光学': 0.17, '近代物理': 0.15 },
  semi:   { '力学': 0.25, '电磁学': 0.25, '热学': 0.18, '光学': 0.17, '近代物理': 0.15 },
  nation: { '力学': 0.20, '电磁学': 0.20, '热学': 0.14, '光学': 0.14, '近代物理': 0.14,
            '理论力学': 0.06, '统计力学': 0.06, '电动力学': 0.03, '量子力学': 0.03 }
};

const AFFINITY_EXAM_MIN = 0.95;   // 复赛/决赛只出「亲和不会太低」的组合
const AFFINITY_DISCOVER_COUNT = 3;    // 同一组合练满 3 次才彻底确认亲和
const AFFINITY_EXAM_BONUS = 0.015;    // 已确认组合在考卷上出现时，全队每题得分率 +1.5%
const EPIPHANY_BONUS = 0.05;          // 创意讨论成功后升级为「顿悟」：该组合 +5%

// 创意讨论：知识课/外培后学生冒出想法，下周可花全组体力讨论，成败两分
const IDEA = {
  chance: 0.08, cooldownWeeks: 8, perYear: 3, ttlWeeks: 8,
  // v9.38 A 方案：低体力小投资；失败不扣知识、只少量熟练/压力
  cost: 2,
  base: 0.45, styleWeight: 0.30, tierWeight: 0.10, stressWeight: 0.20,
  minChance: 0.15, maxChance: 0.85,
  winProf: 5, winStyle: 6, winRep: 3,
  loseProf: 2, loseKnowledgePct: 0, loseStress: 10, loseStressProposer: 3,
  dupProf: 8, dupStyle: 10
};
// 校本教辅（v9.39）：编研、灵感融合、日常教材、普通研习与 A→S 突破
const TEXTBOOK = {
  unlockFame: 600,
  createCost: 120000, reviseCost: 60000,
  createWeeks: 4, reviseWeeks: 3,
  noInspirationCap: 75, classicQuality: 85, lowQuality: 60,
  maxInspiration: 2,
  dailyMaxBonus: 0.18,
  ordinaryStudyWeeks: 2, breakthroughStudyWeeks: 3,
  ordinaryMinTier: 'B', ordinaryMinProf: 40,
  breakthroughMinTier: 'A', breakthroughMinProf: 65, breakthroughMinProgress: 0.5,
  authorMinTier: 'A', authorMinProf: 60,
  studyXpBase: 80, studyProf: 3, studyStyle: 2,
  authorWeeklyProf: 2, authorWeeklyStyle: 1,
  authorSpeedMul: 1.25,
  // 经典版教辅的 S 段之后：竞赛级掌握（最多2级，每级知识得分率 +0.03）
  classicMasteryMinProf: 85,
  classicMasteryMax: 2,
  classicMasteryRate: 0.03,
  masteryStudyWeeks: 3,
  feedbackMinTier: 'A', feedbackMax: 10,
  passiveInsightBase: 1.5,
  studyInsightBase: 10,
  insightRandom: 0.3,
  insightManualMinTier: 'A',
  authorBoost: { first: 120, second: 250, advanced: 400 }
};
// v10 教辅难度：编写时固定，不能修订切换；边界 B/A 可衔接相邻难度的书
const TEXTBOOK_DIFF = {
  first:    { id: 'first',    name: '一轮', minTiers: ['D','C','B'], targetTier: 'B', authors: { tier: 'A', progress: 0, prof: 60 }, experimentProgress: 70, threshold: 30, insightMul: 0.6, minQuality: 50 },
  second:   { id: 'second',   name: '二轮', minTiers: ['B','A'],     targetTier: 'A', authors: { tier: 'A', progress: 0.5, prof: 70 }, experimentProgress: 85, threshold: 40, insightMul: 0.8, minQuality: 60 },
  advanced: { id: 'advanced', name: '高难', minTiers: ['A','S'],     targetTier: 'S', authors: { tier: 'A', progress: 0.75, prof: 80 }, experimentProgress: 100, threshold: 50, insightMul: 1.0, minQuality: 70 }
};
const STYLE_SWING = 0.20;         // 考试风格乘区：±10%
const STYLE_INIT = 35;            // 新生初始风格熟练

const TIER_RATE = [0.32, 0.49, 0.64, 0.76, 0.90];   // 知识等级 D~S 的档位得分率
const K_PROGRESS_BONUS = 0.02;                       // 档内进度最多 +2%
const EXAM_K_WEIGHT = 0.65;
const EXAM_P_WEIGHT = 0.35;
const EXAM_NOISE = 0.10;
const EXAM_NOISE_PROF = 0.6;

const MEMORY_DECAY = [0.015, 0.010, 0.007, 0.004];  // 记忆 Lv0~3 每周遗忘
const MEMORY_LEVEL_AT = [1, 3, 6];                   // 累计练习次数 → Lv1/2/3
const MEMORY_DROP_EVERY = 8;                         // 每 8 周不练，记忆回退一级
const KNOWLEDGE_DECAY = { profThreshold: 20, weeksBefore: 8, rate: 0.005, floorRatio: 0.85 };
const PROF_INIT_BASE = 50;
const PROF_INIT_PER_TIER = 5;

// 习题课 4 模式（效率系数）
const DRILL_MODES = {
  combo:  { name: '组合练习', eff: 0.8,  stress: 14, affinity: true },
  single: { name: '单科练习', eff: 0.8,  stress: 12, affinity: false },
  style:  { name: '单风格练习', eff: 0.8, stress: 12, affinity: false },
  mixed:  { name: '综合卷',   eff: 0.35, stress: 10, affinity: false }
};
// v12.1 低等级补强：D/C 习题课不再只给 +2/+3 熟练；B 轻微上调，A/S 基本不变。
const BASE_PROF_GAIN = [6, 6, 6, 7, 9];      // 习题课模块熟练基础（D~S）
const DRILL_XP_GAIN = [10, 12, 13, 15, 19]; // 习题课附带的知识 XP（按模块等级 D~S，再乘模式效率）

// 手动模拟考试：每道题同时给「知识 XP / 模块熟练 / 风格熟练」
// 每道题的模块熟练增量（按该题得分率缩放；D~S）
const EXAM_PROF_PER_Q = [1, 2, 2, 3, 3];
// 每道题的风格熟练增量（有风格标签的题才有）
const EXAM_STYLE_PER_Q = [1, 1, 2, 2, 3];   // 组合练习：模块熟练收益（D~S）
const BASE_STYLE_GAIN = [4, 4, 4, 4, 5];     // v12.1：D/C/B 风格基础由 2/3/3 提到 4，A/S 不变


/* ============================== v8 切片 B：课表 / 自动推进 / 注意力 ============================== */

// 教练注意力：调课消耗，每周自动恢复
const ATTENTION = { cap: 6, start: 6, recoverPerWeek: 1, scheduleCost: 1, coachCapBonus: 2 };

// 隐藏属性侦察：上限 / 学习能力从「完全未知」逐步变成「已知范围」
// 知识观测（测量层）：界面显示的是估计值，不是真实 XP
const MEASURE = {
  dailyGain: 0.10, examGain: 1.0, contestGain: 1.5,
  capDaily: 1.9,
  tiers: { rough: 0.8, approx: 2.0, exact: 4.0 },
  exactSerious: 4.5,   // 「精确」要求考试/竞赛证据 ≥4.5（约 4~5 次考试 / 3 次竞赛；日常与入学记录不能推高）
  decay: [[4, 1.0], [8, 0.6], [16, 0.3]],
  approxBand: 0.15, exactBand: 0.03,
  goodNews: 0.55, badNews: 0.15,
  breakStreak: 3, breakStreakHardWorker: 4,
  peakBand: 0.25, breakGap: 0.2, peakDecay: 0.02
};


// ===== 学校生态（v1：A + A2 + B）=====
const SCHOOL_NAMES = {
  county: [
    { name: '县一中', motto: '低进高出' }, { name: '县二中', motto: '稳扎稳打' },
    { name: '实验中学', motto: '自由生长' }, { name: '城关中学', motto: '唯分数论' },
    { name: '县三中', motto: '一个都不能少' }, { name: '育才中学', motto: '勤能补拙' },
    { name: '光明中学', motto: '先把人做好' }
  ],
  city: [
    { name: '市一中', motto: '追求卓越' }, { name: '市二中', motto: '厚德载物' },
    { name: '师大附中', motto: '自由生长' }, { name: '外国语学校', motto: '放眼世界' },
    { name: '实验高中', motto: '唯分数论' }, { name: '市八中', motto: '稳中求进' },
    { name: '求真中学', motto: '求真务实' }, { name: '文华中学', motto: '先成人后成才' }
  ],
  province: [
    { name: '省实验', motto: '全省标杆' }, { name: '省外国语', motto: '多元发展' },
    { name: '师大附中', motto: '学术至上' }, { name: '省一中', motto: '唯分数论' },
    { name: '省二中', motto: '厚积薄发' }, { name: '育英中学', motto: '严格出成绩' },
    { name: '明德中学', motto: '明德惟馨' }, { name: '求是中学', motto: '实事求是' }
  ]
};
const SCHOOL_STYLES = ['crush', 'steady', 'genius', 'balanced', 'crush', 'balanced', 'steady', 'genius'];
const SCHOOL_COLORS = ['#c0392b', '#2f6fed', '#0f9d76', '#d97706', '#7c4dff', '#0e7490', '#b91c1c', '#6d4b8f'];
// 公开对手成长（v9.37.3）：仅展示同辖区且实力差 ≤ band 的学校；系数公开可查。
const RIVAL_PUBLIC_BAND = 8;
const RIVAL_STYLE_BASE = { crush: 0.65, balanced: 0.40, genius: 0.45, steady: 0.30 };
const RIVAL_ENV_BASE = 0.20;
const SCHOOL_LEVEL_LABEL = { county: '区级', city: '市级', province: '省级' };

// 拨款池：每月发放，按实力份额分配
const FUNDING = {
  pools: { county: 75000, city: 200000, province: 500000 },
  basic: 0.25,      // 基础份额（均分）
  exp: 0.8,         // 实力压缩指数
  floor: 0.95,      // 平滑下限
  cap: 1.5          // 增长封顶
};

const SCOUT = {
  obsConfirm: 3,          // 达到确认所需观测
  assessAttention: 3,     // 评估消耗注意力
  assessMoney: 500,       // 评估花费
  assessCooldown: 4,      // 每生冷却（周）
  coachObsEvery: 3,       // 外校教练每 3 周 +1
  timeObsEvery: 8,        // 时间每 8 周 +1
  timeObsCap: 2           // 时间最多贡献 2 次
};


// 自动推进：一次最多推进几周；每 4 周强制复盘
const AUTO_ADVANCE = { maxWeeks: 8, stageWeeks: 4 };

// 课表允许的动作（每槽位 1 体力；camp 占 2 体力）
const SCHEDULE_ACTS = ['class', 'self', 'drill', 'sport', 'walk', 'meal', 'camp', 'experiment', 'moduleExam', 'fullExam'];

const SCHEDULE_DEFAULT = [
  { act: 'class', mod: '力学' },
  { act: 'self', mod: '力学' },
  { act: 'sport' }
];


/* ============================== v8 切片 C/D：外培类型 / 实验室 / 实验操作 / 考纲改革 ============================== */

// 外培 4 类
const CAMP_TYPES = {
  module: { id: 'module', name: '模块外培', moneyPerHead: 220, stress: 40, icon: '模块' },
  style:  { id: 'style',  name: '风格外培', moneyPerHead: 220, stress: 40, icon: '风格' },
  exp:    { id: 'exp',    name: '实验外培', moneyPerHead: 260, stress: 40, icon: '实验', trainGen: 2 },
  mixed:  { id: 'mixed',  name: '综合集训', moneyPerHead: 220, stress: 36, icon: '综合' }
};

// 外培·实验的收益（标称等级 D~S；乘难度匹配/机构倍率/内容代际后）
const CAMP_EXP_GAIN = [80, 96, 112, 128, 140];
const CAMP_EXP_PROF = [4, 5, 6, 7, 8];

// 实验操作：第 1 次改革（examGen>=2）后，复赛/决赛固定 80 分，无风格
const EXPERIMENT = { module: '实验操作', points: 80, minExamGen: 2, gen: 2 };

// 考纲改革新增模块（只在决赛考；gen=对应的考纲代）
const EXTRA_MODULES = [
  { id: '理论力学', gen: 3, stage: 'nation', minCoach: 1 },
  { id: '统计力学', gen: 3, stage: 'nation', minCoach: 1 },
  { id: '电动力学', gen: 4, stage: 'nation', minCoach: 2 },
  { id: '量子力学', gen: 4, stage: 'nation', minCoach: 2 }
];

// 考纲改革：4 学年一次；提前 1 学年预告；新内容前 2 学年考察权重 ×0.6；越晚加入成长越慢
const REFORM = {
  // v13：校历变长后，考纲改革锚定到“学年”：每 4 学年一轮，第 5 学年生效 gen2，提前 1 学年预告。
  cycleSeasons: 4, announceLeadSeasons: 1, firstEffectiveSeason: 5,
  // 兼容旧 API/测试的“周”口径（新校历 1 学年 32 回合）
  cycle: 128, announceLead: 32, firstEffective: 129, contentAgeWindow: 64,
  contentAgeWindowSeasons: 2,
  contentExamMul: 0.6,
  gainMul: { 1: 1.0, 2: 0.85, 3: 0.80, 4: 0.70 },   // v11：gen3/gen4 成长速率提升
  // 各代内容门槛：gen2 无教练要求（实验需外培/实验室）；gen3 需外校教练；gen4 需外校教练 Lv2
  coachGate: { 2: 0, 3: 1, 4: 2 }
};

// 行政楼 · 实验室（实验课解锁；知识/熟练上限低于外培路线）
const LAB_FACILITY = {
  name: '实验室',
  levels: [
    { cost: 0,    rep: 0,  gain: 0,    knowledgeCap: 0,    profCap: 0  },
    { cost: 2000, rep: 15,  gain: 0.8,  knowledgeCap: 600,  profCap: 60 },
    { cost: 4000, rep: 60,  gain: 1.0,  knowledgeCap: 1000, profCap: 70 },
    { cost: 8000, rep: 200, gain: 1.2,  knowledgeCap: 1200, profCap: 80 }
  ],
  maintenance: [0, 120, 200, 300]
};


/* ============================== v8 切片 E1：时间自动推进 ============================== */

const CLOCK = {
  baseMs: 1200,                 // 1x 每周毫秒数
  speeds: [1, 2, 4],            // 2x / 4x
  defaultSpeed: 1,
  pauseOnHidden: true,          // 切后台暂停
  stressThreshold: 85,          // 压力暂停阈值
  summaryWeeks: 4,              // 每 N 周小结
  pauseDefaults: {
    contest: true, academic: true, eval: true, money: true,
    stress: true, retire: true, reform: true, summary: true
  }
};
