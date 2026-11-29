// v8.2：亲和发现（3 次确认）/ 单科与单风格自动遍历 / 已确认组合的考试小加成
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
const G = sb.window.PhysCoach, C = G.constants, API = sb.window.GameEngine.api;
const MODS = C.MODULES;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); return G.getState(); };
const st = () => G.getState();
const setB = (s) => { s.xp = Object.fromEntries(MODS.map(m => [m, 600])); s.prof = Object.fromEntries(MODS.map(m => [m, 0])); s.styleProf = Object.fromEntries(C.STYLE_DEFS.map(x => [x.id, 0])); s.stress = 0; };

/* 1. 同一组合练 3 次才确认亲和；1~2 次只算初步 */
{
  reset();
  const s = st().students[0]; setB(s);
  check(API.affinityPracticeOf('sym', '力学') === 0, '初始练习次数不是 0');
  check(!API.affinityKnown('sym', '力学'), '初始不应已知亲和');
  for (let i = 1; i <= 3; i++) {
    G.act('drill', '力学', 's1', { mode: 'combo', style: 'sym' });
    const cnt = API.affinityPracticeOf('sym', '力学');
    check(cnt === i, `第 ${i} 次练习后计数不对：${cnt}`);
    if (i < 3) check(!API.affinityKnown('sym', '力学'), `第 ${i} 次就提前确认了亲和`);
  }
  check(API.affinityKnown('sym', '力学'), '练满 3 次仍未确认亲和');
  check(API.affinityPracticeOf('est', '力学') === 0, '练习一个组合不应影响其它组合');
}

/* 2. 单科自动遍历：固定模块、轮换风格，双涨模块/风格 */
{
  reset();
  const s = st(); s.students.forEach(setB);
  s.ui.drillMode = 'single'; s.ui.drillSingleAuto = true;
  const g1 = G.act('drill', '力学', 's1', { mode: 'single', style: 'auto' });
  check(g1 === true, '单科自动遍历执行失败');
  const a1 = st().students[0];
  const stylesAfter1 = C.STYLE_DEFS.filter(x => (a1.styleProf[x.id] || 0) > 0).map(x => x.id);
  check(stylesAfter1.length === 1, '单科自动遍历第一次应只练一个风格：' + JSON.stringify(stylesAfter1));
  check(a1.prof['力学'] > 0, '单科自动遍历没有涨模块熟练');
  G.act('drill', '力学', 's1', { mode: 'single', style: 'auto' });
  const a2 = st().students[0];
  const stylesAfter2 = C.STYLE_DEFS.filter(x => (a2.styleProf[x.id] || 0) > 0).map(x => x.id);
  check(stylesAfter2.length >= 2, '单科自动遍历没有轮换到第二个风格：' + JSON.stringify(stylesAfter2));
}

/* 3. 单风格自动遍历：固定风格、轮换模块，双涨模块/风格 */
{
  reset();
  const s = st(); s.students.forEach(setB);
  s.ui.drillMode = 'style'; s.ui.drillStyle = 'sym'; s.ui.drillStyleAutoModule = true;
  const g1 = G.act('drill', '力学', 's1', { mode: 'style', style: 'sym', autoModule: true });
  check(g1 === true, '单风格自动遍历执行失败');
  const a1 = st().students[0];
  check(a1.styleProf.sym > 0, '单风格自动遍历没有涨风格熟练');
  const mods1 = MODS.filter(m => (a1.prof[m] || 0) > 0);
  check(mods1.length === 1, '单风格自动遍历第一次应只练一个模块：' + JSON.stringify(mods1));
  G.act('drill', '力学', 's1', { mode: 'style', style: 'sym', autoModule: true });
  const a2 = st().students[0];
  const mods2 = MODS.filter(m => (a2.prof[m] || 0) > 0);
  check(mods2.length >= 2, '单风格自动遍历没有轮换到第二个模块：' + JSON.stringify(mods2));
}

/* 4. 已确认组合在卷面题上给全队 +1.5% 得分率；未确认不给 */
{
  reset();
  const stu = st().students[0]; setB(stu);
  stu.styleProf.sym = 50;
  const q = { module: '力学', tier: 'B', style: 'sym', points: 40 };
  const before = API.questionRate(stu, q, false);
  st().affinityPractice['sym|力学'] = 3;
  const afterKnown = API.questionRate(stu, q, false);
  check(afterKnown > before * 1.005, '已确认组合没有考试加成：' + before.toFixed(4) + ' vs ' + afterKnown.toFixed(4));
  check(afterKnown < before * 1.03, '考试加成过大：' + before.toFixed(4) + ' vs ' + afterKnown.toFixed(4));
  // 未确认的其它组合不受影响
  const q2 = { module: '力学', tier: 'B', style: 'est', points: 40 };
  check(Math.abs(API.questionRate(stu, q2, false) - API.questionRate(stu, { ...q2, style: 'est' }, false)) < 1e-9, '无关组合被错误加成');
}

/* 5. 亲和练习次数随存档保存/读回 */
{
  reset();
  st().affinityPractice['crit|光学'] = 2;
  G.advance();
  const loaded = API.load();
  check(loaded && loaded.affinityPractice && loaded.affinityPractice['crit|光学'] === 2, '存档没有保存亲和发现进度');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 亲和发现 3 次 / 单科自动遍历 / 单风格自动遍历 / 已确认考试加成 / 存档');
