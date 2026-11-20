// 新校生均补贴：前 48 回合每周 min(300, 40×学生数)，到期自动结束，不改学习/学生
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
const tierIndex = xp => { let i = 0; for (let k = 0; k < C.TIER_XP.length; k++) if (xp >= C.TIER_XP[k]) i = k; return i; };
const points = st.students.reduce((sum, s) => sum + C.MODULES.reduce((n, m) => n + tierIndex(s.xp[m]) + 1, 0), 0);

/* 开局经费不变，补贴常量正确 */
{
  check(st.money === 2400, '开局经费被改成了 ' + st.money);
  check(C.NEWBIE_SUBSIDY.perStudent === 40 && C.NEWBIE_SUBSIDY.cap === 300 && C.NEWBIE_SUBSIDY.weeks === 48, '补贴常量不对');
  const sub = Math.min(300, 40 * st.students.length);
  check(C.newbieSubsidy(st) === sub, `${st.students.length} 人时补贴不对：${C.newbieSubsidy(st)}（应为 ${sub}）`);
  check(C.weeklyIncome(st) === C.BASE_INCOME + C.INCOME_PER_POINT * points + sub, '学费没有包含补贴');
}

/* 封顶 300，不随人数无限涨 */
{
  check(C.newbieSubsidy({ students: new Array(20).fill({}) }) === 300, '20 人时补贴没有封顶');
}

/* 第 48 回合仍有，第 49 回合停止 */
{
  st.week = 48;
  check(C.newbieSubsidy(st) === Math.min(300, 40 * st.students.length), '第 48 回合补贴没了');
  st.week = 49;
  check(C.newbieSubsidy(st) === 0, '第 49 回合补贴还在');
  check(C.weeklyIncome(st) === C.BASE_INCOME + C.INCOME_PER_POINT * points, '补贴结束后学费没回正');
}

/* 学习倍率与学生属性不受影响 */
{
  st.week = 1;
  const m1 = C.learnMul();
  st.week = 49;
  const m2 = C.learnMul();
  check(m1 === m2, `补贴改动了学习倍率：${m1} vs ${m2}`);
  check(st.students.every(s => typeof s.xp['力学'] === 'number'), '学生 XP 结构被改动');
}

/* 第 49 回合写结束日志 */
{
  G.reset({ neutral: true });
  const a = G.getState();
  a.week = 48;
  a.money = 10000;
  a.stamina = 3;
  a.students.forEach(s => { s.stress = 0; s.sick = false; });
  const before = a.log.length;
  G.advance();
  const logs = G.getState().log.slice(before).map(l => l.text);
  check(G.getState().week === 49, '推进后不是第 49 回合：' + G.getState().week);
  check(C.newbieSubsidy(G.getState()) === 0, '第 49 回合补贴未停止');
  check(logs.some(t => t.includes('补贴结束')), '缺少补贴结束日志：' + JSON.stringify(logs.slice(-3)));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 新校生均补贴（前 48 回合 / 封顶 300 / 到期停止 / 不改学习与学生）');
