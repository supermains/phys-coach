// 冒烟测试 v6：全队自习 / 难度分档 / 倒U收益 / 压力反比 / 模拟考节奏
import fs from 'node:fs';
import vm from 'node:vm';

const FILE = new URL('../index.html', import.meta.url);
const html = fs.readFileSync(FILE, 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv(store = new Map()) {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); },
    addEventListener(t, f) { this._handler = f; }
  };
  const sandbox = {
    document,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    confirm: () => true, console
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'game.js' });
  return { sandbox, store, document };
}

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
const env = makeEnv();
const G = env.sandbox.window.PhysCoach;

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const MODS = G.constants.MODULES;
const TIER_XP = G.constants.TIER_XP;
const STYLES = G.constants.STYLE_DEFS;
const setTier = (st, idx, value) => { st.students[idx].xp = Object.fromEntries(MODS.map(m => [m, value])); };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

/* ---------- 自习：全队、随等级提升 ---------- */
{
  const setAll = (idx, v) => {
    G.getState().students[idx].xp = Object.fromEntries(MODS.map(m => [m, v]));
  };
  G.reset();
  setAll(0, 0); setAll(1, TIER_XP[3]); setAll(2, TIER_XP[2]);
  const before = JSON.parse(JSON.stringify(G.getState()));
  G.act('self', '力学', 's1');
  const after = G.getState();
  check(after.groups[0].stamina === before.groups[0].stamina - 1, '自习没有只扣 1 点体力');
  check(after.students.every((s, i) => s.xp['力学'] > before.students[i].xp['力学']), '自习没有覆盖全队');
  check(after.students.every((s, i) => s.xp['光学'] === before.students[i].xp['光学']), '自习串模块');
  check(after.students.every(s => s.weekActs === 1), '自习没有给全队记次数');

  // 多轮取样，避免暴击干扰
  const sample = (idx) => {
    const arr = [];
    for (let i = 0; i < 14; i++) {
      G.reset();
      setAll(0, 0); setAll(1, TIER_XP[3]); setAll(2, TIER_XP[2]);
      G.getState().students.forEach(s => { s.stress = 0; });
      const b = G.getState().students[idx].xp['力学'];
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[idx].xp['力学'] - b);
    }
    return avg(arr);
  };
  const dGain = sample(0);
  const aGain = sample(1);
  check(aGain > dGain * 1.6, `自习没有随等级提升：D ${dGain.toFixed(1)} vs A ${aGain.toFixed(1)}`);
  const LM = G.constants.GLOBAL_LEARN_MUL / 2;   // 基准区间按全局学习倍率缩放
  check(dGain >= 12 * LM && dGain <= 40 * LM, `D 级自习收益异常：${dGain.toFixed(1)}`);
  check(aGain >= 36 * LM && aGain <= 80 * LM, `A 级自习收益异常：${aGain.toFixed(1)}`);
}

/* ---------- 卷面结构：6~8 题、满分 320、正整数分 ---------- */
{
  ['prelim', 'semi', 'final'].forEach(diffId => {
    for (let i = 0; i < 15; i++) {
      G.reset();
      G.getState().ui.diff = diffId;
      G.act('fullExam', '力学', 's1');
      const e = G.getState().lastExam;
      check(e.paper.length >= 6 && e.paper.length <= 8, `${diffId} 题数越界：${e.paper.length}`);
      check(e.paper.reduce((n, q) => n + q.points, 0) === 320, `${diffId} 总分不是 320`);
      check(e.paper.every(q => Number.isInteger(q.points) && q.points > 0), `${diffId} 分值不是正整数`);
      check(e.entries.every(en => en.total >= 0 && en.total <= 320), `${diffId} 得分越界`);
      e.paper.forEach(q => check(['D','C','B','A','S'].includes(q.tier), '题目缺少难度标记'));
    }
  });
}

/* ---------- 难度越高，预期得分越低 ---------- */
{
  const runScores = (diffId, tierValue) => {
    const scores = [];
    for (let i = 0; i < 40; i++) {
      G.reset();
      const st = G.getState();
      st.ui.diff = diffId;
      st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, tierValue])); });
      st.students.forEach(s => { s.stress = 0; });
      G.act('fullExam', '力学', 's1');
      scores.push(G.getState().lastExam.entries[0].total);
    }
    return scores;
  };
  const B = TIER_XP[2];
  const prelim = avg(runScores('prelim', B));
  const semi = avg(runScores('semi', B));
  const final = avg(runScores('final', B));
  check(prelim > semi && semi > final, `难度没有压低得分：预赛 ${prelim.toFixed(0)} / 复赛 ${semi.toFixed(0)} / 决赛 ${final.toFixed(0)}`);
}

/* ---------- 收益是倒 U：难度匹配时最高，太简单反而少 ---------- */
{
  const xpFor = (diffId, tierValue) => {
    const arr = [];
    for (let i = 0; i < 50; i++) {
      G.reset();
      const st = G.getState();
      st.ui.diff = diffId;
      st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, tierValue])); s.stress = 0; });
      G.act('fullExam', '力学', 's1');
      arr.push(G.getState().lastExam.entries[0].gain);
    }
    return avg(arr);
  };
  // 同一张复赛卷：A 级（得分率约 54%）应该比 B 级（约 42%）更接近峰值
  const aOnSemi = xpFor('semi', TIER_XP[3]);
  const bOnSemi = xpFor('semi', TIER_XP[2]);
  check(aOnSemi > bOnSemi, `匹配度高的收益反而低：A ${aOnSemi.toFixed(1)} vs B ${bOnSemi.toFixed(1)}`);

  // 同一个 A 级学生，考预赛（太简单，得分率高）应该低于考复赛
  const aOnPrelim = xpFor('prelim', TIER_XP[3]);
  check(aOnPrelim < aOnSemi * 0.85, `考太简单仍然高收益：A 预赛 ${aOnPrelim.toFixed(1)} vs A 复赛 ${aOnSemi.toFixed(1)}`);

  // 水平远低于卷面（D 考决赛）也该很低
  const dOnFinal = xpFor('final', 0);
  check(dOnFinal < aOnSemi * 0.5, `考太难仍然高收益：D 决赛 ${dOnFinal.toFixed(1)}`);
}

/* ---------- 压力：考得差加压多，考得好可减压 ---------- */
{
  const stressOf = (diffId, tierValue) => {
    const arr = [];
    for (let i = 0; i < 40; i++) {
      G.reset();
      const st = G.getState();
      st.ui.diff = diffId;
      st.students.forEach(s => {
        s.xp = Object.fromEntries(MODS.map(m => [m, tierValue]));
        s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
        s.styleProf = Object.fromEntries(STYLES.map(x => [x.id, 100]));
        s.stress = 20;
      });
      G.act('fullExam', '力学', 's1');
      arr.push(G.getState().lastExam.entries[0].stress);
    }
    return avg(arr);
  };
  const bad = stressOf('final', 0);     // D 考决赛，几乎 0 分
  const good = stressOf('prelim', TIER_XP[4]); // S 考预赛，接近满分
  const mid = stressOf('semi', TIER_XP[3]);    // A 考复赛，适中
  check(bad > mid, `考砸的压力没有更高：${bad.toFixed(1)} vs ${mid.toFixed(1)}`);
  check(mid > good, `考好的压力没有更低：${mid.toFixed(1)} vs ${good.toFixed(1)}`);
  check(good < 0, `高分没有减压：${good.toFixed(1)}`);
}

/* ---------- 模拟考：每月一次，按个人考试次数决定难度 ---------- */
{
  G.reset();
  ['1:city','1:prov','1:nation','2:city','2:prov','2:nation'].forEach(k => { G.getState().contests[k] = { done: true, results: [] }; });
  const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

  // 入学前 4 回合（7、8 月）不考试：第 2、4 回合的模拟考应当取消
  for (let i = 0; i < 4; i++) { calm(); G.advance(); }
  check(!G.getState().lastExam, '入学两个月内不该有模拟考');

  const diffs = [];
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < 2; k++) { calm(); G.advance(); }
    const e = G.getState().lastExam;
    diffs.push(e && e.groups ? e.groups[0].diff : null);
  }
  const expected = ['prelim','prelim','prelim','prelim','semi','semi','semi','semi','semi'];
  check(JSON.stringify(diffs) === JSON.stringify(expected), '模拟考难度节奏不对：' + diffs.join(','));
  check(G.getState().students[0].mockCount === 9, '个人模拟考次数不是 9：' + G.getState().students[0].mockCount);
}

/* ---------- 只奖不罚 ---------- */
{
  G.reset();
  for (let i = 0; i < 6; i++) G.advance();
  const st = G.getState();
  const g = st.lastExam && st.lastExam.groups && st.lastExam.groups[0];
  if (g && !g.pass) check(g.delta === 0, '未达标却扣钱了');
}

/* ---------- 模拟考：每个年级一张卷、每届只结算一次、奖励只发一次 ---------- */
{
  G.reset({ neutral: true });
  const st = G.getState();
  // 同年级但个人考试次数不同：难度取该年级中位数（5 次 -> 复赛），不应按“年级+难度”分桶
  st.students.forEach((s, i) => {
    s.xp = Object.fromEntries(MODS.map(m => [m, 2000]));   // 满级：稳定拿优秀奖励
    s.apt = Object.fromEntries(MODS.map(m => [m, 1.5]));
    s.dil = 1.2;
    s.stress = 0; s.sick = false; s.joinWeek = 1;
    s.mockCount = i === 0 ? 0 : i === 1 ? 9 : 5;
  });
  ['1:city', '1:prov', '1:nation'].forEach(k => { st.contests[k] = { done: true, results: [] }; });
  st.week = 6;                       // 模拟考在本回合结束时结算（第 6 回合）
  st.money = 50000;
  const taken0 = st.mock.taken;
  const logStart = st.log.length;
  G.advance();
  const e = G.getState().lastExam;
  check(e && e.kind === 'mock', '第 6 回合没有模拟考');
  check(e.groups.length === 1, '同年级模拟考出现了多个分组（应按年级只出一张卷）：' + (e.groups || []).length);
  check(e.groups[0].grade === '高一', '模拟考分组年级不对：' + e.groups[0].grade);
  check(e.groups[0].diff === 'semi', '模拟考难度没有按年级 mockCount 中位数：' + e.groups[0].diff);
  check(e.groups[0].entries.length === G.getState().students.length, '模拟考没有覆盖全年级：' + e.groups[0].entries.length);
  check(st.mock.taken === taken0 + 1, '模拟考统计次数不是只 +1：' + taken0 + ' -> ' + st.mock.taken);
  check(e.groups[0].delta === 250, '模拟考奖励金额不对：' + e.groups[0].delta);
  const mockLogs = st.log.slice(logStart).filter(l => String(l.text).includes('模拟考（'));
  check(mockLogs.length === 1, '模拟考日志条数不是 1：' + mockLogs.length);
  const bonusLogs = st.log.slice(logStart).filter(l => /\+¥250/.test(l.text));
  check(bonusLogs.length === 1, '模拟考优秀奖励不是只发一次：' + bonusLogs.length);
  check(!st.log.slice(logStart).some(l => /\+¥100/.test(l.text)), '模拟考重复发放了达标奖励');
  check(st.students.every((s, i) => s.mockCount === (i === 0 ? 1 : i === 1 ? 10 : 6)), '个人模拟考次数没有各 +1：' + st.students.map(s => s.mockCount).join(','));
}

/* ---------- 存档迁移 ---------- */
{
  const G2 = makeEnv(env.store).sandbox.window.PhysCoach;
  check(G2.getState().ui.diff === state0Diff(), '读档后难度选择丢失');
  function state0Diff() { return G.getState().ui.diff; }
  const legacy = {
    v: 1, week: 3, stamina: 2, money: 800,
    students: [
      { id: 's1', name: 'A', xp: Object.fromEntries(MODS.map(m => [m, 0])) },
      { id: 's2', name: 'B', xp: Object.fromEntries(MODS.map(m => [m, 0])) },
      { id: 's3', name: 'C', xp: Object.fromEntries(MODS.map(m => [m, 0])) }
    ],
    log: [], ui: { act: 'self', mod: '力学', sid: 's1' }
  };
  const G3 = makeEnv(new Map([['phys-coach-sim-v1', JSON.stringify(legacy)]])).sandbox.window.PhysCoach;
  check(G3.getState().ui.diff === 'prelim', '老存档迁移后缺少难度默认值');
}

console.log('--- 结果 ---');
console.log('周次', G.getState().week, '| 模拟考', G.getState().mock.taken, '| 难度', G.getState().ui.diff);
if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 自习 / 难度 / 倒U / 压力 / 模拟考节奏 全部通过');
