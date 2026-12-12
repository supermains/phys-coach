// 里程碑：首次 A/S、熟练满 100、首次省一/省队/金牌；去重与消费
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv() {
  const els = new Map();
  const el = () => ({ innerHTML: '', textContent: '', style: {} });
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, el()); return els.get(id); }, addEventListener() {} };
  const store = new Map();
  const sandbox = {
    document,
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    confirm: () => true, console
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'game.js' });
  return { sandbox, store };
}

const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };
const env = makeEnv();
const G = env.sandbox.window.PhysCoach;
const raw = G.reset.bind(G);
G.reset = (opts) => raw(Object.assign({ neutral: true }, opts || {}));
const C = G.constants;

G.reset();
const st = G.getState();
const stu = st.students[0];
G.takeMilestoneToasts();   // 清空
// 真实 XP 到 A，但教练的估计仍是 D：不能泄露（不应触发 A 里程碑）
stu.xp['力学'] = 1300;
G.checkMilestones();
let list = G.takeMilestoneToasts();
check(!list.some(x => x.title.includes('首次到 A')), '真实 XP 到 A 不应直接触发里程碑（会泄露）');
// 让「估计」到 A：观察记录支撑 A 档
stu.measure['力学'] = { obs: [{ w: st.week, k: 1, daily: false }], est: 0.80, peak: 0.80, bad: 0 };
stu.prof['力学'] = 100;
stu.contestLog = [{ name: '省复赛', award: '省一', qualified: true }];
G.checkMilestones();
list = G.takeMilestoneToasts();
check(list.some(x => x.title.includes('首次到 A')), '估计到 A 时应记录首次 A：' + JSON.stringify(list.map(x => x.title)));
check(list.some(x => x.title.includes('熟练满 100')), '应记录熟练满 100');
check(list.some(x => x.title.includes('首次省一')), '应记录首次省一');
check(list.some(x => x.title.includes('首次进省队')), '应记录首次省队');

/* 去重：再检查不应重复 */
G.checkMilestones();
check(G.takeMilestoneToasts().length === 0, '同一里程碑不应重复触发');

/* 消费后再取为空 */
check(G.takeMilestoneToasts().length === 0, 'toast 队列应被消费');

/* 存档迁移 */
{
  delete st.milestones;
  delete st.milestoneQueue;
  const API = env.sandbox.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && typeof back.milestones === 'object', '读档后应补 milestones');
  check(Array.isArray(back.milestoneQueue), '读档后应补 milestoneQueue');
}

if (fail.length) {
  console.error('FAIL 里程碑：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 里程碑：首次 A / 熟练满 / 省一 / 省队 / 去重 / 迁移 全部通过');
