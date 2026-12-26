// 知识观测：日常只能粗估 / 考试推高证据 / 光环与破除 / 存档迁移
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv() {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); }, addEventListener() {} };
  const store = new Map();
  const sandbox = {
    document,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    confirm: () => true, console
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'game.js' });
  return { sandbox, store };
}

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
const env = makeEnv();
const G = env.sandbox.window.PhysCoach;
const raw = G.reset.bind(G);
G.reset = (opts) => raw(Object.assign({ neutral: true }, opts || {}));
const C = G.constants;
const MODS = C.MODULES;

/* ---------- 日常：只能到粗估 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.xp['力学'] = 620;      // 真实 B
  s.dil = 1;
  s.measure = {};
  st.week = 1;
  for (let i = 0; i < 12; i++) { st.week += 1; G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.dailyGain, false); }
  const m = G.measureDisplay(s.id, '力学');
  check(m.state === 'rough', `日常 12 周后应为粗估，实际 ${m.state}`);
  check(m.tier === 'B', `日常估出的档位应接近真值 B，实际 ${m.tier}`);
}

/* ---------- 考试：一次粗估、两次大概 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  s.dil = 1;
  st.week = 1;
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.examGain, true);
  let m = G.measureDisplay(s.id, '力学');
  check(m.state === 'rough', `一次考试后应为粗估，实际 ${m.state}`);
  st.week += 2;
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.examGain, true);
  m = G.measureDisplay(s.id, '力学');
  check(m.state === 'approx', `两次考试后应为大概，实际 ${m.state}`);
}

/* ---------- 光环：一次高光后，坏成绩不降档 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  s.dil = 1;
  st.week = 1;
  G.observeMeasure(s.id, '力学', 0.90, C.MEASURE.examGain, true);   // 高光
  const peakTier = G.measureDisplay(s.id, '力学').tier;
  st.week += 2; G.observeMeasure(s.id, '力学', 0.50, C.MEASURE.examGain, true);
  const t1 = G.measureDisplay(s.id, '力学').tier;
  st.week += 2; G.observeMeasure(s.id, '力学', 0.50, C.MEASURE.examGain, true);
  const t2 = G.measureDisplay(s.id, '力学').tier;
  check(t2 === t1, `光环期内应稳住档位（${t1} → ${t2}）`);
  st.week += 2; G.observeMeasure(s.id, '力学', 0.50, C.MEASURE.examGain, true);
  const broken = G.measureDisplay(s.id, '力学').tier;
  check(broken !== t2 || broken !== peakTier, `连续 3 次下滑后应触发破除（${peakTier} → ${t1} → ${t2} → ${broken}）`);
}

/* ---------- 勤奋：越勤奋，坏消息越难拉低 ---------- */
G.reset();
{
  const st = G.getState();
  const a = st.students[0], b = st.students[1];
  [a, b].forEach(x => { x.measure = {}; x.dil = x === a ? 1.5 : 0.75; });
  st.week = 1;
  [a, b].forEach(x => G.observeMeasure(x.id, '力学', 0.90, 1.0, true));
  st.week += 2;
  [a, b].forEach(x => G.observeMeasure(x.id, '力学', 0.50, 1.0, true));
  const ea = G.measureDisplay(a.id, '力学'), eb = G.measureDisplay(b.id, '力学');
  check(ea.shown >= eb.shown, `勤奋高者应更被高看：${ea.shown.toFixed(2)} vs ${eb.shown.toFixed(2)}`);
}

/* ---------- 存档迁移 ---------- */
{
  const st = G.getState();
  delete st.students[0].measure;
  const API = env.sandbox.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && back.students[0].measure && typeof back.students[0].measure === 'object', '读档后应补 measure');
}


/* ---------- 招生：入学即「考过一次」 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  check(s.measure && Object.keys(s.measure).length === MODS.length, '新生应有全部模块的初始观测');
  const m = G.measureDisplay(s.id, '力学');
  check(m.state === 'rough', `入学后应为粗估，实际 ${m.state}`);
  check(m.serious >= 1, '新生应已有一次 serious 观测');
}

/* ---------- 邀请赛计入观测 ---------- */
G.reset();
{
  const st = G.getState();
  st.week = 20;
  st.students.forEach(x => { x.joinWeek = -40; x.sick = false; x.stress = 0; x.xp = Object.fromEntries(MODS.map(m => [m, 1200])); x.measure = {}; });
  st.stamina = C.MAX_STAMINA;
  st.money = 50000;
  st.attention = C.ATTENTION.cap;
  const before = MODS.reduce((n, m) => n + (G.measureDisplay(st.students[0].id, m).serious || 0), 0);
  G.runInvitational('qihui');
  const after = MODS.reduce((n, m) => n + (G.measureDisplay(st.students[0].id, m).serious || 0), 0);
  check(after > before, `邀请赛应计入观测（${before} → ${after}）`);
}


/* ---------- 证据过期后：档位保留最近一次结果，状态变为已过期，tooltip 可查上次评测时间 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  s.dil = 1;
  st.week = 2;
  G.observeMeasure(s.id, '力学', 0.64, 1.0, true);
  let m = G.measureDisplay(s.id, '力学');
  check(m.tier !== '?', '考试后应能看到档位');
  check(m.lastSeriousWeek === 2, '应记录上次考试周：' + m.lastSeriousWeek);
  check(m.ageWeeks === 0, '当天 ageWeeks 应为 0：' + m.ageWeeks);
  // 空转 20 周（不训练不考试），观测过期
  st.week += 20;
  m = G.measureDisplay(s.id, '力学');
  check(m.state === 'none', '20 周无观测后状态应为已过期，实际 ' + m.state);
  check(m.tier !== '?', '档位应保留最近一次结果，实际 ' + m.tier);
  check(Array.isArray(m.range) && m.range.length >= 2, '过期后应给出 ±1 档的印象范围');
  check(m.range.includes(m.tier), '印象范围应包含最近一次档位');
  check(m.lastSeriousWeek === 2, '过期后仍应能查到上次考试周：' + m.lastSeriousWeek);
  check(m.ageWeeks === 20, '过期后 ageWeeks 应为 20：' + m.ageWeeks);
  // 只有日常观测、从没考过试：lastSeriousWeek 为空
  st.week += 1;
  G.observeMeasure(s.id, '热学', 0.5, 0.1, false);
  const m2 = G.measureDisplay(s.id, '热学');
  check(m2.lastSeriousWeek === null, '没考过试时 lastSeriousWeek 应为空');
  check(m2.lastWeek === st.week, '应记录最近观测周');
}


/* ---------- 「精确」只能由多次考试/竞赛达成，单次竞赛+日常不能到精确 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  s.dil = 1;
  st.week = 1;
  // 入学记录（serious 1.0）
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.examGain, true);
  // 10 周日常训练
  for (let i = 0; i < 10; i++) { st.week += 1; G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.dailyGain, false); }
  // 一次竞赛（权重 1.5）
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.contestGain, true);
  let m = G.measureDisplay(s.id, '力学');
  check(m.state !== 'exact', `一次竞赛不应到精确，实际 ${m.state}（examE=${m.evidence}）`);
  // 再来两次竞赛 → 考试证据累积到 3.5 以上
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.contestGain, true);
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.contestGain, true);
  m = G.measureDisplay(s.id, '力学');
  check(m.state === 'exact', `多次竞赛后应为精确，实际 ${m.state}`);
}


/* ---------- 「大概」必须由 8 周内的考试证据支撑；旧考试不能让状态卡住 ---------- */
G.reset();
{
  const st = G.getState();
  const s = st.students[0];
  s.measure = {};
  s.dil = 1;
  st.week = 1;
  G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.examGain, true);   // 第 1 周考试
  // 之后每周密集训练 3 次（日常证据封顶 1.9）
  for (let i = 0; i < 4; i++) { st.week += 1; for (let k = 0; k < 3; k++) G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.dailyGain, false); }
  let m = G.measureDisplay(s.id, '力学');
  check(m.state === 'approx', `考试 4 周内应为大概，实际 ${m.state}`);   // examE=1.0
  for (let i = 0; i < 6; i++) { st.week += 1; for (let k = 0; k < 3; k++) G.observeMeasure(s.id, '力学', 0.64, C.MEASURE.dailyGain, false); }
  m = G.measureDisplay(s.id, '力学');
  check(m.state !== 'exact', '不应变成精确');
  check(m.state === 'rough', `考试超过 8 周后即使日常封顶也应回落到粗估，实际 ${m.state}（ev=${m.evidence.toFixed(2)}）`);
}

if (fail.length) {
  console.error('FAIL 知识观测：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 知识观测：日常粗估 / 考试升级 / 光环与破除 / 勤奋调制 / 精确门槛 / 过期回退 / 迁移 全部通过');
