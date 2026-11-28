// 分组与助理教练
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

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const C = G.constants;
const MODS = C.MODULES;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const points = st => st.students.reduce((n,s)=>n+MODS.reduce((k,m)=>{
  const xp = s.xp[m]; let i=0; C.TIER_XP.forEach((t,j)=>{ if(xp>=t)i=j; }); return k+i+1;
},0),0);

/* 初始：一组、3 体力 */
{
  G.reset();
  const st = G.getState();
  check(st.groups.length === 1, '初始分组数不是 1：' + st.groups.length);
  check(st.stamina === 3, '初始体力不是 3');
  check(st.students.every(s => s.groupId === st.groups[0].id), '学生没有默认分到 1 组');
}

/* 招募：扣奖金、加组、加薪 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const st = G.getState();
  check(st.groups.length === 2, '招募后分组数不是 2');
  check(st.money === 5000 - C.ASSIST_COSTS[1], '招募扣款不对：' + st.money);
  check(st.groups[1].stamina === 3, '新分组没有 3 点体力');
  check(st.coaches === 1, '教练计数不对');

  const before = st.money;
  const income = G.constants.BASE_INCOME + G.constants.INCOME_PER_POINT * points(st) + G.constants.newbieSubsidy(st);
  G.advance();
  const salary = G.constants.ASSIST_SALARIES[G.getState().groups.length - 1];
  check(G.getState().money === before + income - (100 * st.students.length + salary), '周结算没有扣助理薪资：' + G.getState().money);
}

/* 体力按组独立，互不影响 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const [g1, g2] = G.getState().groups;
  G.move('s1', g2.id);
  G.switchGroup(g2.id);
  const st = G.getState();
  check(st.students.find(s => s.id === 's1').groupId === g2.id, '换组没生效');
  check(st.stamina === 3, '切组后体力不是 3');

  G.act('self', '力学', 's1');
  const after = G.getState();
  check(after.groups.find(g => g.id === g2.id).stamina === 2, '2 组体力没扣');
  check(after.groups.find(g => g.id === g1.id).stamina === 3, '1 组体力被误扣');

  G.advance();
  check(G.getState().groups.every(g => g.stamina === G.constants.groupStaminaMax(g)), '周结算没有把各组体力回满');
}

/* 考试只算本组 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1];
  G.move('s1', g2.id);
  G.switchGroup(g2.id);
  G.getState().money = 5000;
  G.act('fullExam', '力学', 's1');
  const st = G.getState();
  check(st.lastExam.entries.length === 1, '分组后考试没有只算本组：' + st.lastExam.entries.length);
  check(st.lastExam.entries[0].name === st.students[0].name, '考试名单不对');
}

/* 最多 MAX_GROUPS（=6）组；经费不够不能招 */
{
  G.reset();
  const MAX = G.constants.MAX_GROUPS;
  check(MAX === 6, 'MAX_GROUPS 不是 6：' + MAX);
  G.getState().money = 500000;   // 给足经费，招满 6 组
  for (let i = 1; i < MAX; i++) G.recruit();
  check(G.getState().groups.length === MAX, `没有扩到 ${MAX} 组：` + G.getState().groups.length);
  const moneyBefore = G.getState().money;
  G.recruit();   // 第 7 次：应被「最多 6 个组」拦下
  check(G.getState().groups.length === MAX, `超过 ${MAX} 组没有被拦住`);
  check(G.getState().money === moneyBefore, '第 7 次被拒后仍被扣钱');

  G.reset();
  G.getState().money = 500;
  G.recruit();
  check(G.getState().groups.length === 1, '经费不足仍招募成功');
  check(G.getState().money === 500, '经费不足时被扣钱');
}

/* 空组：行动被拒绝 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1];
  G.switchGroup(g2.id);
  check(G.getState().stamina === 3, '空组体力不对');
  const ok = G.act('self', '力学', 's1');
  check(ok === false, '空组仍能安排行动');
}

/* 存档往返保留分组 */
{
  G.reset();
  G.getState().money = 5000;
  G.recruit();
  const g2 = G.getState().groups[1];
  G.move('s2', g2.id);
  G.switchGroup(g2.id);

  const code2 = code;
  const els2 = new Map();
  const doc2 = { getElementById(id){ if(!els2.has(id)) els2.set(id,{innerHTML:'',textContent:'',style:{}}); return els2.get(id); }, addEventListener(){} };
  const sb2 = { document: doc2, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
  sb2.window=sb2; sb2.globalThis=sb2; vm.createContext(sb2); vm.runInContext(code2, sb2);
  const st2 = sb2.window.PhysCoach.getState();
  check(st2.groups.length === 2, '读档后分组丢失');
  check(st2.groups[1].stamina === G.getState().groups[1].stamina, '读档后分组体力丢失');
  check(st2.students.find(s => s.id === 's2').groupId === st2.groups[1].id, '读档后分组归属丢失');
  check(st2.ui.groupId === 'g1', '读档后 UI 选择应重置为第一组');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 分组 / 助理教练 / 独立体力 / 薪资 / 存档');
