// v13 全国决赛「个人冲刺回合」：省队入围者共享最高组体力、2回合、仅作用于入围者、学习/考试/放松、不推进全局周、不触发周结算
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
const quiet = st => { st.eventsEnabled = false; st.ideaCount = {1:999,2:999,3:999,4:999,5:999}; st.lastSchoolEventWeek = 99999; };
const MODS = C.MODULES;
const sumXp = s => MODS.reduce((n,m)=>n+(s.xp[m]||0),0);
const sumProf = s => MODS.reduce((n,m)=>n+((s.prof&&s.prof[m])||0),0);
const sign = s => (s.xp||{}).力学 + '/' + MODS.reduce((n,m)=>n+(s.xp[m]||0),0) + '/' + Math.round(s.stress||0);

/* ========== 1. 省复赛出线 → 建立冲刺状态；10月最后正常回合后由 advance 开启 ========== */
G.reset({ neutral: true, seed: 5 });
let st = G.getState();
quiet(st);
st.capacity = 12; st.money = 100000; st.schoolClass = 2;
// 两组：g1 只有 s1（上限 3+1+2=6）；g2 有 s2/s3/s4（上限 3+1+0=4）；取最高 6 共享
st.groups.push({ id: 'g2', name: '冲刺2组', stamina: 3, schedule: [] });
st.students[0].groupId = 'g1';
st.students.slice(1).forEach(s => { s.groupId = 'g2'; });
st.students.forEach(s => { s.sick = false; s.leave = 0; s.stress = 20; });
const ids = st.students.map(s => s.id);
const [s1id, s2id, s3id, s4id] = ids;
const stu = id => st.students.find(s => s.id === id);
// 弱场：让所有参赛者都成为省队入围者
const origProv = C.CONTEST_FIELDS.prov;
C.CONTEST_FIELDS.prov = { n: 0, mean: 0, sd: 0, cuts: [['一等', 1]], advance: 1 };
st.contests['1:city'] = { done: true, passedIds: ids, results: [], awards: {} };
st.week = 11;
E.runContest('prov');
C.CONTEST_FIELDS.prov = origProv;
check(st.finalSprint && st.finalSprint.season === 1 && st.finalSprint.phase === 'pending', '省复赛后应建立 finalSprint(pending)');
check(Array.isArray(st.finalSprint.qualified) && st.finalSprint.qualified.length === 4, '省队入围名单未进入 finalSprint：' + JSON.stringify(st.finalSprint && st.finalSprint.qualified));
check(st.finalSprint.cardsLeft === 2 && st.finalSprint.turn === 1, '冲刺初始应为 2 回合、turn=1');
// 本测试只让 s1/s2/s3 成为决赛入围者；s4 为非决赛选手
st.finalSprint.qualified = [s1id, s2id, s3id];
check(E.finalSprintMaxEnergy() === 6, '共享体力应为最高组上限 6（g1 6 / g2 4）：' + E.finalSprintMaxEnergy());
st.week = 14; // 10 月第2/2回合
st.money = 10000; st.reputation = 10; st.fame = 10;
// UI：10月最后回合时，周卡应提示即将开启决赛冲刺
try { sb.window.GameUI.render(); } catch (e) { fail.push('pending 冲刺 UI 渲染异常：' + e.message); }
const pendingHtml = (els.get('app') || {}).innerHTML || '';
check(/决赛冲刺预告/.test(pendingHtml) && /3 名全国决赛入围者/.test(pendingHtml), '周卡未提示 3 名入围者/即将开启决赛冲刺');
const base = {
  staminaG1: st.groups[0].stamina, staminaG2: st.groups[1].stamina,
  s4: sign(stu(s4id)), money: st.money, week: st.week
};
G.advance(); // 在10月最后1回合点击推进：开启冲刺而不是进入11月
check(st.week === 14, '开启冲刺不应推进全局周：' + st.week);
check(st.finalSprint.phase === 'active' && st.finalSprint.turn === 1 && st.finalSprint.energy === 6 && st.finalSprint.maxEnergy === 6, '冲刺应在10月最后回合开启并回满共享体力：' + JSON.stringify(st.finalSprint));
check(st.groups[0].stamina === base.staminaG1 && st.groups[1].stamina === base.staminaG2 && st.stamina === base.staminaG1, '开启冲刺不应改原组体力');
check(E.autoBlockReason().key === 'finalSprint', '冲刺激活时自动推进应报 finalSprint 暂停');
const ar = E.advanceAuto(1);
check(ar.weeks === 0 && ar.pause && ar.pause.key === 'finalSprint', '冲刺中自动推进应暂停且不推进：' + JSON.stringify(ar));
G.advance();
check(st.week === 14 && st.finalSprint.energy === 6, '冲刺中再次 advance 不应推进或耗体力');
const bondBefore = stu(s1id).bond;
check(G.act('heartTalk', '力学', s1id) === false, '冲刺中不应允许谈心');
check(G.act('expel', '力学', s1id) === false, '冲刺中不应允许劝退');
check(G.act('talk', '力学', s1id) === false, '冲刺中不应允许退役谈话');
check(st.students.length === 4 && stu(s1id).bond === bondBefore && st.finalSprint.energy === 6, '被拒绝的管理行动不应产生任何效果');
check(E.finalSprintHealthy().map(s => s.id).sort().join(',') === [s1id, s2id, s3id].sort().join(','), '冲刺行动目标应仅为健康入围者');
// UI：冲刺面板替换原行动卡，只展示学习/考试/放松，隐藏课表/方案等原组入口
try { sb.window.GameUI.render(); } catch (e) { fail.push('冲刺面板 UI 渲染异常：' + e.message + '\n' + (e.stack || '')); }
const sprintHtml = (els.get('app') || {}).innerHTML || '';
check(/决赛冲刺/.test(sprintHtml) && /sprint-strip/.test(sprintHtml), '冲刺面板未渲染入围者/共享体力条');
check(/data-sprint-next/.test(sprintHtml) && /data-sprint-skip/.test(sprintHtml), '冲刺面板缺少结束回合/放弃按钮');
check(/data-exec/.test(sprintHtml) && /执行冲刺行动/.test(sprintHtml), '冲刺面板缺少行动执行按钮');
check(!/data-act="(heartTalk|expel|talk|visit)"/.test(sprintHtml), '冲刺面板仍展示学生管理行动');
check(!/data-run-schedule/.test(sprintHtml) && !/data-preset-run/.test(sprintHtml) && !/data-invite=/.test(sprintHtml), '冲刺期间不应展示原组课表/方案/邀请赛入口');
check(!/上半月|下半月/.test((els.get('timeBar') || {}).innerHTML || ''), '时间条仍出现旧上半月/下半月文案');

/* ========== 2. 第1回合：学习（复习全科 / 知识课 / 习题课 / 外培） ========== */
const snapStart = { s4: sign(stu(s4id)), g1: st.groups[0].stamina, g2: st.groups[1].stamina, week: st.week };
{
  const before = { s1: sumXp(stu(s1id)), s2: sumXp(stu(s2id)), s3: sumXp(stu(s3id)), s4: sumXp(stu(s4id)), prof1: sumProf(stu(s1id)), prof2: sumProf(stu(s2id)), prof3: sumProf(stu(s3id)), prof4: sumProf(stu(s4id)), stress4: stu(s4id).stress };
  check(G.act('self', C.CAMP_ALL_MODULE, s1id) === true, '冲刺全科复习失败');
  check(st.finalSprint.energy === 5, '复习应消耗 1 冲刺体力：' + st.finalSprint.energy);
  check(sumXp(stu(s1id)) > before.s1 && sumXp(stu(s2id)) > before.s2 && sumXp(stu(s3id)) > before.s3, '全科复习应对所有入围者生效（不摊薄）');
  check(sumXp(stu(s4id)) === before.s4 && sumProf(stu(s4id)) === before.prof4 && stu(s4id).stress === before.stress4, '非决赛选手不应获得冲刺复习收益');
  check(sumProf(stu(s1id)) === before.prof1 + 10 && sumProf(stu(s2id)) === before.prof2 + 10 && sumProf(stu(s3id)) === before.prof3 + 10, '全科复习应使每名入围者五科熟练各 +2（共+10）');
}
{
  const before = { s1: stu(s1id).xp['力学'], s2: stu(s2id).xp['力学'], s3: stu(s3id).xp['力学'], s4: stu(s4id).xp['力学'], stress1: stu(s1id).stress };
  check(G.act('class', '力学', s1id) === true, '冲刺知识课失败');
  check(st.finalSprint.energy === 4, '知识课应消耗 1 冲刺体力');
  check(stu(s1id).xp['力学'] > before.s1 && stu(s2id).xp['力学'] > before.s2 && stu(s3id).xp['力学'] > before.s3, '知识课应对所有入围者生效');
  check(stu(s4id).xp['力学'] === before.s4, '非决赛选手不应获得知识课收益');
  check(stu(s1id).stress > before.stress1, '冲刺知识课应正常加压力');
}
{
  const before = { s1: sumProf(stu(s1id)), s2: sumProf(stu(s2id)), s3: sumProf(stu(s3id)), s4: sumProf(stu(s4id)) };
  const styleId = C.STYLE_DEFS[0].id;
  check(G.act('drill', '力学', s1id, { mode: 'combo', style: styleId }) === true, '冲刺习题课失败');
  check(st.finalSprint.energy === 3, '习题课应消耗 1 冲刺体力');
  check([s1id,s2id,s3id].every(id => sumProf(stu(id)) > before[id === s1id ? 's1' : id === s2id ? 's2' : 's3']), '习题课应对所有入围者生效');
  check(sumProf(stu(s4id)) === before.s4, '非决赛选手不应获得习题课收益');
}
{
  const before = { s1: stu(s1id).xp['力学'], s2: stu(s2id).xp['力学'], s3: stu(s3id).xp['力学'], s4: stu(s4id).xp['力学'], money: st.money };
  st.campUnlocked = true;
  check(G.act('camp', '力学', s1id, { campType: 'module' }) === true, '冲刺外培失败');
  check(st.finalSprint.energy === 1, '外培应消耗 2 冲刺体力');
  check(before.money - st.money === 220 * 3, '外培应按 3 名入围者收费 ¥660（不摊薄、不含非决赛选手）：' + (before.money - st.money));
  check(stu(s1id).xp['力学'] > before.s1 && stu(s2id).xp['力学'] > before.s2 && stu(s3id).xp['力学'] > before.s3, '外培应对所有入围者生效');
  check(stu(s4id).xp['力学'] === before.s4, '非决赛选手不应获得外培收益');
}
check(z(sign(stu(s4id))) === z(snapStart.s4), '第1回合后非决赛选手 XP/压力仍不应变化');
check(st.groups[0].stamina === snapStart.g1 && st.groups[1].stamina === snapStart.g2, '冲刺行动不应消耗原组体力');
check(st.week === snapStart.week, '冲刺行动不应改变全局周');
check((st.weekPlan || []).length === 0, '冲刺行动不应写入原组课表计划（weekPlan）');
check(!st.trainedThisWeek || Object.keys(st.trainedThisWeek).length === 0, '冲刺行动不应标记原组已训练');
check(Array.isArray(st.finalSprint.history) && st.finalSprint.history.length === 4 && st.finalSprint.history.every(h => h.turn === 1), '冲刺历史应记录第1回合的4次行动：' + JSON.stringify(st.finalSprint.history));
function z(v) { return v; }

/* ========== 3. 第2回合：考试（模块 / 综合 / 自命题），写入成绩且无正式奖项 ========== */
check(E.finalSprintNextTurn() === true, '应能结束第1回合进入第2回合');
check(st.finalSprint.turn === 2 && st.finalSprint.energy === 6 && st.finalSprint.cardsLeft === 1, '第2回合应重置体力且剩余回合应为1：' + JSON.stringify({turn:st.finalSprint.turn,energy:st.finalSprint.energy,cardsLeft:st.finalSprint.cardsLeft}));
check(st.week === 14, '进入第2冲刺回合不应推进全局周');
{
  // 准备自命题卷（需机构 + 外校教练；3回合出卷）
  st.contract = { id: 'tianli', dueWeek: 9999, lastSwitchWeek: 1, graceLeft: 0 };
  const coach = { id: 'c1', name: '李老师', level: 1, groupId: 'g1', training: null, degraded: false };
  st.coachList = [coach];
  E.ensureSelfCoachSetting(coach);
  coach.setting.xp = 0; coach.setting.level = E.selfSettingLevel(0);
  const rp = E.startSelfPaperProject({ authorCoachId: 'c1', scope: 'module', module: '力学', styleFocus: 'balanced', difficulty: 'prelim' });
  check(rp && rp.ok, '准备自命题卷失败：' + (rp && rp.msg));
  E.tickSelfPaperProject(); E.tickSelfPaperProject(); E.tickSelfPaperProject();
  const paper = (st.authoredPapers || [])[(st.authoredPapers || []).length - 1];
  check(paper && paper.paper, '自命题卷未完成');
  st.ui.selfPaperId = paper.id;
  st.money = 10000; st.reputation = 10; st.fame = 10;
  st.ui.diff = 'prelim';
  st.heat = {};
  const s4Before = sign(stu(s4id));
  const rep0 = st.reputation, fame0 = st.fame;
  // 模块考试
  let m0 = st.money;
  check(G.act('moduleExam', '力学', s1id) === true, '冲刺模块考试失败');
  check(st.finalSprint.energy === 4, '模块考试应消耗 2 冲刺体力');
  check(m0 - st.money === 100, '首场模块考试应正常收费 ¥100：' + (m0 - st.money));
  let le = st.lastExam;
  check(le && le.kind === 'module' && le.sprint === true && le.groupName === '决赛冲刺' && le.groupId === 'finalSprint', '模块考试成绩应标记为决赛冲刺：' + JSON.stringify(le && {kind:le.kind,sprint:le.sprint,groupName:le.groupName,groupId:le.groupId}));
  check(le.entries.map(e => e.sid).sort().join(',') === [s1id,s2id,s3id].sort().join(','), '模块考试只应包含 3 名入围者');
  check(le.week === 14 && st.week === 14, '冲刺考试 week 应保持 10 月第2回合');
  check(st.weekExams.length === 1 && st.weekExams[0] === le, '模块考试应写入 weekExams');
  check(st.money === m0 - 100 && st.reputation === rep0 && st.fame === fame0, '冲刺考试不应发正式奖金/关系点/名声');
  check(!le.reward && !le.awards, '冲刺考试不应有正式奖项字段');
  check(st.heat && Object.keys(st.heat).length === 1, '外购模块考试应正常累计热度');
  // 综合考试（不同热度键）
  m0 = st.money;
  check(G.act('fullExam', '力学', s1id) === true, '冲刺综合考试失败');
  check(st.finalSprint.energy === 2, '综合考试应消耗 2 冲刺体力');
  check(m0 - st.money === 130, '首场综合考试应正常收费 ¥130：' + (m0 - st.money));
  le = st.lastExam;
  check(le && le.kind === 'full' && le.sprint === true && le.groupName === '决赛冲刺' && le.entries.length === 3, '综合考试成绩应标记为决赛冲刺且仅含入围者');
  check(st.weekExams.length === 2 && st.weekExams[1] === le, '综合考试应写入 weekExams');
  check(Object.keys(st.heat).length === 2, '综合考试应再累计一个独立热度键');
  check(st.reputation === rep0 && st.fame === fame0, '综合考试不应发正式关系点/名声');
  // 自命题考试：免费、不计热度、作者按实际参考入围人数得经验
  const xpAuthor0 = coach.setting.xp;
  const heatBeforeSelf = JSON.stringify(st.heat);
  m0 = st.money;
  check(G.act('selfExam', '力学', s1id) === true, '冲刺自命题考试失败');
  check(st.finalSprint.energy === 0, '自命题考试应消耗 2 冲刺体力');
  le = st.lastExam;
  check(le && le.kind === 'self' && le.sprint === true && le.groupName === '决赛冲刺' && le.entries.length === 3, '自命题考试成绩应标记为决赛冲刺且仅含入围者');
  check(st.money === m0, '自命题考试不应收费');
  check(JSON.stringify(st.heat) === heatBeforeSelf, '自命题考试不应累计外购卷热度');
  check(coach.setting.xp > xpAuthor0, '自命题作者应按实际参考入围人数获得命题经验：' + xpAuthor0 + ' → ' + coach.setting.xp);
  check(st.weekExams.length === 3 && st.weekExams.every(x => x.sprint === true && x.groupName === '决赛冲刺'), '三场冲刺考试应全部进入 weekExams');
  check(z(sign(stu(s4id))) === z(s4Before), '考试后非决赛选手 XP/压力仍不应变化');
  check(st.reputation === rep0 && st.fame === fame0, '三场考试后不应增加关系点/名声');
}
check(st.week === 14 && st.finalSprint.energy === 0, '第2回合用尽体力后仍停留在10月，等待结束冲刺');

/* ========== 4. 放松：散步选 1 名入围者 / 体育 / 吃饭；减压不波及非决赛选手 ========== */
{
  st.finalSprint.energy = 6;
  [s1id,s2id,s3id,s4id].forEach(id => { stu(id).stress = 80; });
  const xpS2 = sumXp(stu(s2id));
  check(G.act('walk', '力学', s1id) === true, '冲刺散步失败');
  check(st.finalSprint.energy === 5, '散步应消耗 1 冲刺体力');
  check(stu(s1id).stress < 80 && stu(s2id).stress === 80 && stu(s3id).stress === 80 && stu(s4id).stress === 80, '散步应只降低所选入围者的压力');
  check(sumXp(stu(s2id)) === xpS2, '冲刺散步不应触发“其他人顺带自习”（非目标入围者也不应被动涨知识）');
  const before = [s1id,s2id,s3id,s4id].map(id => stu(id).stress);
  check(G.act('sport', '力学', s1id) === true, '冲刺体育失败');
  check(st.finalSprint.energy === 4, '体育应消耗 1 冲刺体力');
  check(stu(s1id).stress <= before[0] && stu(s2id).stress < before[1] && stu(s3id).stress < before[2] && stu(s4id).stress === before[3], '体育应降低所有入围者压力、不影响非决赛选手（已为0的不会变负）');
  const before2 = [s1id,s2id,s3id,s4id].map(id => stu(id).stress);
  const money0 = st.money;
  check(G.act('meal', '力学', s1id) === true, '冲刺吃饭失败');
  check(st.finalSprint.energy === 3, '吃饭应消耗 1 冲刺体力');
  check(money0 - st.money === 180, '吃饭应按正常规则扣 ¥180：' + (money0 - st.money));
  check(stu(s1id).stress <= before2[0] && stu(s2id).stress < before2[1] && stu(s3id).stress < before2[2] && stu(s4id).stress === before2[3], '吃饭应降低所有入围者压力、不影响非决赛选手（已为0的不会变负）');
}

/* ========== 5. 结束/放弃冲刺：进入 11 月全国决赛，未用体力作废，不额外触发周结算 ========== */
{
  const weekLogs = st.log.length;
  const before = { money: st.money, rep: st.reputation, weekPlan: (st.weekPlan||[]).length };
  E.finishFinalSprintAndAdvance(false);
  check(st.week === 15, '冲刺结束应进入 11 月第1回合（W15）：' + st.week);
  check(st.finalSprint === null, '进入11月后冲刺状态应清空');
  check(st.log.slice(weekLogs).some(l => /进入 11 月/.test(l.text)), '结束冲刺应写日志');
  check(!st.contests['1:nation'] || !st.contests['1:nation'].done, '结束冲刺后只到 11 月第1回合，全国决赛尚未结算');
  G.advance(); // 结算 W15：全国决赛
  check(st.contests['1:nation'] && st.contests['1:nation'].done, '11月第1回合应结算全国决赛');
  check(st.week === 16, '11月全国决赛结束后应到 W16：' + st.week);
  check(st.finalSprint === null, '全国决赛后不应残留冲刺状态');
}

/* ========== 5b. 自动推进：在 10 月最后正常回合后自动暂停于决赛冲刺 ========== */
{
  G.reset({ neutral: true, seed: 31 });
  const sa = G.getState(); quiet(sa);
  sa.capacity = 12; sa.money = 100000; sa.schoolClass = 2;
  sa.students.forEach(s => { s.xp = Object.fromEntries(C.MODULES.map(m => [m, 2050])); s.prof = Object.fromEntries(C.MODULES.map(m => [m, 100])); s.styleProf = Object.fromEntries(C.STYLE_DEFS.map(x => [x.id, 100])); s.stress = 0; s.sick = false; s.leave = 0; s.talents = []; });
  sa.clock.auto = true; sa.clock.suspended = false;
  sa.clock.pauseSettings = { contest: false, academic: false, eval: false, money: false, stress: false, retire: false, reform: false, summary: false };
  const r = E.advanceAuto(20);
  check(r.pause && r.pause.key === 'finalSprint', '自动推进应在10月最后正常回合后暂停于决赛冲刺：' + JSON.stringify(r.pause));
  check(sa.week === 14 && sa.finalSprint && sa.finalSprint.phase === 'active', '自动暂停时应停在 W14 且冲刺已激活：' + sa.week + '/' + (sa.finalSprint && sa.finalSprint.phase));
  check(sa.contests['1:prov'] && sa.contests['1:prov'].done, '自动推进应先完成省复赛');
  check(!sa.contests['1:nation'] || !sa.contests['1:nation'].done, '自动暂停时不应已经结算全国决赛');
  check(E.finalSprintHealthy().length > 0 && sa.finalSprint.energy === E.finalSprintMaxEnergy(), '自动暂停后冲刺应已回满共享体力');
}

/* ========== 6. 无入围者：10 月只有正常 2 回合，直接进入 11 月，不出现冲刺 ========== */
{
  G.reset({ neutral: true, seed: 8 });
  const s2 = G.getState(); quiet(s2);
  s2.contests['1:prov'] = { done: true, qualifiedIds: [], results: [], awards: {}, teamIds: [], passedIds: [] };
  s2.contests['1:city'] = { done: true, passedIds: [], results: [], awards: {} };
  s2.contests['1:nation'] = { done: true, results: [], awards: {}, qualifiedIds: [], teamIds: [], passedIds: [] };
  s2.week = 13; // 10月第1回合
  G.advance(); // → W14（正常第2回合）
  check(s2.week === 14 && !s2.finalSprint, '无入围者 W13→W14 不应开启冲刺：' + s2.week);
  G.advance(); // W14 → W15
  check(s2.week === 15 && !s2.finalSprint, '无入围者 10 月正常2回合后应直接到 11 月：' + s2.week);
}

/* ========== 7. 后期实验课/实验外培：改革预告后（第4学年）实验已解锁，冲刺也可安排 ========== */
{
  G.reset({ neutral: true, seed: 21 });
  const s3 = G.getState(); quiet(s3);
  s3.capacity = 12; s3.money = 100000; s3.schoolClass = 2; s3.campUnlocked = true; s3.facilities.lab = 1;
  s3.groups.push({ id: 'g2', name: '冲刺2组', stamina: 3, schedule: [] });
  s3.students[0].groupId = 'g1';
  s3.students.slice(1).forEach(s => { s.groupId = 'g2'; });
  s3.students.forEach(s => { s.sick = false; s.leave = 0; s.stress = 20; });
  const ids3 = s3.students.map(s => s.id);
  const [a1, a2, a3, a4] = ids3;
  const got = id => s3.students.find(s => s.id === id);
  s3.week = 110; // 第4学年 10 月第2/2回合
  s3.contests['4:prov'] = { done: true, qualifiedIds: [a1, a2, a3], results: [], awards: {}, teamIds: [], passedIds: [] };
  s3.finalSprint = { season: 4, qualified: [a1, a2, a3], cardsLeft: 2, phase: 'pending', turn: 1, maxEnergy: 3, energy: 0, history: [] };
  check(E.experimentUnlocked() === true, '第4学年实验应已解锁（预告期）');
  G.advance(); // 在 W110 开启冲刺
  check(s3.week === 110 && s3.finalSprint && s3.finalSprint.phase === 'active' && s3.finalSprint.energy === 6, '第4学年 W110 应开启冲刺并共享 6 体力：' + JSON.stringify(s3.finalSprint));
  const exp0 = [a1,a2,a3,a4].map(id => ({ xp: got(id).xp['实验操作'] || 0, prof: got(id).prof['实验操作'] || 0 }));
  check(G.act('experiment', '力学', a1) === true, '冲刺实验课失败');
  check(s3.finalSprint.energy === 5, '实验课应消耗 1 冲刺体力');
  check([a1,a2,a3].every((id,i) => (got(id).xp['实验操作']||0) > exp0[i].xp), '实验课应对所有入围者生效');
  check((got(a4).xp['实验操作']||0) === exp0[3].xp && (got(a4).prof['实验操作']||0) === exp0[3].prof, '实验课不应作用于非决赛选手');
  const m0 = s3.money;
  check(G.act('camp', C.EXPERIMENT.module, a1, { campType: 'exp' }) === true, '冲刺实验外培失败');
  check(s3.finalSprint.energy === 3, '实验外培应消耗 2 冲刺体力');
  check(m0 - s3.money === 260 * 3, '实验外培应按 3 名入围者收费 ¥780：' + (m0 - s3.money));
  check([a1,a2,a3].every((id,i) => (got(id).xp['实验操作']||0) > exp0[i].xp), '实验外培应对所有入围者生效');
  check((got(a4).xp['实验操作']||0) === exp0[3].xp, '实验外培不应作用于非决赛选手');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 决赛冲刺（省复赛入围/10月后开启/共享最高组体力/仅入围者/学习考试放松/成绩标记/不推进全局周/自动暂停/无入围跳过/实验课）');
