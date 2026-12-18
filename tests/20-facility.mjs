// 设施投资：外校教练升级、费用、收益加成
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const M = Object.create(Math);
M.random = mulberry32(20260101);
const sb = { document, Math: M, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const MODS = G.constants.MODULES;
const TIER_XP = G.constants.TIER_XP;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const avg = a => a.reduce((x,y)=>x+y,0)/a.length;

/* 教练：初始没有，招到后 Lv1、按组生效 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  check((st.coachList || []).length === 0, '初始不该有教练');
  check(G.constants.coachBonus(st.students[0]) === 0, '初始教练加成不是 0');

  st.money = 5000;
  G.hireCoach();
  const a = G.getState();
  check(a.coachList.length === 1, '招募失败');
  check(a.money === 5000 - C.COACH_HIRE_COST, '招募扣款不对：' + a.money);
  const c = a.coachList[0];
  check(c.level === 1, '新教练不是 Lv1');
  check(c.groupId === a.groups[0].id, '新教练没有分配到空组');
  const stu = a.students.find(s => s.groupId === c.groupId);
  check(G.constants.coachBonus(stu) === 0.10, 'Lv1 加成不是 10%：' + G.constants.coachBonus(stu));

  // 培训 Lv2：3500 + 5 声望，2 回合
  a.money = 9000;
  a.reputation = 5;
  G.trainCoach(c.id);
  let b = G.getState();
  check(b.coachList[0].training && b.coachList[0].training.to === 2, '培训没有开始');
  check(b.money === 9000 - C.COACH_TRAIN[2].money, '培训扣款不对：' + b.money);
  check(b.reputation === 0, '培训没有扣声望：' + b.reputation);
  G.advance();
  G.advance();
  b = G.getState();
  check(b.coachList[0].level === 2, '培训结束没升到 Lv2：' + b.coachList[0].level);
  check(b.coachList[0].training === null, '培训状态没有清空');
  const stu2 = b.students.find(s => s.groupId === c.groupId);
  check(G.constants.coachBonus(stu2) === 0.18, 'Lv2 加成不是 18%：' + G.constants.coachBonus(stu2));

  // 解雇：1000 + 5 声望
  b.money = 5000;
  b.reputation = 5;
  G.fireCoach(c.id);
  const d = G.getState();
  check(d.coachList.length === 0, '解雇后教练还在');
  check(d.money === 4000, '解雇扣款不对：' + d.money);
  check(d.reputation === 0, '解雇没有扣声望：' + d.reputation);
}

/* 教练收益：Lv3 > Lv1 > 无教练 */
{
  const gainAt = (lvl) => {
    const arr = [];
    for (let i = 0; i < 120; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      if (lvl > 0) {
        st.coachList = [{ id: 'co1', name: '测试老师', level: lvl, groupId: st.groups[0].id, training: null, degraded: false }];
      }
      st.students.forEach(s => { s.stress = 0; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); s.talents = []; });
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学']);
    }
    return avg(arr);
  };
  const g0 = gainAt(0), g1 = gainAt(1), g3 = gainAt(3);
  check(g1 > g0 * 1.04, `Lv1 加成没生效：${g0.toFixed(2)} vs ${g1.toFixed(2)}`);
  check(g3 > g0 * 1.12, `Lv3 加成不够：${g0.toFixed(2)} vs ${g3.toFixed(2)}`);
}

/* 触顶后不再增长：教练软加成已随上限规则一起取消，教练只在上限之前提高收益 */
{
  const gainAtCap = (lvl) => {
    const arr = [];
    for (let i = 0; i < 40; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      if (lvl > 0) {
        st.coachList = [{ id: 'co1', name: '测试老师', level: lvl, groupId: st.groups[0].id, training: null, degraded: false }];
      }
      st.students.forEach(s => { s.stress = 0; s.talents = []; s.ceil = Object.fromEntries(MODS.map(m => [m, 'S'])); });
      st.students[0].ceil['力学'] = 'C';
      st.students[0].xp['力学'] = TIER_XP[1];
      const b = st.students[0].xp['力学'];
      G.act('self', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return avg(arr);
  };
  const g0 = gainAtCap(0), g3 = gainAtCap(3);
  check(Math.abs(g3 - g0) <= 1.5, `触顶后教练仍在提供溢出收益：${g0.toFixed(2)} vs ${g3.toFixed(2)}`);
}

/* 习题库：提升习题课熟练（模块 + 风格），不影响复习/知识课 */
{
  const drillAt = (lvl) => {
    const prof = [], style = [];
    for (let i = 0; i < 160; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.facilities.bank = lvl;
      st.students.forEach(s => { s.stress = 0; s.xp = Object.fromEntries(MODS.map(m => [m, 1200])); s.talents = []; s.prof['力学'] = 0; s.styleProf.sym = 0; });
      G.act('drill', '力学', 's1', { mode: 'combo', style: 'sym' });
      const stu = G.getState().students[0];
      prof.push(stu.prof['力学']);
      style.push(stu.styleProf.sym);
    }
    return { prof: avg(prof), style: avg(style) };
  };
  const d0 = drillAt(0), d3 = drillAt(3);
  check(d3.prof > d0.prof * 1.15, `习题库没提升习题课模块熟练：${d0.prof.toFixed(2)} vs ${d3.prof.toFixed(2)}`);
  check(d3.style > d0.style * 1.15, `习题库没提升习题课风格熟练：${d0.style.toFixed(2)} vs ${d3.style.toFixed(2)}`);

  const xpOf = (act, lvl) => {
    const arr = [];
    for (let i = 0; i < 160; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.facilities.bank = lvl;
      st.students.forEach(s => { s.stress = 0; s.xp = Object.fromEntries(MODS.map(m => [m, 0])); s.talents = []; });
      G.act(act, '力学', 's1');
      arr.push(G.getState().students[0].xp['力学']);
    }
    return avg(arr);
  };
  const self0 = xpOf('self', 0), self3 = xpOf('self', 3);
  check(Math.abs(self3 - self0) < self0 * 0.05, `习题库错误地影响了复习：${self0.toFixed(2)} vs ${self3.toFixed(2)}`);
  const class0 = xpOf('class', 0), class3 = xpOf('class', 3);
  check(Math.abs(class3 - class0) < class0 * 0.05, `习题库错误地影响了知识课：${class0} vs ${class3}`);
}

/* 教室设施：降低学习压力，不影响放松 */
{
  const stressOf = (act, lvl) => {
    const arr = [];
    for (let i = 0; i < 40; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.facilities.room = lvl;
      st.students.forEach(s => { s.stress = 0; s.talents = []; });
      G.act(act, '力学', 's1');
      arr.push(G.getState().students[0].stress);
    }
    return avg(arr);
  };
  const s0 = stressOf('class', 0), s3 = stressOf('class', 3);
  check(s3 < s0 * 0.92, `教室设施没降低学习压力：${s0.toFixed(2)} vs ${s3.toFixed(2)}`);
  const walkDrop = (lvl) => {
    const arr = [];
    for (let i = 0; i < 30; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.facilities.room = lvl;
      st.students.forEach(s => { s.stress = 80; s.talents = []; });
      G.act('walk', '力学', 's1');
      arr.push(80 - G.getState().students[0].stress);
    }
    return avg(arr);
  };
  const walk0 = walkDrop(0), walk3 = walkDrop(3);
  check(Math.abs(walk3 - walk0) < 4, `教室设施影响了放松：${walk0.toFixed(2)} vs ${walk3.toFixed(2)}`);
}


/* 宿舍：每周自动恢复压力 */
{
  const after = (lvl) => {
    const arr = [];
    for (let i = 0; i < 12; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.facilities.dorm = lvl;
      st.week = 2;   // 避开月初课内考试
      st.students.forEach(s => { s.stress = 50; s.sick = false; });
      const before = st.students.map(s => s.stress);
      G.advance();
      arr.push(before[0] - G.getState().students[0].stress);
    }
    return avg(arr);
  };
  const d0 = after(0), d3 = after(3);
  check(d0 === 0, '不建宿舍却在恢复压力：' + d0.toFixed(1));
  check(d3 >= 10, '宿舍没有每周恢复 12 点：' + d3.toFixed(1));
}

/* 宿舍升级 */
{
  G.reset({ neutral: true });
  G.getState().money = 2000;
  G.getState().reputation = 30;   // 设施一次性关系点代价：升 Lv.1 需 30 关系点
  G.upgrade('dorm');
  check(G.getState().facilities.dorm === 1, '宿舍没升到 1 级');
  check(G.getState().money === 400, '宿舍扣款不对：' + G.getState().money);
  check(G.getState().reputation === 0, '宿舍升 Lv.1 没扣 30 关系点：' + G.getState().reputation);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 设施投资（等级 / 费用 / 收益加成）');
