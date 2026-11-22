// 学生事件 V1：弹窗、选项代价、技能门槛、效果与教练经验
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'help', 'events', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
let st = G.getState();
st.eventsEnabled = true;
st.money = 50000;
const stu = st.students[0];
st.events.pending = { id: 'family_issue', sid: stu.id, targetType: 'student', week: st.week };
sb.GameUI.render();
let html = els.get('app').innerHTML;
check(html.includes('event-overlay') && html.includes('家里出事'), '事件弹窗没有渲染');
check(html.includes('资助 ¥1,500'), '事件选项缺失');

const beforeMoney = st.money;
const beforeStress = stu.stress;
check(G.resolveEvent('aid') === true, '资助选项结算失败');
st = G.getState();
check(st.money === beforeMoney - 1500, '资助没有扣钱：' + st.money);
check(st.events.pending === null, '事件处理后没有清除');

/* 技能门槛选项：亲自疏导需要心理 2，且要扣体力 */
G.reset({ neutral: true });
st = G.getState();
st.eventsEnabled = true;
st.coach.level = 2; st.coach.points = 2; st.coach.skills.psych = 2;
st.events.pending = { id: 'insomnia', sid: st.students[0].id, targetType: 'student', week: st.week };
st.students[0].stress = 90;
st.groups.push({ id: 'g2', name: '2 组', stamina: 3 });
st.students[0].groupId = 'g1';
const g1Before = st.groups.find(g => g.id === 'g1').stamina;
const g2Before = st.groups.find(g => g.id === 'g2').stamina;
check(G.resolveEvent('psych') === true, '心理技能选项结算失败');
st = G.getState();
check(st.groups.find(g => g.id === 'g1').stamina === g1Before - 1, '没有扣目标学生所在组的体力');
check(st.groups.find(g => g.id === 'g2').stamina === g2Before, '误扣了其他组的体力');
check(st.coach.xp >= 10, '事件没有给教练经验：' + st.coach.xp);

html = els.get('app').innerHTML;
check(!html.includes('event-overlay'), '处理完事件后弹窗没有关闭');

/* XP 惩罚改为请假：休息一周 → 请假 1 周 */
G.reset({ neutral: true });
st = G.getState();
st.eventsEnabled = true;
st.events.pending = { id: 'insomnia', sid: st.students[0].id, targetType: 'student', week: st.week };
st.students[0].stress = 90;
check(G.resolveEvent('rest') === true, '休息一周结算失败');
check(G.getState().students[0].leave === 1, '休息一周没有设置请假状态');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 学生事件（弹窗 / 选项代价 / 技能门槛 / 教练经验 / 关闭）');
