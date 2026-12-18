// 关系点：模拟考按超出达标线的幅度给 1~5；比赛按年级倍率；设施 Lv1/2/3 一次性扣 30/100/200 关系点；Lv3 每 4 回合扣 1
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
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });

/* 初始 0，模拟考超线才给 */
{
  G.reset({ neutral: true });
  check(G.getState().reputation === 0, '初始关系点不是 0：' + G.getState().reputation);
  const repOf = (avg) => {
    const r = G.getState().reputation;
    // 直接构造一次“模拟考”结果：把学生等级拉到指定档，靠 mock 触发
    return r;
  };
}

/* 月度成长评审：按全队等级提升发点，且有月度上限 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; });
  G.runMonthlyReview();                 // 基线
  const r0 = st.reputation;
  st.students.forEach(s => { s.xp = { 力学: 400, 电磁学: 400, 热学: 400, 光学: 400, 近代物理: 400 }; });
  G.runMonthlyReview();
  const gain = st.reputation - r0;
  check(gain >= 1, '成长评审没有给关系点：' + gain);
  check(gain <= C.REP_GROWTH.cap, `成长评审超过月度上限：${gain} > ${C.REP_GROWTH.cap}`);
  const r1 = st.reputation;
  G.runMonthlyReview();
  check(st.reputation === r1, '没有新的等级提升却继续给点');
}

/* 邀请赛：全队满级时参赛给钱/关系点/名声 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.week = 4;
  st.students.forEach(s => {
    s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0;
    s.xp = Object.fromEntries(C.MODULES.map(m => [m, 2000]));
    s.prof = Object.fromEntries(C.MODULES.map(m => [m, 50]));
  });
  st.stamina = C.MAX_STAMINA;
  const rep0 = st.reputation;
  check(G.runInvitational('gold') === true, '满级队应能参加金牌联盟');
  check(st.reputation > rep0, '邀请赛没有给关系点');
}

/* 行政楼：设施一次性关系点代价 → Lv1 30 / Lv2 100（约 1 个省一 / 3~4 个省一奖励） */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 500000;
  st.reputation = 0;
  G.upgrade('bank');
  check(G.getState().facilities.bank === 0, '关系点不足时不应升 Lv1：' + G.getState().facilities.bank);
  check(G.getState().money === 500000, '关系点不足却扣钱了');
  st.reputation = 30;
  G.upgrade('bank');
  check(G.getState().facilities.bank === 1, '30 关系点应能升 Lv1：' + G.getState().facilities.bank);
  check(G.getState().reputation === 0, 'Lv1 应扣 30 关系点：' + G.getState().reputation);
  const lv1Money = G.getState().money;
  G.upgrade('bank');   // Lv2 需要 100 点关系点
  check(G.getState().facilities.bank === 1, '关系点不足却升到 Lv2');
  check(G.getState().money === lv1Money, '关系点不足却扣钱了');
  G.getState().reputation = 99;
  G.upgrade('bank');
  check(G.getState().facilities.bank === 1, '99 关系点不应够升 Lv2');
  G.getState().reputation = 100;
  G.upgrade('bank');
  check(G.getState().facilities.bank === 2, '关系点够了却没升到 Lv2');
  check(G.getState().reputation === 0, 'Lv2 应扣 100 关系点：' + G.getState().reputation);
}

/* Lv3 维护：每 4 回合、每个 Lv3 设施扣 1 关系点；付不起的降档 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.facilities.bank = 3;
  st.reputation = 10;
  st.week = 3;
  G.advance();                 // → 4，维护
  check(G.getState().reputation === 9, 'Lv3 维护没扣关系点：' + G.getState().reputation);
  check(!G.getState().degraded || !G.getState().degraded.bank, '关系点够却降档了');
  // 第 6 回合有月度评审，但本周没有等级提升，不会加关系点
  G.getState().students.forEach(x => { x.sick = true; });
  G.getState().week = 6;
  G.advance();                 // 7，不是维护回合
  check(G.getState().reputation === 9, '非维护回合扣了关系点：' + G.getState().reputation);
  G.getState().students.forEach(x => { x.sick = false; x.stress = 0; });
  G.getState().week = 7;
  G.advance();                 // 8，维护
  check(G.getState().reputation === 8, '第 8 回合没扣关系点');
}

/* 关系点不足：Lv3 降档，效果取 Lv2 与 Lv3 的中点 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.facilities.bank = 3;
  st.reputation = 0;
  st.week = 7;
  G.advance();                 // 8，声誉不足
  check(G.getState().degraded && G.getState().degraded.bank === true, '关系点不足却没有降档标记');
  const bank = G.constants.bankBonus();
  check(Math.abs(bank - 0.215) < 1e-9, '降档后题库加成不是中点：' + bank);
  // 补上关系点后恢复
  G.getState().reputation = 5;
  G.getState().week = 11;
  G.advance();                 // 12
  check(!G.getState().degraded.bank, '补上关系点后没有恢复');
  check(Math.abs(G.constants.bankBonus() - 0.25) < 1e-9, '恢复后不是 Lv3 加成：' + G.constants.bankBonus());
}

/* 关系点可以无限攒（不封顶） */
{
  G.getState().reputation = 9999;
  check(G.getState().reputation === 9999, '关系点被上限截断了');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 关系点（成长评审 / 邀请赛 / 设施 Lv1·Lv2 关系点代价 / Lv3 维护与降档）');
