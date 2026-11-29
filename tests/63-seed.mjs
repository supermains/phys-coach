// 可复现随机种子：?seed= / RNG 状态存档 / 同种子同操作结果一致 / 读档继续确定
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['rng', 'data', 'engine', 'ui', 'main']
  .map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv(store, search) {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {}, dataset: {} }); return els.get(id); },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  };
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console,
    location: { search: search || '', hash: '' },
    navigator: { userAgent: 'node' },
    URLSearchParams
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(code, sb, { filename: 'bundle.js' });
  return sb;
}

const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
// 只比较会影响游戏结果的字段；读档归一化补的默认缓存/旧字段不参与
const snap = st => JSON.stringify({
  week: st.week, money: st.money, seed: st.seed, rngState: st.rngState,
  attention: st.attention, lastContest: st.lastContest,
  students: (st.students || []).map(s => ({ name: s.name, xp: s.xp, prof: s.prof, styleProf: s.styleProf, stress: s.stress, sick: s.sick, leave: s.leave }))
});
const storeA = new Map(), storeB = new Map();

/* 1. 同 seed 得到相同开局与相同随机序列 */
{
  const A = makeEnv(storeA, '?seed=12345');
  const B = makeEnv(storeB, '?seed=12345');
  check(A.window.GameRng.seed === 12345, 'URL seed 没有生效：' + A.window.GameRng.seed);
  const a = A.window.PhysCoach.getState();
  const b = B.window.PhysCoach.getState();
  check(a.seed === 12345 && b.seed === 12345, '存档 seed 不对');
  const names = s => s.students.map(x => x.name).join(',');
  check(names(a) === names(b), '同 seed 开局姓名不同：' + names(a) + ' vs ' + names(b));
  const xp = s => JSON.stringify(s.students.map(x => x.xp));
  check(xp(a) === xp(b), '同 seed 初始 XP 不同');
  const seqA = vm.runInContext('[1,2,3,4,5].map(() => Math.random())', A, { returnByValue: true });
  const seqB = vm.runInContext('[1,2,3,4,5].map(() => Math.random())', B, { returnByValue: true });
  check(JSON.stringify(seqA) === JSON.stringify(seqB), '同 seed 的随机序列不同');
}

/* 2. 同 seed 的普通推进结果一致（不读档） */
{
  const A = makeEnv(storeA, '?seed=777');
  A.window.PhysCoach.reset({ neutral: true });
  for (let i = 0; i < 4; i++) A.window.PhysCoach.advance();
  const B = makeEnv(storeB, '?seed=777');
  B.window.PhysCoach.reset({ neutral: true });
  for (let i = 0; i < 4; i++) B.window.PhysCoach.advance();
  check(snap(A.window.PhysCoach.getState()) === snap(B.window.PhysCoach.getState()), '同 seed 推进 4 周后状态不同');
}

/* 3. 读档恢复 RNG 状态：中途读档继续的结果与不中断一致 */
{
  const storeC = new Map();
  const A = makeEnv(storeC, '?seed=20261129');
  A.window.PhysCoach.reset({ neutral: true });
  for (let i = 0; i < 2; i++) A.window.PhysCoach.advance();
  const raw = JSON.parse(storeC.get('phys-coach-sim-v1'));
  const snapshot = new Map(storeC);   // 保存“第 2 周刚结束时”的存档快照
  check(raw.seed === 20261129, '存档没有保存 seed：' + raw.seed);
  check(typeof raw.rngState === 'number', '存档没有保存 rngState');
  for (let i = 0; i < 3; i++) A.window.PhysCoach.advance();
  const expect = snap(A.window.PhysCoach.getState());

  const storeC2 = new Map(snapshot);
  const B = makeEnv(storeC2, '?seed=1');   // URL seed 不应覆盖读档
  for (let i = 0; i < 3; i++) B.window.PhysCoach.advance();
  const got = snap(B.window.PhysCoach.getState());
  check(got === expect, '读档后继续 3 周与不中断结果不一致');
}

/* 4. seed=0 合法：URL、重置、徽章都不应变成随机/— */
{
  const A = makeEnv(new Map(), '?seed=0');
  check(A.window.GameRng.seed === 0, '?seed=0 没有被接受：' + A.window.GameRng.seed);
  check(A.window.PhysCoach.getState().seed === 0, 'seed=0 没有进存档');
  A.window.PhysCoach.reset({ seed: 0 });
  check(A.window.PhysCoach.getState().seed === 0, '按 seed=0 重置后种子变了');
  const badge = A.document.getElementById('seedBadge');
  check(/种子 0/.test(badge.textContent), 'seed=0 徽章显示异常：' + badge.textContent);
}

/* 5. 旧档没有 seed/rngState：标记 legacy，不伪造可复现 */
{
  const storeL = new Map();
  const A = makeEnv(storeL, '?seed=5');
  A.window.PhysCoach.advance();
  const raw = JSON.parse(storeL.get('phys-coach-sim-v1'));
  delete raw.seed; delete raw.rngState; delete raw.seedLegacy;
  storeL.set('phys-coach-sim-v1', JSON.stringify(raw));
  const B = makeEnv(storeL, '');
  const st = B.window.PhysCoach.getState();
  check(st.seedLegacy === true, '旧档没有标记 seedLegacy');
  const badge = B.document.getElementById('seedBadge');
  check(/旧档/.test(badge.textContent), '旧档徽章没有提示不可复现：' + badge.textContent);
}

/* 6. fresh=1 挑战链接：有存档时确认后忽略存档，按 URL 种子开第一局 */
{
  const storeF = new Map();
  const A = makeEnv(storeF, '?seed=111');
  A.window.PhysCoach.reset({ neutral: true });
  A.window.PhysCoach.advance();
  const B = makeEnv(storeF, '?seed=222&fresh=1');
  check(B.window.PhysCoach.getState().seed === 222, 'fresh=1 没有按 URL 种子开新局');
  const fresh = makeEnv(new Map(), '?seed=222').window.PhysCoach.getState();
  const names = x => x.students.map(s => s.name).join(',');
  check(names(B.window.PhysCoach.getState()) === names(fresh), 'fresh=1 开局与直接 seed=222 不一致');
}

/* 7. 不同 seed 开局不同 */
{
  const A = makeEnv(new Map(), '?seed=1').window.PhysCoach.getState();
  const B = makeEnv(new Map(), '?seed=2').window.PhysCoach.getState();
  check(JSON.stringify(A) !== JSON.stringify(B), '不同 seed 开局完全相同');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 同种子开局 / 同随机序列 / 同操作推进一致 / 读档恢复 RNG / 存档 seed');
