// 主教练成长：经验/等级/技能点、技能效果、重置与冷却
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
let st = G.getState();
st.schoolClass = 2;
check(st.coach && st.coach.level === 1 && st.coach.xp === 0, '初始教练状态不对');
G.gainCoachXp(300);
st = G.getState();
check(st.coach.level === 2 && st.coach.points === 1, '300 经验没有升到 Lv2 / 1 点：' + JSON.stringify(st.coach));

const stu = st.students[0];
const before = C.estimateStudyGain(C.ACTS.class, stu, '力学');
check(G.allocateCoachSkill('teaching') === true, '教学加点失败');
const after = C.estimateStudyGain(C.ACTS.class, stu, '力学');
check(G.coachSkill('teaching') === 1, '教学点没有生效');
check(after > before * 1.02, `教学加成不可见：${before} → ${after}`);

check(G.respecCoach() === true, '首次免费重置失败');
st = G.getState();
check(st.coach.skills.teaching === 0 && st.coach.points === st.coach.earned, '重置没有返还全部技能点');
check(st.coach.freeRespec === false, '首次重置没有消耗免费次数');
check(G.respecCoach() === false, '冷却期内还能重置');

st.week += 12;
st.money = 50000;
st.reputation = 10;
check(G.respecCoach() === true, '冷却结束后付费重置失败');
check(G.getState().money === 45000 && G.getState().reputation === 7, '付费重置扣费不对：' + G.getState().money + '/' + G.getState().reputation);

G.gainCoachXp(500);
st = G.getState();
check(st.coach.level === 3 && st.coach.points >= 1, '升到 Lv3 没有技能点：' + JSON.stringify(st.coach));

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 主教练成长（经验/等级/技能点/教学效果/免费重置/冷却/付费重置）');
