// v8：知识/熟练双指数、风格修正、亲和过滤、习题课 4 模式、记忆衰减/知识地板、存档迁移
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const API = sb.window.GameEngine.api;
const C = G.constants, MODS = C.MODULES, STYLES = C.STYLE_DEFS, UNLOCKED = STYLES.filter(s => (s.gen || 1) <= 1);
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); return G.getState(); };
const boost = (st, xp = 600, prof = 50, sty = 50) => {
  st.students.forEach(s => {
    s.xp = Object.fromEntries(MODS.map(m => [m, xp]));
    s.prof = Object.fromEntries(MODS.map(m => [m, prof]));
    s.styleProf = Object.fromEntries(STYLES.map(x => [x.id, sty]));
    s.drillCount = Object.fromEntries(MODS.map(m => [m, 0]));
    s.peakXP = Object.fromEntries(MODS.map(m => [m, xp]));
    s.stress = 0;
  });
};
const stu = (st) => st.students[0];
const rate = (s, tier = 'B', style = 'sym') => API.questionRate(s, { module: '力学', tier, style }, false);

/* 1. 双指数：知识/熟练/风格都影响单题得分率 */
{
  const st = reset(); boost(st, 600, 20, 50);
  const lowP = rate(stu(st));
  boost(st, 600, 80, 50);
  const highP = rate(stu(st));
  check(highP > lowP + 0.1, `熟练度没影响得分率：${lowP.toFixed(3)} vs ${highP.toFixed(3)}`);
  boost(st, 1200, 50, 50);
  const highK = rate(stu(st));
  check(highK > lowP + 0.1, `知识等级没影响得分率：${lowP.toFixed(3)} vs ${highK.toFixed(3)}`);
}

/* 2. 风格修正有界：相对风格 50 为 ±10%，且不能掀翻一个字母等级 */
{
  const st = reset(); boost(st, 600, 60, 50);
  const base = rate(stu(st));
  boost(st, 600, 60, 0);
  const low = rate(stu(st));
  boost(st, 600, 60, 100);
  const high = rate(stu(st));
  check(high <= base * 1.10 + 1e-9, `风格修正超过 +10%：base ${base.toFixed(3)} → ${high.toFixed(3)}`);
  check(low >= base * 0.90 - 1e-9, `风格修正超过 -10%：base ${base.toFixed(3)} → ${low.toFixed(3)}`);
  boost(st, 240, 60, 100);      // C 级知识 + 满风格
  const cBest = rate(stu(st));
  boost(st, 600, 60, 0);        // B 级知识 + 0 风格
  const bWorst = rate(stu(st));
  check(bWorst > cBest, `风格掀翻了知识等级：B 差 ${bWorst.toFixed(3)} vs C 好 ${cBest.toFixed(3)}`);
}

/* 3. 题目都带风格；复赛/决赛只出亲和 >= 0.95 的组合 */
{
  const st = reset(); boost(st, 600, 50, 50);
  let sawLowAffPrelim = false;
  const act = (id) => { st.stamina = 9; st.money = 50000; G.act(id, '力学', 's1'); };
  for (const diffId of ['semi', 'final']) {
    for (let i = 0; i < 6; i++) {
      st.ui.diff = diffId;
      act('moduleExam');
      const paper = G.getState().lastExam.paper;
      check(paper.every(q => typeof q.style === 'string' && q.style), `${diffId} 题目缺风格`);
      paper.forEach(q => {
        const aff = API.affinityOf(q.style, q.module);
        check(aff >= C.AFFINITY_EXAM_MIN - 1e-9, `${diffId} 出现低亲和组合：${q.style}×${q.module} ${aff}`);
      });
    }
  }
  for (let i = 0; i < 20; i++) {
    st.ui.diff = 'prelim';
    act('fullExam');     // 综合卷覆盖五个模块，才可能遇到低亲和组合
    const paper = G.getState().lastExam.paper;
    if (paper.some(q => API.affinityOf(q.style, q.module) < C.AFFINITY_EXAM_MIN)) sawLowAffPrelim = true;
    check(paper.every(q => typeof q.style === 'string'), '预赛题目缺风格');
  }
  check(sawLowAffPrelim, '预赛从未出现低亲和组合（过滤疑似过严）');
}

/* 4. 习题课 4 模式 */
{
  const st = reset(); boost(st, 600, 0, 0); st.money = 9999; st.stamina = 9;
  const before = JSON.parse(JSON.stringify(st.students[0]));
  G.act('drill', '力学', 's1', { mode: 'combo', style: 'sym' });
  const a = G.getState().students[0];
  check(a.prof['力学'] > before.prof['力学'], '组合练习没涨模块熟练');
  check(a.styleProf.sym > before.styleProf.sym, '组合练习没涨风格熟练');
  check(a.xp['力学'] > before.xp['力学'], '组合练习没有附带知识 XP');
  check(a.weekPractice['力学'] === true, '组合练习没记练习');

  const st2 = reset(); boost(st2, 600, 0, 0); st2.money = 9999; st2.stamina = 9;
  G.act('drill', '力学', 's1', { mode: 'single', style: 'sym' });
  const b = G.getState().students[0];
  check(b.prof['力学'] > 0 && b.styleProf.sym === 0, '单科练习应只涨模块熟练');
  check(b.xp['力学'] > 0, '单科练习没有附带知识 XP');

  const st3 = reset(); boost(st3, 600, 0, 0); st3.money = 9999; st3.stamina = 9;
  G.act('drill', '力学', 's1', { mode: 'style', style: 'sym' });
  const c = G.getState().students[0];
  check(c.prof['力学'] === 0 && c.styleProf.sym > 0, '单风格练习应只涨风格熟练');
  check(MODS.some(m => c.xp[m] > 0), '单风格练习没有附带知识 XP');

  const st4 = reset(); boost(st4, 600, 0, 0); st4.money = 9999; st4.stamina = 9;
  const zero = MODS.map(m => st4.students[0].prof[m]);
  G.act('drill', '力学', 's1', { mode: 'mixed', style: 'sym' });
  const d = G.getState().students[0];
  const gained = MODS.filter(m => d.prof[m] > 0).length;
  const stylesGained = STYLES.filter(st => d.styleProf[st.id] > 0).length;
  check(gained >= 2, `综合卷只练了 ${gained} 个模块`);
  check(stylesGained >= 2, `综合卷只练了 ${stylesGained} 种风格`);
}

/* 4.3 组合练习「自动风格」：按模块自动选亲和最高的已解锁风格 */
{
  const st = reset();
  st.students.forEach(s => {
    s.xp = Object.fromEntries(MODS.map(m => [m, 600]));
    s.prof = Object.fromEntries(MODS.map(m => [m, 0]));
    s.styleProf = Object.fromEntries(STYLES.map(x => [x.id, 0]));
    s.stress = 0;
  });
  st.ui.drillMode = 'combo';
  st.ui.drillStyle = 'auto';
  check(API.bestDrillStyle('力学') === 'est', '自动风格没有选亲和最高的估算量纲型：' + API.bestDrillStyle('力学'));
  G.act('drill', '力学', 's1', { mode: 'combo', style: 'auto' });
  const after = G.getState().students[0];
  check(after.styleProf.est > 0, '自动组合练习没有练到估算量纲型');
  check(STYLES.filter(x => x.id !== 'est').every(x => after.styleProf[x.id] === 0), '自动组合练习错误地练了其他风格');
}

/* 4.4 复习（原自习）也涨熟练：+1/科 + 防遗忘 */
{
  const st = reset();
  st.students.forEach(s => { s.xp['力学'] = 600; s.prof['力学'] = 0; s.drillCount['力学'] = 0; s.stress = 0; });
  const beforeXp = st.students[0].xp['力学'];
  G.act('self', '力学', 's1');
  const after = G.getState().students[0];
  check(after.prof['力学'] === 1, '复习没有给模块熟练 +1：' + after.prof['力学']);
  check(after.xp['力学'] > beforeXp, '复习没有涨知识 XP');
  check((G.getState().log.slice().reverse().find(l => l.text.includes('复习')) || {}).text.includes('熟练 +1'), '复习日志没有显示熟练 +1');
}

/* 4.5 考试也涨熟练 + 按题目风格涨风格熟练 */
{
  const st = reset();
  st.ui.diff = 'semi';
  st.money = 9999;
  st.students.forEach(s => {
    s.xp = Object.fromEntries(MODS.map(m => [m, 600]));
    s.prof = Object.fromEntries(MODS.map(m => [m, 0]));
    s.styleProf = Object.fromEntries(STYLES.map(x => [x.id, 0]));
    s.stress = 0;
  });
  const before = JSON.parse(JSON.stringify(st.students[0]));
  G.act('fullExam', '力学', 's1');
  const after = G.getState().students[0];
  const e = G.getState().lastExam.entries.find(x => x.sid === after.id);
  check(e.gain > 0, '考试没有涨知识 XP');
  check(e.profGain > 0, '考试没有涨模块熟练');
  check(e.styleGain > 0, '考试没有涨风格熟练');
  check(MODS.some(m => after.prof[m] > before.prof[m]), '考试模块熟练没有落到具体模块');
  const paperStyles = new Set(G.getState().lastExam.paper.filter(q => q.style).map(q => q.style));
  Object.keys(e.styleById || {}).forEach(id => check(paperStyles.has(id), '考试涨了本卷未出现风格：' + id));
}

/* 5. 亲和影响组合练习收益：好搭配 > 坏搭配 */
{
  const avgGain = (style, mod) => {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const st = reset(); boost(st, 600, 0, 0); st.money = 9999; st.stamina = 9;
      G.act('drill', mod, 's1', { mode: 'combo', style });
      sum += G.getState().students[0].prof[mod];
    }
    return sum / 12;
  };
  const good = avgGain('sym', '电磁学');   // 1.30
  const bad = avgGain('math', '光学');     // 0.90
  check(good > bad * 1.2, `亲和没影响收益：好 ${good.toFixed(1)} vs 坏 ${bad.toFixed(1)}`);
}

/* 6. 记忆与衰减：练过不掉、没练会掉、记忆等级越慢、8 周回退 */
{
  const st = reset(); boost(st, 600, 60, 50);
  st.students[0].weekPractice = { '力学': true };
  const before = st.students[0].prof['力学'];
  G.advance();
  const s = G.getState().students[0];
  check(s.drillCount['力学'] === 1, '练习后记忆计数没 +1：' + s.drillCount['力学']);
  check(Math.abs(s.prof['力学'] - before) < 1e-6, '练过的模块被衰减了');

  const st2 = reset(); boost(st2, 600, 60, 50);
  st2.students[0].drillCount['力学'] = 0;
  const p0 = st2.students[0].prof['力学'];
  G.advance();
  check(G.getState().students[0].prof['力学'] < p0, '没练的模块没有衰减');

  const decayAfter = (count) => {
    const stx = reset(); boost(stx, 600, 80, 50);
    stx.students[0].drillCount['力学'] = count;
    stx.weekPractice = {};
    const b = stx.students[0].prof['力学'];
    G.advance();
    return b - G.getState().students[0].prof['力学'];
  };
  check(decayAfter(6) < decayAfter(0), `记忆等级没有减慢衰减：Lv3 ${decayAfter(6).toFixed(2)} vs Lv0 ${decayAfter(0).toFixed(2)}`);

  const st3 = reset(); boost(st3, 600, 60, 50);
  st3.students[0].drillCount['力学'] = 6;
  for (let i = 0; i < 8; i++) G.advance();
  check(G.getState().students[0].drillCount['力学'] < 6, '8 周没练记忆计数没有回退');
}

/* 7. 知识地板：低熟练 4 周后开始遗忘，但不低于历史峰值 60% */
{
  const KD = C.KNOWLEDGE_DECAY;
  const peak = 1000;
  const floor = peak * KD.floorRatio;
  const st = reset(); boost(st, peak, 10, 50);
  const s0 = st.students[0];
  s0.lowProfWeeks = Object.fromEntries(MODS.map(m => [m, KD.weeksBefore - 1]));
  s0.peakXP = Object.fromEntries(MODS.map(m => [m, peak]));
  st.weekPractice = {};
  G.advance();
  const after1 = G.getState().students[0].xp['力学'];
  check(after1 < peak && after1 > floor, `低熟练没有触发知识遗忘或一次掉太多：${peak} → ${after1}`);
  // 逼近地板：不会跌破地板，也不会被地板反向抬高
  G.getState().students[0].xp['力学'] = floor + 3;
  G.getState().weekPractice = {};
  G.advance();
  const atFloor = G.getState().students[0].xp['力学'];
  check(atFloor === floor, `知识没有止于地板：${atFloor}，应为 ${floor}`);
  G.getState().weekPractice = {};
  G.advance();
  check(G.getState().students[0].xp['力学'] === floor, '知识在地板下继续下探：' + G.getState().students[0].xp['力学']);
}

/* 8. 风格解锁：初始 4 个，改革代际前进后解锁更多 */
{
  const st = reset();
  check(API.unlockedStyles().length === 4, '初始风格数不是 4：' + API.unlockedStyles().length);
  st.week = API.effectiveWeekOfGen(2);
  check(API.unlockedStyles().length === 5, '第 2 代没有解锁微元积分');
  st.coachList = [{ id: 'co1', name: '测试教练', level: 2, groupId: null, training: null, degraded: false }];
  st.week = API.effectiveWeekOfGen(4);
  check(API.unlockedStyles().length === 7, '第 4 代没有解锁全部风格');
}

/* 9. 存档迁移：v7 档补熟练/记忆/风格/改革字段，版本升到 8 */
{
  const st = reset(); boost(st, 600, 55, 40);
  const raw = JSON.parse(JSON.stringify(st));
  raw.v = 7;
  raw.students.forEach(s => {
    delete s.prof; delete s.drillCount; delete s.peakXP; delete s.lowProfWeeks;
    delete s.weeksSinceDrill; delete s.styleProf; delete s.weekPractice; delete s.weekStylePractice;
  });
  delete raw.reform;
  store.set('phys-coach-sim-v1', JSON.stringify(raw));
  const loaded = API.load();
  check(loaded && loaded.v === 9, '迁移后版本不是 9：' + (loaded && loaded.v));
  const s = loaded.students[0];
  check(s.prof && typeof s.prof['力学'] === 'number', '迁移没有补熟练度');
  check(s.styleProf && typeof s.styleProf.est === 'number', '迁移没有补风格熟练');
  check(loaded.reform && loaded.reform.generation === 1, '迁移没有补 reform');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 双指数 / 风格上限 / 亲和过滤 / 习题课4模式 / 记忆衰减 / 知识地板 / 风格解锁 / 存档迁移');
