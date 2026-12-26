// 招生：每年 7 月上半月招收 6~8 名初三新生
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
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });
const killContests = () => ['1:city','1:prov','1:nation','2:city','2:prov','2:nation','3:city','3:prov','3:nation'].forEach(k => { G.getState().contests[k] = { done: true, results: [] }; });

G.reset({ neutral: false });
killContests();
const before = G.getState().students.length;
check(before >= 4 && before <= 5, '初始不是 4~5 人：' + before);

// 教室容量：先扩建到 12，确保招生不被座位卡住（容量本身由 26-capacity 测）
G.getState().capacity = 12;
G.getState().money = 50000;
G.getState().reputation = 999;
for (let i = 0; i < 32; i++) { calm(); G.advance(); }
G.autoRecruit();   // 7 月招生季：自动招满（县 4 档 = 4 人）
const st = G.getState();
check(st.week === 33, '推进 32 回合后不是第 33 回合：' + st.week);
const added = st.students.length - before;
check(added >= 4 && added <= 8, `招生人数不是 4~8：${added}`);

const names = st.students.map(s => s.name);
check(new Set(names).size === names.length, '招生后出现重名');

const recruits = st.students.filter(s => s.joinWeek === 33);
check(recruits.length === added, '新生的 joinWeek 不是 33');
check(recruits.every(s => G.grade(s.id) === '初三'), '新生入学不是初三：' + recruits.map(s => G.grade(s.id)).join('/'));

// 一年后升高一（第二学年 9 月第1回合）
for (let i = 0; i < 32; i++) { calm(); G.advance(); }
const after = G.getState();
const recruits2 = after.students.filter(s => s.joinWeek === 33);
check(recruits2.every(s => G.grade(s.id) === '高一'), '新生一年后不是高一：' + recruits2.map(s => G.grade(s.id)).join('/'));

// 老生同步升年级
const old = after.students.filter(s => (s.joinWeek || 1) === 1);
check(old.every(s => G.grade(s.id) === '高二'), '老生在第 65 回合不是高二：' + old.map(s => G.grade(s.id)).join('/'));

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 招生（4~5 人 / 初三入学 / 年级独立推进）');
