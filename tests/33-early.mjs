// 早培制度（可选、两档）：开启、扣费、入校年级、比赛资格
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data','engine','ui','main'].map(f => fs.readFileSync(new URL('../js/'+f+'.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
check(C.EARLY_TIERS.length === 3, '早培档位不是 3 档：' + C.EARLY_TIERS.length);
check(G.getState().earlyLevel === 0, '默认应关闭早培');
G.getState().money = 1000000;
G.getState().reputation = 10000;
check(G.upgradeEarly() === true, '开启早培失败');
check(G.getState().earlyLevel === 1, '开启后等级应为 1：' + G.getState().earlyLevel);
check(G.getState().money === 1000000 - C.EARLY_TIERS[1].money, '扣钱不对');
check(G.getState().reputation === 10000 - C.EARLY_TIERS[1].rep, '扣关系点不对');

G.getState().capacity = 12;
G.recruitBatch([4, 0, 0, 0]);
const early = G.getState().students.filter(s => s.sourceName);
check(early.length === 4, '招生数量不对：' + early.length);
early.forEach(s => {
  check(s.gradeStart === G.getState().week + C.EARLY_TIERS[1].offset, '入校年级起点不对：' + s.gradeStart);
  check(G.grade(s.id) === '初三', '档 1 应为初三：' + G.grade(s.id));
  check(s.earlyTrained === true, '早培学生应带 earlyTrained 标记');
});

// 档 2：初二
check(G.upgradeEarly() === true, '升级到档 2 失败');
check(G.getState().earlyLevel === 2, '等级应为 2');
G.recruitBatch([3, 0, 0, 0]);
const juniors = G.getState().students.filter(s => s.sourceName && s.entryGrade === '初二');
check(juniors.length === 3, '初二入校学生数量不对：' + juniors.length);
juniors.forEach(s => check(G.grade(s.id) === '初二', '档 2 应为初二：' + G.grade(s.id)));

// 比赛只收高一及以上
G.getState().students.forEach(s => { s.xp = { 力学: 700, 电磁学: 700, 热学: 700, 光学: 700, 近代物理: 700 }; s.stress = 0; s.sick = false; });
G.getState().week = 4;
G.advance(); G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });
G.advance();
const city = G.getState().contests['1:city'];
check(city && city.done, '市预赛没举行');
const ids = (city.results || []).map(r => r.sid);
early.forEach(s => check(!ids.includes(s.id), '初三学生不该参加市预赛：' + s.name));

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 早培制度（可选 / 两档 / 扣费 / 入校年级 / 比赛资格）');
