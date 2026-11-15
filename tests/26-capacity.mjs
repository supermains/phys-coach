// 分组容量：初始 6 人，行政楼扩建 +2（上限 12），搬迁费 = 250 × 学生数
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
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

/* 初始容量 */
{
  G.reset({ neutral: true });
  check(G.getState().capacity === 6, '初始容量不是 6：' + G.getState().capacity);
  check(C.GROUP_CAP_BASE === 6 && C.GROUP_CAP_STEP === 2 && C.GROUP_CAP_MAX === 12, '容量常量不对');
}

/* 扩建：+2、费用 = 250 × 人数、封顶 12 */
{
  const st = G.getState();
  st.money = 50000;
  st.reputation = 999;
  const n = st.students.length;
  const before = st.money;
  G.classroom();
  check(G.getState().capacity === 8, '第一次扩建后不是 8：' + G.getState().capacity);
  check(before - G.getState().money === C.CLASSROOM_COST_PER_HEAD * n, '搬迁费不是 250×人数：' + (before - G.getState().money));
  G.classroom();
  check(G.getState().capacity === 10, '第二次扩建后不是 10');
  G.classroom();
  check(G.getState().capacity === 12, '第三次扩建后不是 12');
  const money = G.getState().money;
  G.classroom();
  check(G.getState().capacity === 12, '超过上限还在扩建');
  check(G.getState().money === money, '满级后还扣钱了');
}

/* 换组受容量限制 */
{
  G.reset({ neutral: true });
  G.recruit();                       // 助理教练 → 2 组
  const st = G.getState();
  check(st.groups.length === 2, '没有开出第二组');
  const g2 = st.groups[1].id;
  const g1 = st.groups[0].id;
  const a = st.students[0].id;
  st.stamina = 3;
  G.move(a, g2);
  check(G.getState().students.find(s => s.id === a).groupId === g2, '换到空组失败');
  // 把 g1 塞到容量上限
  const inG1 = G.getState().students.filter(s => s.groupId === g1).length;
  G.getState().capacity = inG1;
  const b = a;
  G.getState().students.find(s => s.id === b).weekActs = 0;
  G.move(b, g1);
  check(G.getState().students.find(s => s.id === b).groupId === g2, '坐满的组还能进人');
}

/* 招生：教室坐满时多出来的人不能入学 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  const before = st.students.length;
  st.capacity = before;            // 所有学生挤在 1 组，正好坐满
  st.week = 24;                    // advance 后进入 7 月招生回合（advance 后触发）
  G.advance();
  G.autoRecruit();
  check(G.getState().students.length === before, '坐满时还招进了人：' + G.getState().students.length + '/' + before);
  const log = G.getState().log.map(x => x.text).join(' ');
  check(/坐满|没能入学/.test(log), '日志没有提示教室坐满');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 分组容量（初始 6 / 扩建 +2 / 费用随人数 / 换组限制 / 招生坐满）');
