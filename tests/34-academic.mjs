// 课内考试：750 分制、班级平均、惩罚、决赛免考
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data','engine','ui','main'].map(f => fs.readFileSync(new URL('../js/'+f+'.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const MODS = G.constants.MODULES;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
const st = G.getState();
const strong = st.students[0];
const weak = st.students[1] || st.students[0];
fromStrong(strong);
fromWeak(weak);
function fromStrong(s) {
  MODS.forEach(m => { s.apt[m] = 1.5; });
  s.disposition = 0.3; s.diligence = 0.8; s.stress = 0; s.sick = false;
}
function fromWeak(s) {
  MODS.forEach(m => { s.apt[m] = 0.95; });
  s.disposition = 1.9; s.diligence = 0; s.stress = 90; s.sick = false;
}
st.week = 9;   // 11 月上半月
const before = new Map(st.students.map(s => [s.id, { stress: s.stress, disp: s.disposition }]));
G.advance();
const ac = G.getState().lastAcademic;
check(ac, '第 9 回合没有进行课内考试');
check(ac.avg > 500 && ac.avg < 750, '平均分异常：' + ac.avg);
check(ac.entries.every(e => e.exempt || (e.score >= 500 && e.score <= 760)), '分数超出范围');
ac.entries.forEach(e => {
  if (e.exempt) return;
  const s = G.getState().students.find(x => x.id === e.sid);
  const b = before.get(e.sid);
  if (e.delta < -60) {
    check(s.academicWeeks === 2 && s.academicMul <= 0.9, `落后学生没有重惩罚：${e.name} ${e.delta}`);
    check(s.stress > b.stress, `落后学生没有加压力：${e.name}`);
  } else if (e.delta < -30) {
    check(s.academicWeeks === 2, `偏低学生没有学业惩罚：${e.name} ${e.delta}`);
  } else {
    check(s.academicWeeks === 0, `正常学生不该有惩罚：${e.name} ${e.delta}`);
  }
});

// 11 月决赛选手免考
G.reset({ neutral: true });
const st2 = G.getState();
st2.week = 9;
const finalist = st2.students[0];
st2.contests['1:prov'] = { done: true, qualifiedIds: [finalist.id], teamIds: [], passedIds: [] };
G.advance();
const ac2 = G.getState().lastAcademic;
check(ac2, '第二次课内考试没有进行');
const en = ac2.entries.find(e => e.sid === finalist.id);
check(en && en.exempt === true, '决赛选手 11 月没有免考');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 课内考试（750 分制 / 班级平均 / 低分惩罚 / 决赛免考）');
