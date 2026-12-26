// 学生历年成绩：比赛后写入个人 contestLog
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
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

G.reset({ neutral: true });
G.getState().students.forEach(s => { s.xp = { 力学: 700, 电磁学: 700, 热学: 700, 光学: 700, 近代物理: 700 }; });
for (let i = 0; i < 8; i++) { calm(); G.advance(); }   // → 第9回合
calm(); G.advance();   // 市预赛结算 → 第10回合
calm(); G.advance();   // → 第11回合
calm(); G.advance();   // 省复赛结算 → 第12回合
const st = G.getState();
const withLog = st.students.filter(s => (s.contestLog || []).length >= 2);
check(withLog.length > 0, '没有任何学生记录到两场以上比赛');
withLog.slice(0, 1).forEach(s => {
  const log = s.contestLog;
  check(log.every(l => typeof l.total === 'number'), '战绩缺少总分');
  check(log.some(l => l.id === 'city'), '战绩缺少市预赛');
  check(log.some(l => l.id === 'prov'), '战绩缺少省复赛');
  const prov = log.find(l => l.id === 'prov');
  check(prov.rank > 0, '省复赛战绩没有排名');
  check(prov.award === '一等' || prov.award === '二等' || prov.award === null, '奖项字段异常：' + prov.award);
});

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 历年成绩（写入 / 赛事种类 / 排名与奖项）');
