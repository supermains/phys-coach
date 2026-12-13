// 方法论：关系点持续投入、学习加成、选拔下限、不可撤回
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

/* 学习方法论：每点 +0.1%，上限 +20% */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.schoolClass = 2;   // 方法论测试排除竞赛班学习倍率
  st.reputation = 500;
  G.invest('learn', 50);
  const base = C.GLOBAL_LEARN_MUL;
  check(Math.abs(C.learnMul() - base * 1.05) < 1e-9, '投 50 点学习加成不是 5%：' + C.learnMul());
  check(G.getState().reputation === 450, '投入没有扣关系点：' + G.getState().reputation);
  G.invest('learn', 500);   // 只能投到上限
  check(Math.abs(C.learnMul() - base * 1.20) < 1e-9, '学习加成没有封顶 20%：' + C.learnMul());
  check(G.getState().method.learn <= 200, '学习投入超过上限：' + G.getState().method.learn);
}

/* 选拔方法论：每点 +0.05 分位，上限 50 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.reputation = 5000;
  G.invest('select', 200);
  check(Math.abs(C.selectionQuantile() - 10) < 1e-9, '200 点不是 10 分位：' + C.selectionQuantile());
  G.invest('select', 5000);
  check(Math.abs(C.selectionQuantile() - 50) < 1e-9, '选拔没有封顶 50 分位：' + C.selectionQuantile());
}

/* 选拔下限作用到新生：q=40 时县档上限至少 A、XP 至少覆盖 40 分位 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.reputation = 5000;
  st.money = 999999;
  st.capacity = 12;
  G.invest('select', 800);   // q = 40
  check(Math.abs(C.selectionQuantile() - 40) < 1e-9, 'q 不是 40：' + C.selectionQuantile());
  G.recruitBatch([5, 0, 0, 0]);
  const recruits = G.getState().students.filter(s => s.sourceName);
  check(recruits.length === 5, '招生数量不对：' + recruits.length);
  const rank = { B: 1, A: 2, S: 3 };
  recruits.forEach(s => {
    const okCeil = C.MODULES.every(m => rank[s.ceil[m]] >= 2);
    check(okCeil, '上限没有保底到 A：' + s.name + ' ' + JSON.stringify(s.ceil));
    const floor = Math.round(C.SOURCE_TIERS[0].xp[0] + (C.SOURCE_TIERS[0].xp[1] - C.SOURCE_TIERS[0].xp[0]) * 40 / 100);
    const okXp = C.MODULES.every(m => s.xp[m] >= floor);
    check(okXp, '起步 XP 没有保底 ' + floor + '：' + s.name + ' ' + JSON.stringify(s.xp));
  });
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 方法论（学习 +0.1%/点·封顶 20% / 选拔 0.05 分位/点·封顶 50 / 新手下限）');
