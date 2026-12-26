// v13 固定 32 回合校历：月份回合数 / 比赛与考试锚点 / 拨款与评审 / 招生 / 毕业 / 改革 / 旧档迁移
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['rng', 'data', 'help', 'events', 'art', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}, confirm:()=>true, console, location:{search:'',hash:''}, navigator:{userAgent:'node'}, URLSearchParams, setTimeout:()=>1, setInterval:()=>1, clearInterval:()=>{}, requestAnimationFrame:()=>1 };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, E = sb.window.GameEngine.api, C = G.constants;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; s.leave = 0; });
const quiet = st => { st.eventsEnabled = false; st.ideaCount = {1:999,2:999,3:999,4:999,5:999}; st.lastSchoolEventWeek = 99999; };
const killContests = (st, last = 4) => { for (let sn = 1; sn <= last; sn++) ['city','prov','nation'].forEach(id => { st.contests[sn+':'+id] = { done: true, results: [], qualifiedIds: [], passedIds: [], teamIds: [], awards: {} }; }); };

/* 1. 32 回合映射：7/8/9/2 月各 4 回合，其余每月 2 回合 */
{
  const pattern = [[7,4],[8,4],[9,4],[10,2],[11,2],[12,2],[1,2],[2,4],[3,2],[4,2],[5,2],[6,2]];
  const expected = [];
  pattern.forEach(([m,n]) => { for (let t = 1; t <= n; t++) expected.push([m,t,n]); });
  check(expected.length === 32, '锚点表不是 32 回合');
  G.reset({ neutral: true });
  check(G.getState().calendar && G.getState().calendar.legacyThroughWeek === 0, '新开局应有 calendar(version2, legacyThroughWeek=0)');
  let ok = true;
  for (let w = 1; w <= 32; w++) {
    const wi = E.weekInfo(w);
    const [m,t,n] = expected[w-1];
    if (wi.year !== 1 || wi.month !== m || wi.turnInMonth !== t || wi.turnsInMonth !== n || wi.weekInSeason !== w || wi.seasonLength !== 32) { ok = false; fail.push(`W${w} 映射错误：${JSON.stringify(wi)}，应为 ${m}月第${t}/${n}`); break; }
    if (wi.turnName !== `第${t}/${n}回合`) { ok = false; fail.push(`W${w} turnName 不是第k/N回合：${wi.turnName}`); break; }
  }
  check(ok, '32 回合月份映射不完整');
  check(E.weekInfo(32).month === 6 && E.weekInfo(32).turnInMonth === 2, '第 32 回合应为 6 月第2/2回合');
  check(E.weekInfo(33).year === 2 && E.weekInfo(33).month === 7 && E.weekInfo(33).turnInMonth === 1 && E.weekInfo(33).turnsInMonth === 4, '第 33 回合应为第2学年7月第1/4回合');
  check(E.weekInfo(32).isLastTurn && E.weekInfo(33).isFirstTurn, '学年末/学年初标记错误');
  check(E.seasonOf(1) === 1 && E.seasonOf(32) === 1 && E.seasonOf(33) === 2 && E.seasonOf(65) === 3 && E.seasonOf(129) === 5, 'seasonOf 新校历错误');
  check(E.contestWeekInSeason(1,'city') === 9 && E.contestWeekInSeason(1,'prov') === 11 && E.contestWeekInSeason(1,'nation') === 15, '第1学年比赛锚点错误');
  check(E.contestWeekInSeason(2,'city') === 41 && E.contestWeekInSeason(2,'prov') === 43 && E.contestWeekInSeason(2,'nation') === 47, '第2学年比赛锚点错误');
  check(E.contestWeekInSeason(3,'city') === 73 && E.contestWeekInSeason(3,'prov') === 75 && E.contestWeekInSeason(3,'nation') === 79, '第3学年比赛锚点错误');
  check(E.contestWeekInSeason(5,'city') === 137 && E.contestWeekInSeason(5,'nation') === 143, '第5学年比赛锚点错误');
  check(E.high3Locked({ joinWeek: 1 }, 79) === false && E.high3Locked({ joinWeek: 1 }, 80) === true, '高三应在全国决赛后才锁定路线');
}

/* 2. 课内考试 / 邀请赛 / 月度评审 / 拨款锚点 */
{
  const academic = [5,15,21,29,37,47,53,61];
  academic.forEach(w => check(E.isAcademicWeek(w), `W${w} 应是课内考试回合`));
  [1,4,9,13,16,25,33,41,45,48,49,65,73,80].forEach(w => check(!E.isAcademicWeek(w), `W${w} 不应是课内考试回合`));
  G.reset({ neutral: true });
  const inv = w => (G.invitationAt(w) || {}).id;
  check(inv(8) === 'gold' && inv(20) === 'qihui' && inv(28) === 'panzhu', '第1学年邀请赛应为 8月最后/1月最后/4月最后');
  check(inv(4) === undefined && inv(9) === undefined && inv(12) === undefined && inv(21) === undefined, '非邀请赛回合返回了邀请赛');
  check(inv(40) === 'gold' && inv(52) === 'qihui' && inv(60) === 'panzhu', '第2学年邀请赛锚点错误');
  check(E.nextMonthlyReviewWeek(1) === 4 && E.nextMonthlyReviewWeek(4) === 4 && E.nextMonthlyReviewWeek(5) === 8 && E.nextMonthlyReviewWeek(15) === 16 && E.nextMonthlyReviewWeek(20) === 20, '下次月度评审回合错误');
}
{
  G.reset({ neutral: true, seed: 123 });
  const st = G.getState();
  quiet(st); killContests(st, 2);
  st.money = 100000; st.capacity = 12; st.scout = [4,4,0,0];
  for (let i = 0; i < 16; i++) { calm(); G.advance(); }
  const fundWeeks = [...new Set(st.log.filter(l => /教育局拨款/.test(l.text) && /本月到账/.test(l.text)).map(l => l.w))];
  check(fundWeeks.join(',') === '5,9,13,15', '拨款应在 8/9/10/11 月第1回合（W5,9,13,15）到账，实际：' + fundWeeks.join(','));
  const reviewWeeks = [...new Set(st.log.filter(l => /月度评审/.test(l.text)).map(l => l.w))];
  check(reviewWeeks.join(',') === '4,8,12,14,16', '月度评审应在每月最后回合（W4,8,12,14,16）结算，实际：' + reviewWeeks.join(','));
  check(st.week === 17, '推进 16 回合后应到 W17：' + st.week);
  check(!st.lastContest || st.lastContest.week !== 9, '已关闭的比赛不应结算');
}
/* 3. 招生：第 33 回合（第2学年 7 月第1回合）进入招生季，新生初三 */
{
  G.reset({ neutral: false, seed: 77 });
  const st = G.getState();
  quiet(st); killContests(st, 2);
  st.capacity = 12; st.money = 50000; st.reputation = 999;
  for (let i = 0; i < 32; i++) { calm(); G.advance(); }
  check(st.week === 33, '推进 32 回合后应为 W33：' + st.week);
  check(st.recruitPending === true, 'W33 应进入招生季');
  const before = st.students.length;
  G.autoRecruit();
  const recruits = st.students.filter(s => s.joinWeek === 33);
  check(recruits.length > 0 && st.students.length > before, '第 33 回合没有招到新生');
  check(recruits.every(s => G.grade(s.id) === '初三'), 'W33（7月，9月前）新生应为初三：' + recruits.map(s => G.grade(s.id)).join('/'));
  for (let i = 0; i < 8; i++) { calm(); G.advance(); }
  check(st.week === 41, '推进到 W41：' + st.week);
  check(recruits.every(s => G.grade(s.id) === '高一'), 'W41（9月第1回合）新生应升入高一');
  check(st.students.filter(s => s.joinWeek === 1).every(s => G.grade(s.id) === '高二'), 'W41 老生应升入高二');
  for (let i = 41; i < 73; i++) { calm(); G.advance(); }
  check(G.grade('s1') === '高三', 'W73（第3学年9月第1回合）老生应为高三：' + G.grade('s1'));
}
/* 4. 高三毕业：全国决赛回合后（默认毕业考后离队） */
{
  G.reset({ neutral: true, seed: 9 });
  const st = G.getState();
  quiet(st); killContests(st, 4);
  st.money = 50000; st.capacity = 12;
  const ids = st.students.map(s => s.id);
  st.week = 79; // 第3学年 11 月第1回合（全国决赛）
  st.contests['3:prov'] = { done: true, qualifiedIds: ids, results: [], awards: {} };
  st.contests['3:city'] = { done: true, passedIds: ids, results: [], awards: {} };
  delete st.contests['3:nation'];
  st.students.forEach(s => { s.xp = Object.fromEntries(C.MODULES.map(m => [m, 900])); s.stress = 0; s.sick = false; s.leave = 0; });
  const n0 = st.students.length;
  G.advance(); // 结算 W79：全国决赛 + 毕业
  check(st.contests['3:nation'] && st.contests['3:nation'].done, 'W79 没有结算全国决赛');
  check(st.students.length < n0 || (st.alumni || []).length > 0, 'W79 全国决赛后高三没有毕业离队');
  check(st.students.every(s => !s.joinWeek || s.joinWeek > 1), '仍有高三老生留队');
}
/* 5. 考纲改革 / 合同年费按学年锚定 */
{
  G.reset({ neutral: true });
  check(E.effectiveWeekOfGen(2) === 129 && E.effectiveWeekOfGen(3) === 257 && E.effectiveWeekOfGen(4) === 385, '考纲改革每4学年一次：生效应为第5/9/13学年（W129/257/385）');
  check(E.announceWeekOfGen(2) === 97 && E.announceWeekOfGen(3) === 225 && E.announceWeekOfGen(4) === 353, '考纲改革预告应为提前1学年（W97/225/353）');
  G.getState().week = 96;
  check(E.reformInfo().gen === 1 && E.reformInfo().announced === 1, 'W96 还不应预告第2代');
  G.getState().week = 97;
  check(E.reformInfo().gen === 1 && E.reformInfo().announced === 2, 'W97 应进入第2代预告');
  G.getState().week = 129;
  check(E.reformInfo().gen === 2 && E.reformInfo().trainGen === 2, 'W129 第2代应生效');
  G.getState().week = 257;
  check(E.reformInfo().gen === 3, 'W257 第3代应生效');
  G.getState().week = 385;
  check(E.reformInfo().gen === 4, 'W385 第4代应生效');
  check(E.contentAgeMul(2, 129) === C.REFORM.contentExamMul && E.contentAgeMul(2, 129 + 63) === C.REFORM.contentExamMul && E.contentAgeMul(2, 129 + 64) === 1, '新内容前2学年（64回合）权重 ×0.6 边界错误');
  G.reset({ neutral: true });
  const st = G.getState(); st.money = 100000; st.fame = 200;
  check(G.signContractor('tianli') === true, '签机构失败');
  check(st.contract.dueWeek === 33, '第1学年签机构，年费应到下一学年开始 W33 到期：' + st.contract.dueWeek);
  st.week = 33;
  st.contract = null;
  check(G.signContractor('tianli') === true, 'W33 签机构失败');
  check(st.contract.dueWeek === 65, '第2学年签机构，年费应在 W65 到期：' + st.contract.dueWeek);
}
/* 6. 旧存档迁移：已过的旧学年保持 24 回合解释，下一学年起用 32 回合新校历 */
{
  G.reset({ neutral: true, seed: 4 });
  const raw = JSON.parse(JSON.stringify(G.getState()));
  delete raw.calendar; delete raw.finalSprint;
  raw.week = 30;
  store.set('phys-coach-sim-v1', JSON.stringify(raw));
  const loaded = E.load();
  const m = loaded || G.getState();
  check(m && m.week === 30, '旧档 W30 读档后周数不对：' + (m && m.week));
  check(m.calendar && m.calendar.legacyThroughWeek === 48, '旧档 W30 迁移应保留旧学年到 W48：' + JSON.stringify(m && m.calendar));
  check(m.finalSprint === null, '旧档迁移应补 finalSprint=null');
  check(sb.calSeasonOf(m, 30) === 2, '旧档 W30 仍应在旧第2学年');
  const mi30 = sb.calMonthInfo(m, 30);
  check(mi30.month === 9 && mi30.turnInMonth === 2 && mi30.turnsInMonth === 2, '旧档 W30 仍应按旧历（9月第2/2回合）');
  check(sb.calSeasonOf(m, 49) === 3 && sb.calMonthInfo(m, 49).month === 7 && sb.calMonthInfo(m, 49).turnInMonth === 1 && sb.calMonthInfo(m, 49).turnsInMonth === 4, '旧档下一学年 W49 应切到新校历（第3学年7月第1/4回合）');
  check(sb.calMonthInfo(m, 56).month === 8 && sb.calMonthInfo(m, 56).turnInMonth === 4, '旧档新校历 W56 应为8月第4/4回合');
  check(sb.calAnchorWeek(m, 3, 9, 1) === 57 && sb.calAnchorWeek(m, 3, 9, 3) === 59 && sb.calAnchorWeek(m, 3, 11, 1) === 63, '旧档下一学年的比赛锚点应落在新校历');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 固定32回合校历（月份/比赛/考试/邀请赛/评审/拨款/招生/毕业/改革/合同/旧档迁移）');
