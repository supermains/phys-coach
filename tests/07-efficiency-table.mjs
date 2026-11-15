import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
function env() {
  const store = new Map(); const els = new Map();
  const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
  const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
  sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
  return sb.window.PhysCoach;
}
const G = env();

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const MODS = G.constants.MODULES;
const tiers = [['D',0],['C',150],['B',350],['A',600]];

function totalXP(st) { return st.students.reduce((n,s)=>n+MODS.reduce((k,m)=>k+s.xp[m],0),0); }

function measure(actId, tierVal, diff) {
  const runs = 25; let xpSum = 0, staSum = 0;
  for (let i=0;i<runs;i++) {
    G.reset();
    const st = G.getState();
    st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m=>[m,tierVal])); s.stress = 0; });
    st.money = 99999; st.stamina = 3;
    if (diff) st.ui.diff = diff;
    const before = totalXP(st);
    G.act(actId, '力学', 's1');
    const after = G.getState();
    xpSum += totalXP(after) - before;
    staSum += 3 - after.stamina;
  }
  return xpSum / runs / (staSum / runs || 1);
}

const rows = [];
for (const [name, v] of tiers) {
  const cls = measure('class', v);
  const self = measure('self', v);
  const camp = measure('camp', v);
  const exams = ['prelim','semi','final'].map(d => ({ d, xp: measure('fullExam', v, d) }));
  const best = exams.sort((a,b)=>b.xp-a.xp)[0];
  rows.push({ name, cls: cls.toFixed(0), self: self.toFixed(0), camp: camp.toFixed(0), exam: best.xp.toFixed(0), examDiff: best.d });
}
console.table(rows);
