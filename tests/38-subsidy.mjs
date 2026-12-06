// 财政补贴（取代学费）：前 48 周 early 档，之后 late 档；不改学习/学生
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {},
  querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

G.reset({ neutral: true });
const st = G.getState();

/* 常量与开局 */
{
  check(st.money === 5000, '开局经费不对：' + st.money);
  check(C.SUBSIDY.early.base === 40 && C.SUBSIDY.early.cap === 700 && C.SUBSIDY.early.weeks === 48, 'early 补贴常量不对');
  check(C.SUBSIDY.late.base === 70 && C.SUBSIDY.late.cap === 1300, 'late 补贴常量不对');
  const n = st.students.length; const per = C.SUBSIDY.early.base + G.playerStrengthOf() * C.SUBSIDY.early.perStrength;
  check(C.newbieSubsidy(st) === Math.min(700, Math.round(per * n)), '前 48 周补贴不对：' + C.newbieSubsidy(st));
  check(C.weeklyIncome(st) === C.newbieSubsidy(st), '周收入没有等于补贴');
}

/* 人数上限 */
{
  check(C.newbieSubsidy({ students: new Array(20).fill({}) }) === 700, '20 人时 early 没有封顶');
  st.week = 49;
  check(C.newbieSubsidy({ students: new Array(20).fill({}) }) === 1300, '20 人时 late 没有封顶');
}

/* 第 48 周仍 early，第 49 周转 late */
{
  const n = st.students.length;
  st.week = 48;
  const pe = C.SUBSIDY.early.base + G.playerStrengthOf() * C.SUBSIDY.early.perStrength;
  check(C.newbieSubsidy(st) === Math.min(700, Math.round(pe * n)), '第 48 周不是 early 档');
  st.week = 49;
  const pl = C.SUBSIDY.late.base + G.playerStrengthOf() * C.SUBSIDY.late.perStrength;
  check(C.newbieSubsidy(st) === Math.min(1300, Math.round(pl * n)), '第 49 周不是 late 档');
}

/* 学习倍率不受影响 */
{
  st.week = 1;
  const m1 = C.learnMul();
  st.week = 49;
  const m2 = C.learnMul();
  check(m1 === m2, `补贴改动了学习倍率：${m1} vs ${m2}`);
}

/* 第 49 周写进日志 */
{
  G.reset({ neutral: true });
  const a = G.getState();
  a.week = 48;
  G.advance();
  const logs = G.getState().log.map(l => l.text).join('\n');
  check(logs.includes('财政补贴'), '进入常规档没有写日志');
}

if (fail.length) {
  console.error('FAIL 财政补贴：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 财政补贴：early/late 档 / 封顶 / 切换 / 学习不受影响 全部通过');
