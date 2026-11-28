// 效率表：打印各等级下每种行动“每点体力收益”（调平衡用），并断言基本单调方向
import fs from 'node:fs';
import vm from 'node:vm';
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
const TIER_XP = G.constants.TIER_XP;
// 用真实等级门槛（0 / 240 / 600 / 1200），不要用估算值，否则 C 档其实还是 D 级
const tiers = [['D', TIER_XP[0]], ['C', TIER_XP[1]], ['B', TIER_XP[2]], ['A', TIER_XP[3]]];
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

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

const raw = [];
for (const [name, v] of tiers) {
  const cls = measure('class', v);
  const self = measure('self', v);
  const camp = measure('camp', v);
  const exams = ['prelim','semi','final'].map(d => ({ d, xp: measure('fullExam', v, d) }));
  const best = exams.sort((a,b)=>b.xp-a.xp)[0];
  raw.push({ name, cls, self, camp, exam: best.xp, examDiff: best.d });
}
const rows = raw.map(r => ({ name:r.name, cls:r.cls.toFixed(0), self:r.self.toFixed(0), camp:r.camp.toFixed(0), exam:r.exam.toFixed(0), examDiff:r.examDiff }));
console.table(rows);

// 1) 所有数值有限且非负
raw.forEach(r => {
  ['cls','self','camp','exam'].forEach(k => {
    check(Number.isFinite(r[k]) && r[k] >= 0, `${r.name} 的 ${k} 效率不是有限非负数：${r[k]}`);
  });
  check(['D','C','B','A'].includes(r.name), '等级标签异常：' + r.name);
  check(['prelim','semi','final'].includes(r.examDiff), `${r.name} 的最佳考试难度异常：${r.examDiff}`);
});
// 2) 自习：收益随等级上升（levelGain 递增）
const selfs = Object.fromEntries(raw.map(r => [r.name, r.self]));
check(selfs.D < selfs.C && selfs.C < selfs.B && selfs.B < selfs.A, `自习效率没有随等级上升：${JSON.stringify(selfs)}`);
// 3) 统一上课：学生越强收益越低（levelFactor 递减）——A 级应明显低于 D 级
const clss = Object.fromEntries(raw.map(r => [r.name, r.cls]));
check(clss.A < clss.D * 0.95, `上课效率没有随等级衰减：D ${clss.D.toFixed(0)} A ${clss.A.toFixed(0)}`);
// 4) 固定 C 档外培：高等级离该难度太远，每体力收益应低于 D 级
const camps = Object.fromEntries(raw.map(r => [r.name, r.camp]));
check(camps.D > camps.A, `外培效率在固定难度下方向异常：D ${camps.D.toFixed(0)} A ${camps.A.toFixed(0)}`);
check(camps.A < camps.C, `外培效率没有随等级偏离 C 档而下降：C ${camps.C.toFixed(0)} A ${camps.A.toFixed(0)}`);
// 5) 考试：等级越高得分越高 -> 转化 XP 越多
const exams = Object.fromEntries(raw.map(r => [r.name, r.exam]));
check(exams.A > exams.D, `考试收益没有随等级上升：D ${exams.D.toFixed(0)} A ${exams.A.toFixed(0)}`);

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 效率表（数值有限非负 / 自习递增 / 上课递减 / 外培方向 / 考试递增）');
