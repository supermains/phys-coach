// 潜力上限：触顶后学习收益打折，预览同步，随机分配至少一个 A+
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const MODS = G.constants.MODULES;
const TIER_XP = G.constants.TIER_XP;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const avg = a => a.reduce((x,y)=>x+y,0)/a.length;

/* 中性重置：上限全 S，等价于没有上限 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  check(st.students.every(s => MODS.every(m => s.ceil[m] === 'S')), '中性模式上限不是 S');
}

/* 随机开局：五科都有上限，且至少一个 A/S */
{
  for (let i = 0; i < 20; i++) {
    G.reset();
    const st = G.getState();
    if (!st.students.every(s => MODS.every(m => ['B','A','S'].includes(s.ceil[m])))) { fail.push('上限取值非法'); break; }
    if (!st.students.every(s => MODS.some(m => s.ceil[m] === 'A' || s.ceil[m] === 'S'))) { fail.push('有学生没有任何 A+ 上限'); break; }
  }
}

/* 触顶后收益明显下降 */
{
  const gain = (ceil, xpStart) => {
    const arr = [];
    for (let i = 0; i < 20; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.students.forEach(s => { s.stress = 0; s.talents = []; s.ceil = Object.fromEntries(MODS.map(m => [m, 'S'])); });
      st.students[0].ceil['力学'] = ceil;
      st.students[0].xp['力学'] = xpStart;
      const b = st.students[0].xp['力学'];
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return avg(arr);
  };
  const C_LINE = TIER_XP[1];
  const below = gain('C', 0);      // 未触顶
  const atCap = gain('C', C_LINE); // 已到 C 线
  const noCap = gain('S', C_LINE); // 没上限
  check(atCap < below * 0.75, `触顶后收益没有下降：${below.toFixed(1)} vs ${atCap.toFixed(1)}`);
  check(atCap < noCap * 0.6, `触顶与不触顶差距不够：${noCap.toFixed(1)} vs ${atCap.toFixed(1)}`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 潜力上限（中性全 S / 保底 A+ / 触顶打折）');
