// 正式比赛：两学年各三轮，逐级晋级；高一落榜不退役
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
const C = G.constants;
const MODS = C.MODULES;
// 这个测试只验证“预赛→复赛→决赛”的晋级链路，不验证平衡；
// 把赛场调回弱场，避免 A 级学生在强赛场下拿不到省一导致测试随难度漂移。
C.CONTEST_FIELDS.prov.elite.mean = 120;
C.CONTEST_FIELDS.nation.mean = 87;
C.CONTEST_FIELDS.nation.sd = 17.7;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

G.reset({ neutral: true });
G.getState().money = 50000;
const startN = G.getState().students.length;
G.getState().students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 720])); s.stress = 0; });

for (let i = 0; i < 18; i++) { calm(); G.advance(); }
const y1 = G.getState();
check(y1.contests['1:city'] && y1.contests['1:city'].done, '第一学年市预赛没举行');
check(y1.contests['1:prov'] && y1.contests['1:prov'].done, '第一学年省复赛没举行');
check(y1.contests['1:nation'] && y1.contests['1:nation'].done, '第一学年全国决赛没举行');
check(y1.students.length === startN, '高一阶段出现了退役：' + y1.students.length + '/' + startN);

for (let i = 18; i < 40; i++) { calm(); G.advance(); }
const st = G.getState();

check(st.contests['2:city'] && st.contests['2:city'].done, '第二学年市预赛没举行');
check(st.contests['2:prov'] && st.contests['2:prov'].done, '第二学年省复赛没举行');

const prov1 = st.contests['1:prov'];
check((prov1.awards['一等'] || []).length > 0, '第一学年省赛没有一等奖');
check(prov1.qualifiedIds.every(id => prov1.results.some(r => r.sid === id && r.award === '一等')), '晋级的不是一等奖');
const nat1 = st.contests['1:nation'];
check(nat1.results.every(r => prov1.qualifiedIds.includes(r.sid)), '有人越级参加全国决赛');

// 第二学年开始后才会退役
check(st.students.length <= 16, '学生数异常：' + st.students.length);

check(st.money > 50000, '比赛奖励没有到账：' + st.money);

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 两学年比赛（预赛→复赛→决赛 / 高一不退役 / 奖励）');
