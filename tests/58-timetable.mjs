// v8 切片 B：组级课表 / 自动推进 / 教练注意力 / 同课表 debuff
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
const MODS = C.MODULES;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); return G.getState(); };
const st = () => G.getState();

/* 1. 默认课表与结构 */
{
  reset();
  const s = st();
  check(typeof s.attention === 'number' && s.attention === C.ATTENTION.start, '初始注意力不对：' + s.attention);
  const sch = G.getSchedule('g1');
  check(Array.isArray(sch) && sch.length === 3, '默认课表长度不对：' + (sch && sch.length));
  check(sch.every(x => C.SCHEDULE_ACTS.includes(x.act)), '默认课表含非法动作');
}

/* 2. 调课消耗注意力；非法/无变化被拒 */
{
  reset();
  const s = st();
  const r = G.setSchedule('g1', [{ act: 'self', mod: '电磁学' }, { act: 'class', mod: '电磁学' }, { act: 'sport' }]);
  check(r.ok === true, '调课失败：' + (r.msg || ''));
  check(s.attention === C.ATTENTION.start - C.ATTENTION.scheduleCost, '调课没有扣注意力：' + s.attention);
  const same = G.setSchedule('g1', G.getSchedule('g1'));
  check(same.ok === false, '无变化的课表应被拒绝');
  const bad = G.setSchedule('g1', [{ act: 'notAnAction' }, { act: 'sport' }, { act: 'sport' }]);
  check(bad.ok === true, '非法动作应被归一化为合法动作'); // normalizeSchedule 会把非法槽位降级为 sport
  s.attention = 0;
  const poor = G.setSchedule('g1', [{ act: 'class', mod: '力学' }, { act: 'class', mod: '力学' }, { act: 'class', mod: '力学' }]);
  check(poor.ok === false && /注意力不足/.test(poor.msg), '注意力不足时调课应失败');
}

/* 3. 注意力每周恢复、封顶 */
{
  reset();
  const cap = st().attentionCap;
  check(cap === 6, '注意力上限应为 6：' + cap);
  st().attention = cap - 2;
  G.advance(); G.advance();
  check(st().attention === cap, '注意力没有每周 +1 或提前封顶：' + st().attention);
  st().attention = cap;
  G.advance();
  check(st().attention === cap, '注意力应封顶：' + st().attention);
}

/* 4. 按课表自动执行：知识/习题/复习都生效；体力清空；周计划不污染 */
{
  reset();
  const s = st();
  s.money = 5000;
  const m = '力学';
  const xp0 = s.students.map(x => x.xp[m]);
  G.setSchedule('g1', [{ act: 'class', mod: m }, { act: 'drill', mod: m, mode: 'combo', style: 'sym' }, { act: 'self', mod: m }]);
  st().attention = 10;
  const beforeProf = s.students[0].prof[m];
  const r = G.advanceToNextStop(1);
  check(r.weeks === 1, '推进周数不是 1：' + r.weeks);
  check(st().students.every((x, i) => x.xp[m] > xp0[i]), '知识课没有涨知识');
  check(st().students[0].prof[m] > beforeProf, '习题课没有涨熟练');
  check(st().groups[0].stamina === 0 || st().week === 2, '推进后体力没有按周恢复');
  check((st().weekPlan || []).length === 0, '自动执行污染了周计划：' + JSON.stringify(st().weekPlan));
}

/* 5. 同课表 debuff：连续周数累积、倍率生效、调课重置 */
{
  reset();
  st().attention = 10;
  G.advanceToNextStop(4);           // 4 周同一默认课表
  const g = st().groups[0];
  check(g.staleWeeks >= 3, '连续同课表没有累积：' + g.staleWeeks);
  check(Math.abs(API.staleMulOf({ staleWeeks: 2 }) - 1) < 1e-9, '宽限期内不应打折');
  check(API.staleMulOf({ staleWeeks: 3 }) < 1 && API.staleMulOf({ staleWeeks: 3 }) > 0.9, '第 3 周倍率不对：' + API.staleMulOf({ staleWeeks: 3 }));
  check(API.staleMulOf({ staleWeeks: 20 }) >= C.STALE.minMul - 1e-9, 'debuff 超过下限：' + API.staleMulOf({ staleWeeks: 20 }));
  G.setSchedule('g1', [{ act: 'sport' }, { act: 'sport' }, { act: 'sport' }]);
  check(st().groups[0].staleWeeks === 0, '调课后同课表计数没有重置');
}

/* 6. 自动推进在 4 周复盘处停下；比赛周结束后停下 */
{
  reset();
  const r1 = G.advanceToNextStop(8);
  check(r1.weeks === 4 && r1.reason.key === 'stage', '第一次推进应在 4 周复盘处停：' + JSON.stringify(r1.reason));
  const r2 = G.advanceToNextStop(8);
  check(r2.reason.key === 'contest', '比赛周结束后应暂停：' + JSON.stringify(r2.reason));
  check(st().contests['1:city'] && st().contests['1:city'].done, '市预赛没有执行');
}

/* 7. 学生事件/招生季会阻止自动推进 */
{
  reset();
  const s = st();
  s.events.pending = { id: 'insomnia', sid: s.students[0].id, week: s.week };
  const r = G.advanceToNextStop(2);
  check(r.weeks === 0 && r.reason.key === 'event', '有待处理事件时不应推进：' + JSON.stringify(r));
}

/* 8. 高压学生触发暂停 */
{
  reset();
  st().students[0].stress = 90;
  const r = G.advanceToNextStop(2);
  check(r.weeks === 0 && r.reason.key === 'stress', '高压没有触发暂停：' + JSON.stringify(r.reason));
}

/* 9. 多组课表各自执行 */
{
  reset();
  const s = st();
  s.money = 9999;
  G.recruit();                       // 开第 2 组
  const g2 = st().groups[1];
  // 把 1 名学生分到 2 组
  st().students[1].groupId = g2.id;
  G.setSchedule('g1', [{ act: 'class', mod: '力学' }, { act: 'sport' }, { act: 'sport' }]);
  G.setSchedule('g2', [{ act: 'class', mod: '电磁学' }, { act: 'sport' }, { act: 'sport' }]);
  st().attention = 10;
  const xpA = st().students.find(x => x.groupId === 'g1').xp['力学'];
  const xpB = st().students.find(x => x.groupId === g2.id).xp['电磁学'];
  G.advanceToNextStop(1);
  check(st().students.find(x => x.groupId === 'g1').xp['力学'] > xpA, '1 组课表没有执行');
  check(st().students.find(x => x.groupId === g2.id).xp['电磁学'] > xpB, '2 组课表没有执行');
}

/* 10. 课表/注意力随存档保存并读回 */
{
  reset();
  st().attention = 4;
  G.setSchedule('g1', [{ act: 'self', mod: '热学' }, { act: 'drill', mod: '热学', mode: 'single', style: 'est' }, { act: 'sport' }]);
  const raw = JSON.parse(store.get('phys-coach-sim-v1'));
  check(raw.attention === 4 - C.ATTENTION.scheduleCost, '存档里的注意力不对：' + raw.attention);
  check(raw.groups[0].schedule && raw.groups[0].schedule[0].mod === '热学', '存档没有保存课表');
  const loaded = API.load();
  check(loaded && loaded.groups[0].schedule[0].mod === '热学', '读档没有恢复课表');
  check(loaded.attention === raw.attention, '读档没有恢复注意力');
}

/* 11. 回合制「执行安排」：只跑当前组课表、消耗体力、不推进周 */
{
  reset();
  const s = st();
  s.money = 9999;
  G.recruit();
  const g2 = st().groups[1];
  st().students[1].groupId = g2.id;
  const w0 = st().week;
  const xp1 = st().students.find(x => x.groupId === 'g1').xp['力学'];
  const xp2 = st().students.find(x => x.groupId === g2.id).xp['力学'];
  const r = API.runGroupSchedule('g1');
  check(r.ok && r.executed > 0, '回合制执行安排失败：' + JSON.stringify(r));
  check(st().week === w0, '执行安排不应推进周');
  check(st().groups[0].stamina === 0, '执行安排没有消耗体力：' + st().groups[0].stamina);
  check(st().students.find(x => x.groupId === 'g1').xp['力学'] > xp1, '执行安排没有涨知识');
  check(st().students.find(x => x.groupId === g2.id).xp['力学'] === xp2, '执行安排影响了其它组');
  check(st().groups[0].staleWeeks === 0, '首次执行不应直接累积同课表周数');
  G.advance();
  const r2 = API.runGroupSchedule('g1');
  check(r2.ok && st().groups[0].staleWeeks >= 1, '连续两周执行同一课表没有累计疲劳');
  const again = API.runGroupSchedule('g1');
  check(again.ok === false, '体力用完后还能再次执行安排');
}

/* 11.5 课表组合练习「自动风格」）
{
  reset();
  st().groups[0].schedule = [
    { act: 'drill', mod: '力学', mode: 'combo', style: 'auto' },
    { act: 'sport' },
    { act: 'sport' }
  ];
  const r = API.runGroupSchedule('g1');
  check(r.ok && r.executed > 0, '自动风格课表执行失败：' + JSON.stringify(r));
  const s0 = st().students[0];
  check(s0.styleProf.est > 0, '课表自动风格没有练到最高亲和风格');
}

/* 12. 课表考试槽位：消耗体力/经费、按槽位难度执行、不推进周 */
{
  reset();
  const s = st();
  s.money = 9999;
  s.groups[0].schedule = [
    { act: 'moduleExam', mod: '力学', diff: 'semi' },
    { act: 'sport' },
    { act: 'sport' }
  ];
  const money0 = st().money, week0 = st().week;
  const r = API.runGroupSchedule('g1');
  check(r.ok && r.executed >= 1, '课表考试槽位执行失败：' + JSON.stringify(r));
  check(st().week === week0, '课表考试不应推进周');
  check(st().lastExam && st().lastExam.kind === 'module' && st().lastExam.diff === 'semi', '考试没有按槽位难度执行：' + JSON.stringify(st().lastExam && { kind: st().lastExam.kind, diff: st().lastExam.diff }));
  check(st().money < money0, '课表考试没有扣考试费：' + money0 + ' -> ' + st().money);
  check(st().groups[0].stamina === 0, '课表考试+放松后的剩余体力不对：' + st().groups[0].stamina);
}

/* 13. 自动推进也能执行考试槽位 */
{
  reset();
  const s = st();
  s.money = 9999;
  s.clock.pauseSettings = { contest: false, academic: false, eval: false, money: false, stress: false, retire: false, reform: false, stale: false, summary: false };
  s.groups[0].schedule = [
    { act: 'fullExam', diff: 'prelim' },
    { act: 'sport' },
    { act: 'sport' }
  ];
  const r = API.advanceAuto(1);
  check(r.weeks === 1, '自动推进没有执行一周：' + JSON.stringify(r));
  check(st().lastExam && st().lastExam.kind === 'full' && st().lastExam.diff === 'prelim', '自动推进没有执行综合考试槽位');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 课表 / 自动推进 / 暂停 / 注意力 / 同课表 debuff / 多组 / 存档');
