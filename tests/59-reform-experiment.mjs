// v8 切片 C/D：考纲改革时间线 / 训练门槛 / 新增风格与模块 / 外培 4 类 / 实验室 / 实验操作
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, C = G.constants, API = sb.window.GameEngine.api;
const MODS = C.MODULES, EXP = C.EXPERIMENT.module;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); return G.getState(); };
const st = () => G.getState();
const setWeek = (w) => { st().week = w; };
const addCoach = (level) => { st().coachList = [{ id: 'co1', name: '测试教练', level, groupId: null, training: null, degraded: false }]; };

/* 1. 改革时间线：预告/生效 */
{
  reset();
  check(API.reformInfo().gen === 1 && API.reformInfo().announced === 1, '初始改革状态不对');
  setWeek(API.effectiveWeekOfGen(2) - C.REFORM.announceLead);   // 第 4 学年预告周
  check(API.reformInfo().announced === 2 && API.reformInfo().gen === 1, '预告周状态不对：' + JSON.stringify(API.reformInfo()));
  check(API.unlockedStyles().length === 5, '预告期没有解锁第 2 代风格（微元积分）');
  check(API.experimentUnlocked() === true, '预告期没有解锁实验训练');
  check(API.experimentAvailable() === false, '预告期考试不应有实验');
  setWeek(API.effectiveWeekOfGen(2));
  check(API.reformInfo().gen === 2, '第 5 学年改革没有生效');
  check(API.experimentAvailable() === true, '改革生效后实验考试没有上线');
}

/* 2. 教练门槛：第 3 代需外校教练，第 4 代需 Lv2 */
{
  reset();
  setWeek(API.effectiveWeekOfGen(3) - C.REFORM.announceLead);
  check(API.styleTrainable('approx') === false, '第 3 代风格无教练也能训练');
  check(API.moduleTrainable('理论力学') === false, '第 3 代模块无教练也能训练');
  addCoach(1);
  check(API.styleTrainable('approx') === true, '有外校教练后第 3 代风格仍不可训练');
  check(API.moduleTrainable('理论力学') === true, '有外校教练后第 3 代模块仍不可训练');
  setWeek(API.effectiveWeekOfGen(4) - C.REFORM.announceLead);
  check(API.styleTrainable('var') === false, '第 4 代风格 Lv1 教练也能训练');
  addCoach(2);
  check(API.styleTrainable('var') === true, 'Lv2 教练后第 4 代风格仍不可训练');
  check(API.moduleTrainable('量子力学') === true, 'Lv2 教练后第 4 代模块仍不可训练');
}

/* 3. 内容成长更慢 / 新内容考察权重 ×0.6 */
{
  reset();
  check(API.styleGainMul('est') === 1, '初始风格成长倍率不是 1');
  check(Math.abs(API.styleGainMul('calc') - 0.85) < 1e-9, '第 2 代风格成长倍率不对：' + API.styleGainMul('calc'));
  check(Math.abs(API.moduleGainMul('理论力学') - 0.80) < 1e-9, '第 3 代模块成长倍率不对：' + API.moduleGainMul('理论力学'));
  check(Math.abs(API.moduleGainMul('量子力学') - 0.70) < 1e-9, '第 4 代模块成长倍率不对：' + API.moduleGainMul('量子力学'));
  setWeek(API.effectiveWeekOfGen(2) + 10);
  check(Math.abs(API.contentAgeMul(2) - C.REFORM.contentExamMul) < 1e-9, '新内容 2 年内考察权重没有 ×0.6');
  setWeek(API.effectiveWeekOfGen(2) + C.REFORM.contentAgeWindow + 1);
  check(API.contentAgeMul(2) === 1, '新内容 2 年后考察权重没有恢复');
}

/* 4. 试卷：实验操作只在复赛/决赛、改革生效后、固定 80 分；决赛才含新增模块 */
{
  reset();
  setWeek(API.effectiveWeekOfGen(2) - 1);
  let paper = API.makePaper(MODS.slice(), 'semi', {});
  check(paper.every(q => q.special !== 'experiment'), '改革生效前复赛出现了实验题');
  setWeek(API.effectiveWeekOfGen(2) + 1);
  for (const diff of ['semi', 'final']) {
    paper = API.makePaper(MODS.slice(), diff, {});
    const expQ = paper.filter(q => q.special === 'experiment');
    const thQ = paper.filter(q => q.special !== 'experiment');
    check(thQ.reduce((n, q) => n + q.points, 0) === 320, diff + ' 理论总分不是 320');
    check(paper.reduce((n, q) => n + q.points, 0) === 400, diff + ' 整卷总分不是 400');
    check(expQ.length === 4 && new Set(expQ.map(q => q.parentNo)).size === 2 && expQ.reduce((n, q) => n + q.points, 0) === 80, diff + ' 实验题不是 2 道大题共 80 分');
    check(expQ.every(q => q.module === EXP && q.style == null), diff + ' 实验题模块/风格不对');
  }
  // 训练类预赛（综合考）在实验解锁后也含实验；市预赛/模块考通过 noExperiment 保持理论 320
  paper = API.makePaper(MODS.slice(), 'prelim', { noExperiment: true });
  check(paper.every(q => q.special !== 'experiment'), 'noExperiment 预赛仍出现了实验题');
  paper = API.makePaper(MODS.slice(), 'semi', { noExperiment: true });
  check(paper.every(q => q.special !== 'experiment'), 'noExperiment 参数没有生效');
  // 决赛才含新增模块（第 3 代生效后）
  setWeek(API.effectiveWeekOfGen(3) + 1);
  addCoach(1);
  const extra = C.EXTRA_MODULES.map(x => x.id);
  let sawExtra = false, prelimExtra = false;
  for (let i = 0; i < 30; i++) {
    const nat = API.makePaper(MODS.concat(extra), 'final', {});
    if (nat.some(q => extra.includes(q.module))) sawExtra = true;
    const pre = API.makePaper(MODS.slice(), 'prelim', {});
    if (pre.some(q => extra.includes(q.module))) prelimExtra = true;
  }
  check(sawExtra, '决赛卷从未出现新增模块');
  check(!prelimExtra, '预赛卷出现了决赛专属模块');
}

/* 5. 实验得分：只看知识/熟练，不吃风格 */
{
  reset();
  const s = st().students[0];
  const q = { module: EXP, style: null, tier: 'B', points: 40 };
  s.xp[EXP] = 0; s.prof[EXP] = 0;
  const low = API.questionRate(s, q, false);
  s.xp[EXP] = 1200; s.prof[EXP] = 90;
  const high = API.questionRate(s, q, false);
  check(high > low + 0.15, '实验知识与熟练没有影响实验题得分：' + low.toFixed(3) + ' vs ' + high.toFixed(3));
  s.styleProf.est = 100; s.styleProf.sym = 0;
  const a = API.questionRate(s, q, false);
  s.styleProf.est = 0; s.styleProf.sym = 100;
  const b = API.questionRate(s, q, false);
  check(Math.abs(a - b) < 1e-9, '实验题得分被风格影响了');
}

/* 6. 外培 4 类：风格外培只涨风格；实验外培涨实验；模块外培涨知识 */
{
  reset(); setWeek(API.effectiveWeekOfGen(2) - C.REFORM.announceLead);
  const s = st(); s.campUnlocked = true; s.money = 99999; s.stamina = 9; s.ui.campDiff = 'D';
  const stu = s.students[0];
  const style0 = stu.styleProf.sym, xp0 = stu.xp['力学'];
  check(G.act('camp', '力学', 's1', { campType: 'style', style: 'sym' }) === true, '风格外培执行失败');
  check(st().students[0].styleProf.sym > style0, '风格外培没有涨风格');
  check(st().students[0].xp['力学'] === xp0, '风格外培不应涨知识');

  reset(); setWeek(API.effectiveWeekOfGen(2) - C.REFORM.announceLead);
  const s2 = st(); s2.campUnlocked = true; s2.money = 99999; s2.stamina = 9; s2.ui.campDiff = 'D';
  const exp0 = s2.students[0].xp[EXP];
  check(G.act('camp', EXP, 's1', { campType: 'exp' }) === true, '实验外培执行失败');
  check(st().students[0].xp[EXP] > exp0, '实验外培没有涨实验知识');
  check(st().money < 99999 - 200, '实验外培没有扣钱：' + st().money);
}

/* 7. 实验室：升级成本/关系点、实验课门槛与上限、维护费 */
{
  reset();
  setWeek(API.effectiveWeekOfGen(2));
  const s = st();
  check(G.act('experiment', '力学', 's1') === false, '没有实验室也能上实验课');
  s.money = 99999; s.reputation = 100;
  const beforeMaint = API.facilityMaintenance();
  check(G.upgradeLab().ok === true, '实验室升级失败');
  check(st().facilities.lab === 1, '实验室等级没有 +1');
  check(API.facilityMaintenance() > beforeMaint, '实验室没有计入维护费');
  check(st().money < 99999 && st().reputation < 100, '实验室升级没有扣经费/关系点');
  const stu = st().students[0];
  stu.xp[EXP] = 580; stu.prof[EXP] = 55;
  st().stamina = 9;
  check(G.act('experiment', '力学', 's1') === true, '实验课执行失败');
  check(st().students[0].xp[EXP] <= 600 + 1e-6, '实验知识超过实验室 Lv1 上限：' + st().students[0].xp[EXP]);
  check(st().students[0].prof[EXP] <= 60 + 1e-6, '实验熟练超过实验室 Lv1 上限：' + st().students[0].prof[EXP]);
}

/* 8. 存档：实验室/改革/外培类型字段随存档保存 */
{
  reset();
  setWeek(API.effectiveWeekOfGen(2));
  st().money = 99999; st().reputation = 100;
  G.upgradeLab();
  st().ui.campType = 'style';
  G.advance();
  const raw = JSON.parse(store.get('phys-coach-sim-v1'));
  check(raw.facilities.lab === 1, '存档没有保存实验室等级');
  check(raw.reform && typeof raw.reform.generation === 'number', '存档没有保存 reform');
  const loaded = API.load();
  check(loaded.facilities.lab === 1, '读档没有恢复实验室');
  check(loaded.reform.generation === 2, '读档没有恢复改革代际：' + (loaded.reform && loaded.reform.generation));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 考纲改革 / 训练门槛 / 成长与考察倍率 / 实验卷面 / 外培4类 / 实验室 / 实验上限 / 存档');
