// 冒烟测试 v7：上课衰减 / 外培难度 / 全模块 / 价格冷却 / 低分更亏
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv(store = new Map()) {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener(t, f) { this._handler = f; }
  };
  const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
  return { sandbox: sb, store, document };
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
const setAll = (idx, v) => { G.getState().students[idx].xp = Object.fromEntries(MODS.map(m => [m, v])); };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

/* ---------- 上课收益随等级缓慢下降 ---------- */
{
  const median = arr => { const a = [...arr].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  const gainAt = (val) => {
    const arr = [];
    for (let i = 0; i < 41; i++) {
      G.reset();
      setAll(0, val); setAll(1, val); setAll(2, val);
      G.getState().students.forEach(s => { s.stress = 0; });
      const b = G.getState().students[0].xp['力学'];
      G.act('class', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return median(arr);
  };
  const d = gainAt(0), b = gainAt(TIER_XP[2]), a = gainAt(TIER_XP[3]);
  // B→A 的理论差只有 1~2 XP，41 次中位数的抽样噪声会抹平它；允许 3 XP 容差
  check(d > b && b + 3 >= a && d > a, `上课没有随等级下降：D${d} B${b} A${a}`);
  check(d - a >= 2, `上课衰减幅度太小：D ${d} vs A ${a}`);
  check(a >= 12, `上课在 A 级收益过低：${a}`);
}

/* ---------- 外培：难度匹配 ---------- */
{
  const campGain = (nominal, val, sid = 's1') => {
    const arr = [];
    for (let i = 0; i < 40; i++) {
      G.reset();
      const st = G.getState();
      setAll(0, val); setAll(1, val); setAll(2, val);
      st.students.forEach(s => { s.stress = 0; });
      st.money = 9000;
      st.ui.campDiff = nominal;
      const b = st.students[0].xp['力学'];
      G.act('camp', '力学', sid);
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return avg(arr);
  };
  const matched = campGain('B', TIER_XP[2]);
  const tooHard = campGain('S', TIER_XP[2]);
  const tooEasy = campGain('D', TIER_XP[2]);
  check(matched > tooHard * 1.15, `难度过高没惩罚：匹配 ${matched.toFixed(0)} vs 过高 ${tooHard.toFixed(0)}`);
  check(matched > tooEasy * 1.3, `难度过低没惩罚：匹配 ${matched.toFixed(0)} vs 过低 ${tooEasy.toFixed(0)}`);
}

/* ---------- 外培：标称难度会浮动一档 ---------- */
{
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    G.reset();
    const st = G.getState();
    setAll(0, TIER_XP[2]); st.ui.campDiff = 'B';
    st.students[0].stress = 0;
    st.money = 9000;
    G.act('camp', '力学', 's1');
    const log = G.getState().log[G.getState().log.length - 1].text;
    const m = log.match(/实际 ([DCBAS])/);
    if (m) seen.add(m[1]);
  }
  check(seen.size >= 2, '外培实际难度没有浮动：' + [...seen].join('/'));
  check([...seen].every(t => 'DCBAS'.includes(t)), '浮动难度非法：' + [...seen].join('/'));
}

/* ---------- 外培：全模块 ---------- */
{
  G.reset();
  setAll(0, TIER_XP[2]); setAll(1, TIER_XP[2]); setAll(2, TIER_XP[2]);
  const st = G.getState();
  st.ui.campDiff = 'B';
  st.students.forEach(s => { s.stress = 0; });
  const before = JSON.parse(JSON.stringify(G.getState()));
  st.money = 5000;
  const before2 = JSON.parse(JSON.stringify(G.getState()));
  const ok = G.act('camp', '全模块', 's1');
  const after = G.getState();
  check(ok === true, '全模块外培执行失败');
  const heads = before2.students.length;
  check(after.money === before2.money - 220 * heads, `全模块外培未扣 ¥${220 * heads}：${before2.money}→${after.money}`);
  const grown = MODS.filter(m => after.students[0].xp[m] > before2.students[0].xp[m]);
  check(grown.length === 5, '全模块没有覆盖五科：' + grown.join('、'));
  const total = MODS.reduce((n, m) => n + after.students[0].xp[m] - before2.students[0].xp[m], 0);
  check(total > 60, '全模块总收益过低：' + total);
}

/* ---------- 考试价格冷却 ---------- */
{
  G.reset();
  const st = G.getState();
  st.money = 5000;
  const buy = () => {
    const before = G.getState().money;
    G.getState().stamina = 3;
    G.act('fullExam', '力学', 's1');
    return before - G.getState().money;
  };
  const p1 = buy();
  const p2 = buy();
  const p3 = buy();
  check(p2 > p1, `连续买卷没有涨价：${p1} → ${p2}`);
  check(p3 > p2, `第三次没有继续涨价：${p2} → ${p3}`);

  // 换一档难度不受同一份热度影响
  const st2 = G.getState();
  st2.ui.diff = 'semi';
  st2.stamina = 3;
  const b2 = st2.money;
  G.act('fullExam', '力学', 's1');
  const semiCost = b2 - G.getState().money;
  check(semiCost < p3, `换档仍被加价：复赛 ${semiCost} vs 预赛第三次 ${p3}`);

  // 过一周价格回落
  const heatBefore = JSON.stringify(G.getState().heat);
  G.advance();
  const heatAfter = JSON.stringify(G.getState().heat);
  check(heatBefore !== heatAfter, '每周热度没有回落');
}

/* ---------- 低等级考试更亏 ---------- */
{
  const measure = (diffId) => {
    const arr = [];
    for (let i = 0; i < 15; i++) {
      G.reset();
      const st = G.getState();
      st.ui.diff = diffId;
      st.money = 5000;
      st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 0])); s.stress = 0; });
      G.act('fullExam', '力学', 's1');
      const e = G.getState().lastExam.entries[0];
      arr.push({ xp: e.gain, stress: e.stress });
    }
    return { xp: avg(arr.map(a => a.xp)), stress: avg(arr.map(a => a.stress)) };
  };
  const low = measure('final');
  check(low.xp < 30, `低等级考决赛收益仍然偏高：${low.xp.toFixed(1)}`);
  check(low.stress >= 20, `考崩的压力不够高：${low.stress.toFixed(1)}`);
}

/* ---------- 存档 ---------- */
{
  const st = G.getState();
  const G2 = makeEnv(env.store).sandbox.window.PhysCoach;
  const r = G2.getState();
  check(JSON.stringify(r.heat) === JSON.stringify(st.heat), '读档后价格热度丢失');
  check(r.ui.campDiff === st.ui.campDiff, '读档后外培难度丢失');
  const legacy = { v: 1, week: 2, stamina: 2, money: 700, students: [
    { id: 's1', name: 'A', xp: Object.fromEntries(MODS.map(m => [m, 0])) },
    { id: 's2', name: 'B', xp: Object.fromEntries(MODS.map(m => [m, 0])) },
    { id: 's3', name: 'C', xp: Object.fromEntries(MODS.map(m => [m, 0])) }], log: [], ui: { act: 'self', mod: '力学', sid: 's1' } };
  const G3 = makeEnv(new Map([['phys-coach-sim-v1', JSON.stringify(legacy)]])).sandbox.window.PhysCoach;
  check(JSON.stringify(G3.getState().heat) === '{}', '老存档迁移后缺少热度表');
  check(G3.getState().ui.campDiff === 'C', '老存档迁移后缺少外培难度');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 上课衰减 / 外培难度 / 全模块 / 价格冷却 / 低分更亏 全部通过');
