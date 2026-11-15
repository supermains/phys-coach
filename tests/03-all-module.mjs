import fs from 'node:fs'; import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
function makeEnv(store = new Map()) {
  const els = new Map();
  const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(t,f){ this._handler=f; } };
  const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
  sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
  return { sandbox: sb, store, document };
}
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const env = makeEnv(); const G = env.sandbox.window.PhysCoach;

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const MODS = G.constants.MODULES;

/* 自习全模块 */
{
  G.reset();
  const st = G.getState();
  st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 300])); s.stress = 0; });
  const before = JSON.parse(JSON.stringify(G.getState()));
  const ok = G.act('self', '全模块', 's1');
  const after = G.getState();
  check(ok === true, '自习全模块执行失败');
  check(after.money === before.money, '自习不应花钱');
  check(after.groups[0].stamina === before.groups[0].stamina - 1, '自习全模块体力不对');
  const grown = MODS.filter(m => after.students[0].xp[m] > before.students[0].xp[m]);
  check(grown.length === 5, '自习全模块没有覆盖五科：' + grown.join('、'));
  check(after.students.every((s,i) => MODS.some(m => s.xp[m] > before.students[i].xp[m])), '自习全模块没有覆盖全队');
}

/* 散步时其他人按全模块自习 */
{
  G.reset();
  const before = JSON.parse(JSON.stringify(G.getState()));
  G.act('walk', '力学', 's1');
  const after = G.getState();
  check(after.students[0].stress < before.students[0].stress, '散步没降压');
  [1,2].forEach(i => {
    const grown = MODS.filter(m => after.students[i].xp[m] > before.students[i].xp[m]);
    check(grown.length === 5, `第${i}人顺带自习没有覆盖五科：` + grown.join('、'));
  });
}

/* 外培单模块时，其他人只自习该模块 */
{
  G.reset();
  const st = G.getState();
  st.students.forEach(s => { s.stress = 0; });
  st.money = 9000;
  st.ui.campDiff = 'C';
  const before = JSON.parse(JSON.stringify(G.getState()));
  G.act('camp', '光学', 's1');
  const after = G.getState();
  const grown = MODS.filter(m => after.students[1].xp[m] > before.students[1].xp[m]);
  check(grown.length === 1 && grown[0] === '光学', '外培时顺带自习串模块：' + grown.join('、'));
}

/* 价格缓慢回落：隔一周再买，应仍有残余热度（而不是回到原价） */
{
  G.reset();
  G.getState().money = 8000;
  const buy = () => {
    G.getState().stamina = 3;
    const b = G.getState().money;
    G.act('fullExam', '力学', 's1');
    return b - G.getState().money;
  };
  const p1 = buy();          // 热度 0 → 130
  const p2 = buy();          // 热度 1 → 159
  check(p1 === 130, '首次价格不对：' + p1);
  check(p2 > p1, '连续买卷没有涨价：' + p2);
  G.advance();               // 热度 2 → 1.3（只回落 35%）
  G.advance();               // 1.3 → 0.85
  const p3 = buy();          // 仍带热度，但不是满格
  check(p3 > p1, '热度被直接清零了：' + p3);
  check(p3 < p2 + 60, '热度回落不明显：' + p3);
}

/* 存档 */
{
  const G2 = makeEnv(env.store).sandbox.window.PhysCoach;
  check(JSON.stringify(G2.getState().heat) === JSON.stringify(G.getState().heat), '读档后热度不一致');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 自习全模块 / 散步全模块顺带 / 价格缓慢回落');
