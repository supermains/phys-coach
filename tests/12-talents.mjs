// 天赋系统：开局、效果、散步消除、外培获得、压力/病假刷新
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
// 天赋/压力/暴击都依赖随机；注入固定种子随机避免偶发失败（参考 tools/sim.mjs）
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const SEED = 20260101;   // 固定种子：整份测试的随机序列可复现
const M = Object.create(Math);
M.random = mulberry32(SEED);
const sb = { document, Math: M, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const T = G.constants.TALENTS;
const MODS = G.constants.MODULES;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const avg = a => a.reduce((x,y)=>x+y,0)/a.length;

const reset = () => { const r = G.reset; G.reset(); };
const neutral = () => { G.reset({ neutral: true }); };
const setTalents = (id, list) => { G.getState().students.find(s => s.id === id).talents = list.slice(); };
const studyGain = (id, mod = '力学', stress = 0) => {
  G.getState().students.forEach(s => { s.stress = 0; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); });
  G.getState().students.find(s => s.id === id).stress = stress;
  const st = G.getState();
  const b = st.students.find(s => s.id === id).xp[mod];
  G.act('self', mod, id);
  return G.getState().students.find(s => s.id === id).xp[mod] - b;
};

/* 开局 2~3 条天赋 */
{
  G.reset();  // 非中性：会随机生成天赋
  const st = G.getState();
  check(st.students.every(s => Array.isArray(s.talents)), '学生没有天赋数组');
  check(st.students.every(s => s.talents.length >= 2 && s.talents.length <= 3), '开局天赋数不是 2~3：' + st.students.map(s => s.talents.length).join('/'));
  check(st.students.every(s => new Set(s.talents).size === s.talents.length), '天赋有重复');
  check(st.students.every(s => s.talents.every(id => T[id])), '出现未定义的天赋');
  check(st.students.every(s => s.talents.some(id => T[id].good)), '开局缺少正面天赋');
  check(st.students.every(s => s.talents.some(id => !T[id].good)), '开局缺少负面天赋');
}

/* 天赋表齐全 */
{
  check(Object.keys(T).length === 9, '天赋数量不是 9');
  const cats = new Set(Object.values(T).map(t => t.cat));
  check(['A','B','C'].every(c => cats.has(c)), '缺少某个类别');
}

/* 归纳领域大神 +15% */
{
  const run = (talents) => {
    const arr = [];
    for (let i = 0; i < 100; i++) { neutral(); setTalents('s1', talents); arr.push(studyGain('s1')); }
    return avg(arr);
  };
  const base = run([]);
  const genius = run(['genius']);
  check(genius > base * 1.08, `归纳大神没生效：${base.toFixed(1)} vs ${genius.toFixed(1)}`);
}

/* 熬夜：压力 +25% */
{
  const stressGain = (talents) => {
    const arr = [];
    for (let i = 0; i < 100; i++) {
      neutral(); setTalents('s1', talents);
      G.getState().students.forEach(s => { s.stress = 0; });
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].stress);
    }
    return avg(arr);
  };
  const base = stressGain([]);
  const owl = stressGain(['night_owl']);
  check(owl > base * 1.12, `熬夜没加压：${base.toFixed(1)} vs ${owl.toFixed(1)}`);
}

/* 乐天派 / 抑郁倾向：随压力切换 */
{
  const gainAt = (talents, stress) => {
    const arr = [];
    for (let i = 0; i < 100; i++) {
      neutral(); setTalents('s1', talents);
      arr.push(studyGain('s1', '力学', stress));
    }
    return avg(arr);
  };
  const normalLow = gainAt([], 20), optLow = gainAt(['optimist'], 20);
  check(optLow > normalLow * 1.03, `乐天派在低压力没有加成：${normalLow.toFixed(1)} vs ${optLow.toFixed(1)}`);

  const normalHigh = gainAt([], 65), depHigh = gainAt(['depression'], 65);
  check(depHigh < normalHigh * 0.97, `抑郁在高压力没有惩罚：${normalHigh.toFixed(1)} vs ${depHigh.toFixed(1)}`);
}

/* 抗压狂魔：高压时压力增幅降低 */
{
  const stressAt = (talents) => {
    const arr = [];
    for (let i = 0; i < 100; i++) {
      neutral(); setTalents('s1', talents);
      G.getState().students.forEach(s => { s.stress = 65; });
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].stress - 65);
    }
    return avg(arr);
  };
  const a = stressAt([]), b = stressAt(['tough']);
  check(b < a * 0.97, `抗压狂魔没减少压力增幅：${a.toFixed(1)} vs ${b.toFixed(1)}`);
}

/* 怯场者：考试成绩下降 */
{
  const scoreOf = (talents) => {
    const arr = [];
    for (let i = 0; i < 100; i++) {
      neutral(); setTalents('s1', talents);
      const st = G.getState();
      st.money = 9000;
      st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 350])); s.stress = 0; });
      G.act('fullExam', '力学', 's1');
      arr.push(G.getState().lastExam.entries.find(e => e.name === st.students[0].name).total);
    }
    return avg(arr);
  };
  const a = scoreOf([]), b = scoreOf(['stage_fright']);
  check(b < a * 0.99, `怯场者没降分：${a.toFixed(1)} vs ${b.toFixed(1)}`);
}

/* 散步可以消除负面天赋 */
{
  neutral();
  setTalents('s1', ['night_owl', 'daiyu', 'mental_math', 'stage_fright']);
  let removed = 0;
  for (let i = 0; i < 40 && G.getState().students[0].talents.length > 0; i++) {
    G.getState().stamina = 3; G.getState().money = 9000;
    const before = G.getState().students[0].talents.length;
    G.act('walk', '力学', 's1');
    if (G.getState().students[0].talents.length < before) removed++;
  }
  check(removed === 4, `散步没有把 4 条负面全部消掉，只消了 ${removed} 条`);
}

/* 外培可以刷出正面天赋 */
{
  let gained = 0;
  for (let i = 0; i < 30; i++) {
    neutral();
    G.getState().money = 9000;
    G.act('camp', '力学', 's1');
    if (G.getState().students[0].talents.some(id => T[id].good)) gained++;
  }
  check(gained > 0, '外培没有刷出任何正面天赋');
}

/* 高于 85 压力进入新周：小概率刷 A/B 类负面 */
{
  let added = 0;
  for (let t = 0; t < 12; t++) {
    neutral();
    G.getState().students.forEach(s => { s.talents = []; s.stress = 90; });
    G.advance();
    added += G.getState().students.filter(s => s.talents.some(id => !T[id].good && ['A','B'].includes(T[id].cat))).length;
  }
  check(added > 0, '高压力进入新周从未刷出负面天赋');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 天赋开局 / 效果 / 散步消除 / 外培获得 / 高压刷新');
