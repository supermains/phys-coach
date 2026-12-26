// v8 切片 E1：自动时钟 / 暂停策略 / 存档 v9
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
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); const s = G.getState(); s.eventsEnabled = false; s.lastSchoolEventWeek = 99999; s.ideaCount = { 1: 999, 2: 999, 3: 999, 4: 999, 5: 999 }; return s; };
const st = () => G.getState();
const noPause = (extra = {}) => Object.assign({ contest: false, academic: false, eval: false, money: false, stress: false, retire: false, reform: false, summary: false }, extra);

/* 1. 默认时钟：自动模式开、初始暂停、速度 1x */
{
  reset();
  const c = st().clock;
  check(c && c.auto === true, '默认不是自动模式');
  check(c.suspended === true, '新游戏应处于“已就绪/暂停”而不是直接跑');
  check(c.speed === 1, '默认速度不是 1x');
  check(c.pauseSettings && c.pauseSettings.summary === true, '默认暂停项缺失');
}

/* 2. 无暂停条件时连续推进；旧回合制模式拒绝自动推进 */
{
  reset();
  st().clock.pauseSettings = noPause();
  const r = API.advanceAuto(3);
  check(r.weeks === 3 && r.pause === null, '连续推进周数不对：' + JSON.stringify(r));
  check(st().week === 4, '推进后周次不对：' + st().week);
  st().clock.auto = false;
  const l = API.advanceAuto(1);
  check(l.weeks === 0 && l.pause && l.pause.key === 'legacy', '回合制模式不应自动推进');
}

/* 3. 事件/高压/经费直接阻断；暂停项可关 */
{
  reset();
  st().clock.pauseSettings = noPause({ stress: true });
  st().students[0].stress = 90;
  let r = API.advanceAuto(1);
  check(r.weeks === 0 && r.pause.key === 'stress', '高压没有阻断：' + JSON.stringify(r));
  check(r.pause.text.includes(st().students[0].name), '压力暂停没有点名具体学生：' + r.pause.text);
  check(!!r.pause.detail, '压力暂停没有给出处理建议');
  // 病假/请假中的学生不触发压力暂停（否则无法用放松行动降压，会死锁）
  st().students[0].sick = true;
  r = API.advanceAuto(1);
  check(r.weeks === 1, '病假学生的高压仍然阻断自动推进');
  st().students[0].sick = false;
  st().students[0].stress = 0;

  reset();
  st().clock.pauseSettings = noPause({ money: true });
  // 现金低于本周支出，但加上本周学费后够：不应暂停
  const income0 = API.weeklyIncome(st());
  const cost0 = API.weeklyCost();
  st().money = Math.max(0, cost0 - 10);
  check(income0 >= 10, '测试前提失败：本周收入过低 ' + income0);
  r = API.advanceAuto(1);
  check(r.weeks === 1 && !(r.pause && r.pause.key === 'money'), '现金低于支出但学费够时仍被暂停：' + JSON.stringify(r));
  // 结算后预计仍为负：应暂停，并说明学费/支出/预计余额
  reset();
  st().clock.pauseSettings = noPause({ money: true });
  st().money = 0;
  st().incomeCut = { pct: 0.99, weeks: 2 };
  check(API.weeklyIncome(st()) + st().money < API.weeklyCost(), '测试前提失败：预计余额不为负');
  r = API.advanceAuto(1);
  check(r.weeks === 0 && r.pause.key === 'money', '预计赤字没有阻断：' + JSON.stringify(r));
  check(/财政补贴/.test(r.pause.text) && /支出/.test(r.pause.text) && /¥/.test(r.pause.text), '经费暂停没有说明补贴/支出/金额：' + r.pause.text);

  reset();
  st().clock.pauseSettings = noPause();
  st().events.pending = { id: 'insomnia', sid: st().students[0].id, week: st().week };
  r = API.advanceAuto(1);
  check(r.weeks === 0 && r.pause.key === 'event', '学生事件没有阻断：' + JSON.stringify(r));
}

/* 4. 定期小结：默认每 4 周暂停 */
{
  reset();
  st().clock.pauseSettings = noPause({ summary: true });
  const r = API.advanceAuto(10);
  check(r.pause && r.pause.key === 'summary', '定期小结没有暂停：' + JSON.stringify(r));
  check(st().week % C.CLOCK.summaryWeeks === 0, '小结没有停在 4 的倍数周：' + st().week);
  check(st().clock.lastSummaryWeek === st().week, '小结周次没有记录');
}

/* 5. 比赛/课内考试结束暂停（可关） */
{
  reset();
  st().ideaCount = { 1: 99 }; st().eventsEnabled = false; st().lastSchoolEventWeek = 9999;   // 本测试只验证比赛/课内暂停，不让随机事件/灵感插入提前暂停
  st().clock.pauseSettings = noPause({ contest: true });
  const r = API.advanceAuto(12);
  check(r.pause && r.pause.key === 'contest', '比赛结束没有暂停：' + JSON.stringify(r));
  check(r.weeks > 0 && r.weeks <= 12, '比赛暂停周数异常：' + r.weeks);

  reset();
  st().ideaCount = { 1: 99 }; st().eventsEnabled = false; st().lastSchoolEventWeek = 9999;
  st().clock.pauseSettings = noPause({ academic: true });
  const r2 = API.advanceAuto(20);
  check(r2.pause && r2.pause.key === 'academic', '课内考试结束没有暂停：' + JSON.stringify(r2));
}

/* 6. 考纲改革预告暂停 */
{
  reset();
  st().money = 99999;
  st().clock.pauseSettings = noPause({ reform: true });
  st().week = API.effectiveWeekOfGen(2) - C.REFORM.announceLead - 1;   // 预告前一周
  const r = API.advanceAuto(2);
  check(r.pause && r.pause.key === 'reform', '改革预告没有暂停：' + JSON.stringify(r));
  check(st().reform.announced >= 2, '改革预告没有记录');
}

/* 7. 陈旧退役判定：高一/初三不该触发暂停，也不该被结算退役 */
{
  reset();
  st().clock.pauseSettings = noPause({ retire: true });
  const stu = st().students[0];
  check(API.gradeLabel(stu) === '初三', '新开局学生不是初三，无法构造陈旧判定测试');
  st().retire = { list: [{ sid: stu.id, chance: 1, due: st().week + 3 }] };
  let r = API.advanceAuto(1);
  check(r.weeks === 1 && !(r.pause && r.pause.key === 'retire'), '高一/初三学生触发了退役暂停：' + JSON.stringify(r));
  r = API.advanceAuto(4);
  check(st().students.some(x => x.id === stu.id), '陈旧退役判定把初三学生退役了');
  check(!st().retire || !st().retire.list || !st().retire.list.some(x => x.sid === stu.id), '陈旧退役判定没有被清理');
}

/* 8. 存档 v9：clock 持久化、载入后默认暂停、旧 v8 档迁移 */
{
  reset();
  st().clock.speed = 4;
  st().clock.pauseSettings.reform = true;
  st().clock.lastSummaryWeek = 8;
  G.advance();
  const raw = JSON.parse(store.get('phys-coach-sim-v1'));
  check(raw.v === 9, '存档版本不是 9：' + raw.v);
  check(raw.clock && raw.clock.speed === 4, '存档没有保存 clock');
  const loaded = API.load();
  check(loaded.v === 9 && loaded.clock.speed === 4, '读档没有恢复 clock');
  check(loaded.clock.suspended === true, '读档后应默认暂停');
  check(loaded.clock.pauseSettings.reform === true, '读档没有恢复暂停设置');

  // v8 旧档迁移
  const old = JSON.parse(JSON.stringify(loaded));
  old.v = 8; delete old.clock;
  store.set('phys-coach-sim-v1', JSON.stringify(old));
  const migrated = API.load();
  check(migrated && migrated.v === 9, 'v8 档没有迁移到 9');
  check(migrated.clock && migrated.clock.auto === true && migrated.clock.suspended === true, '迁移没有补默认 clock');
}

/* 9. 学生事件/学校事件/灵感待处理时，自动推进必须停住（v11.4） */
{
  reset();
  const c = st().clock; c.auto = true; c.suspended = false;
  st().events.pending = { id: 'family_issue', sid: st().students[0].id, week: st().week };
  const p1 = API.autoBlockReason();
  check(p1 && p1.key === 'event', '学生事件未阻止自动时钟: ' + JSON.stringify(p1));
  const w0 = st().week;
  let r = API.advanceAuto(3);
  check(r.weeks === 0 && st().week === w0 && r.pause && r.pause.key === 'event', '学生事件期间仍推进了时间');
  st().events.pending = null;
  st().schoolEvent = { id: 'x', schoolId: 'x', schoolName: '测试学校', week: st().week };
  const p2 = API.autoBlockReason();
  check(p2 && p2.key === 'schoolEvent', '学校事件未阻止自动时钟: ' + JSON.stringify(p2));
  r = API.advanceAuto(3);
  check(r.weeks === 0 && st().week === w0, '学校事件期间仍推进了时间');
  st().schoolEvent = null;
  st().pendingIdea = { group: st().groups[0].id, sid: st().students[0].id, name: st().students[0].name, style: 'est', styleName: '估算', module: '力学', chance: 0.5, week: st().week };
  const p3 = API.autoBlockReason();
  check(p3 && p3.key === 'idea', '学生灵感未阻止自动时钟: ' + JSON.stringify(p3));
  r = API.advanceAuto(3);
  check(r.weeks === 0 && st().week === w0, '灵感待处理期间仍推进了时间');
  st().pendingIdea = null;
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 自动时钟 / 暂停矩阵 / 小结 / 改革 / 存档 v9 / 旧档迁移');
