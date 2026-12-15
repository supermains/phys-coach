// 赛事实时回放 + 放榜数据：真实标记 / 分数线 / 回放一致性与状态类天赋过程影响（不改总分）
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'help', 'events', 'art', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const E = sb.window.GameEngine.api;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

/* ---------- 构造回放：结果先定 / 一致性 / marks 真实反映 ---------- */
const paper = [
  { no: 1, module: '力学', style: 'est', tier: 'B', points: 40 },
  { no: 2, module: '电磁学', style: 'sym', tier: 'B', points: 40 },
  { no: 3, module: '热学', style: 'est', tier: 'C', points: 40 },
  { no: 4, module: '光学', style: 'sym', tier: 'B', points: 40 }
];
const mkQ = (q, score, exp, tag) => ({ no: q.no, module: q.module, style: q.style, tier: q.tier, points: q.points, score, exp: exp == null ? score : exp, tag: tag || '' });
const mkRes = (sid, name, qs, total, extra) => Object.assign({
  sid, name, total, qs, talents: [], marks: { blanks: [], stageFright: 1, adrenaline: 1, route: 1, highStress: false }, stressNow: 0
}, extra || {});
const baseRec = {
  id: 'city', name: '市预赛', week: 5, paper,
  results: [
    mkRes('a', '甲', [mkQ(paper[0], 40, 36, 'up'), mkQ(paper[1], 32, 30, ''), mkQ(paper[2], 0, 0, 'down'), mkQ(paper[3], 20, 24, 'down')], 96,
      { talents: ['genius', 'adrenaline'], marks: { blanks: [], stageFright: 1, adrenaline: 1.08, route: 1.04, highStress: false } }),
    mkRes('b', '乙', [mkQ(paper[0], 30, 30, ''), mkQ(paper[1], 0, 0, 'down'), mkQ(paper[2], 0, 12, 'down'), mkQ(paper[3], 16, 16, '')], 46,
      { talents: ['daiyu', 'night_owl'], stressNow: 75, marks: { blanks: [2], stageFright: 1, adrenaline: 1, route: 1, highStress: true } }),
    mkRes('c', '丙', [mkQ(paper[0], 0, 20, 'down'), mkQ(paper[1], 24, 24, ''), mkQ(paper[2], 16, 12, 'up'), mkQ(paper[3], 8, 8, '')], 46,
      { talents: ['night_owl', 'optimist'], stressNow: 40, marks: { blanks: [], stageFright: 1, adrenaline: 1, route: 0.96, highStress: false } }),
    mkRes('d', '丁', [mkQ(paper[0], 40, 36, ''), mkQ(paper[1], 24, 24, ''), mkQ(paper[2], 0, 0, 'down'), mkQ(paper[3], 16, 16, '')], 80,
      { talents: ['tough'], stressNow: 80, marks: { blanks: [], stageFright: 1, adrenaline: 1, route: 1, highStress: true } })
  ]
};
const r1 = E.buildLiveReplay('contest', baseRec, {});
const r2 = E.buildLiveReplay('contest', baseRec, {});
check(JSON.stringify(r1) === JSON.stringify(r2), '回放不是确定性的（两次生成不一致）');
check(r1.ticks === 36 && r1.durationMin === 180, `市预赛时长/轮数不对（应统一 3 小时）：${r1.durationMin} 分 / ${r1.ticks} 轮`);
check(r1.students.length === 4, '回放学生数与参赛人数不一致');
for (const st of r1.students) {
  const en = baseRec.results.find(x => x.sid === st.sid);
  check(st.frames.length === r1.ticks, `${st.name} 帧数不等于轮数`);
  check(st.frames[st.frames.length - 1].score === en.total, `${st.name} 最后一帧总分 ${st.frames[st.frames.length - 1].score} ≠ 真实总分 ${en.total}`);
  // 分数单调不减；仅允许最后一轮出现负向「最终核算」（怯场/路线修正）
  for (let t = 1; t < st.frames.length; t++) {
    const lastTickNegative = t === st.frames.length - 1 && st.events.some(e => e.type === 'adjust' && (e.score || 0) < 0);
    if (!lastTickNegative) check(st.frames[t].score >= st.frames[t - 1].score, `${st.name} 第 ${t} 轮分数回退`);
  }
  // 每题增量之和 == qs.score
  const inc = {};
  st.events.forEach(e => { if (e.type === 'score' || e.type === 'full') inc[e.no] = (inc[e.no] || 0) + (e.score || 0); });
  en.qs.forEach(q => check((inc[q.no] || 0) === q.score, `${st.name} T${q.no} 回放增量 ${inc[q.no] || 0} ≠ ${q.score}`));
  // 所有事件时间在 [0, ticks-1]
  st.events.forEach(e => check(e.tick >= 0 && e.tick <= r1.ticks - 1, `${st.name} 事件 tick 越界：${e.tick}`));
}
// 真实标记出现在日志中
const evOf = sid => r1.students.find(x => x.sid === sid).events;
const txt = arr => arr.map(e => e.text).join('|');
check(/心算惯犯 触发/.test(txt(evOf('b'))), '心算惯犯判零没有出现在回放里');
check(/肾上腺素使用者 激发/.test(txt(evOf('a'))) && /×1\.08/.test(txt(evOf('a'))), '肾上腺素激发/倍率没有出现在回放里');
check(/路线修正 ×1\.04 \+4/.test(txt(evOf('a'))), '路线修正没有出现在最终核算里（甲应为 +4）');
check(/路线修正 ×0\.96 -2/.test(txt(evOf('c'))), '路线修正没有出现在最终核算里（丙应为 -2）');
check(/超常发挥/.test(txt(evOf('a'))), '超常发挥事件缺失');
check(/发挥失常/.test(txt(evOf('a'))) || /发挥失常/.test(txt(evOf('b'))), '发挥失常事件缺失');
// 乙：daiyu + 高压 → 跳过 0 分题 T3（并保留最终 0 分）；丙：无负面 → 不跳过
const evB = evOf('b'), evC = evOf('c');
check(evB.some(e => e.type === 'skip' && e.no === 3), '林黛玉/高压没有导致过程上的跳题');
check(!evC.some(e => e.type === 'skip'), '无负面天赋的学生不应被跳过题目');
check(txt(evB).includes('林黛玉') && txt(evB).includes('压力偏高'), '状态类天赋事件缺失（乙）');
check(txt(evC).includes('习惯性熬夜') && txt(evC).includes('乐天派'), '状态类天赋事件缺失（丙）');
const evD = evOf('d');
check(txt(evD).includes('抗压狂魔') && !evD.some(e => e.type === 'skip'), '抗压狂魔应稳住心态、不跳题');
// 甲：大神 → 更早做完并进入检查；不存在“提前交卷”
check(txt(evOf('a')).includes('归纳领域大神') && txt(evOf('a')).includes('开始检查'), '大神没有体现更快的做题节奏（应更早进入检查）');
check(!r1.logs.some(l => /提前交卷/.test(l.text)) && !r1.students.some(st => st.events.some(e => /提前交卷/.test(e.text))), '回放里不应出现“提前交卷”');
check(!r1.students.some(st => st.frames.some(f => f.done && f.cur)), '最后一轮不应仍在做题');
// 最终核算：总分对齐（甲：sum=92 vs total=92，路线 +4% 已计入 qs；delta=0 时不应出现核算行；乙/丙同理）
for (const st of r1.students) {
  const en = baseRec.results.find(x => x.sid === st.sid);
  const sum = en.qs.reduce((n, q) => n + q.score, 0);
  const hasAdjust = evOf(st.sid).some(e => e.type === 'adjust');
  check((sum === en.total) === !hasAdjust, `${st.name} 最终核算事件与差额不一致（sum=${sum}, total=${en.total}）`);
}
// 日志按时间排序
for (let i = 1; i < r1.logs.length; i++) check(r1.logs[i].tick >= r1.logs[i - 1].tick, '回放日志没有按时间排序');

/* ---------- 怯场者：考试有真实折扣；正式比赛只做状态提示（不改分） ---------- */
const examPaper = [ { no: 1, module: '力学', style: 'est', tier: 'B', points: 40 }, { no: 2, module: '电磁学', style: 'sym', tier: 'B', points: 40 } ];
const examRec = {
  kind: 'full', week: 3, diff: 'prelim', title: '综合考试 · 预赛', paper: examPaper,
  entries: [
    mkRes('x', '怯场生', [mkQ(examPaper[0], 30, 30, ''), mkQ(examPaper[1], 30, 30, '')], 56,
      { talents: ['stage_fright'], marks: { blanks: [], stageFright: 0.93, adrenaline: 1, route: 1, highStress: false } }),
    mkRes('y', '普通生', [mkQ(examPaper[0], 30, 30, ''), mkQ(examPaper[1], 30, 30, '')], 60,
      { talents: [], marks: { blanks: [], stageFright: 1, adrenaline: 1, route: 1, highStress: false } })
  ]
};
const er = E.buildLiveReplay('exam', examRec, {});
check(er.durationMin === 180 && er.ticks === 36, `周内考试时长不对（应统一 3 小时）：${er.durationMin} 分 / ${er.ticks} 轮`);
const ex = er.students.find(s => s.sid === 'x');
check(ex.frames[ex.frames.length - 1].score === 56, '怯场考试最终分未对齐真实总分 56');
check(txt(ex.events).includes('怯场者 发作') && txt(ex.events).includes('怯场修正 ×0.93'), '考试怯场发作/修正事件缺失');
check(ex.events.some(e => e.type === 'adjust' && e.score === -4), '怯场修正差额不对（应为 -4）');
const ey = er.students.find(s => s.sid === 'y');
check(ey.frames[ey.frames.length - 1].score === 60 && !txt(ey.events).includes('怯场'), '普通生回放不一致');

/* ---------- 引擎：真实比赛记录 marks / lines，且分数与旧逻辑一致（不额外消耗随机数） ---------- */
const calm = () => G.getState().students.forEach(s => { s.sick = false; s.stress = 5; });
function setupContest(id) {
  const st = G.getState();
  st.students.forEach(s => { s.xp = { 力学: 1300, 电磁学: 1300, 热学: 1300, 光学: 1300, 近代物理: 1300 }; s.prof = { 力学: 80, 电磁学: 80, 热学: 80, 光学: 80, 近代物理: 80 }; s.sick = false; s.stress = 5; s.talents = []; });
  const ids = st.students.map(s => s.id);
  st.students.forEach(s => { s.joinWeek = 1; });
  if (id !== 'city') st.contests['1:city'] = { done: true, passedIds: ids };
  if (id === 'nation') st.contests['1:prov'] = { done: true, qualifiedIds: ids };
  st.week = id === 'city' ? 5 : id === 'prov' ? 6 : 9;
  G.advance();
  return G.getState().lastContest;
}
G.reset({ neutral: true }); G.resetLive && G.resetLive();
G.getState().contestHistory = [];
const city = setupContest('city');
check(city.id === 'city' && Array.isArray(city.lines) && city.lines[0].name === '达标线' && city.lines[0].score === 96, '市预赛没有记录达标线');
const prov = setupContest('prov');
check(prov.id === 'prov' && Array.isArray(prov.lines), '省复赛没有记录分数线');
check(prov.lines.map(l => l.name).join(',') === '省一,省二,省队', '省复赛分数线名称不对：' + prov.lines.map(l => l.name).join(','));
check(prov.lines.every(l => l.rank >= 1 && l.total === prov.fieldSize && typeof l.score === 'number'), '省复赛分数线结构不对');
check(prov.lines[0].rank < prov.lines[1].rank && prov.lines[2].rank < prov.lines[0].rank, '省复赛分数线名次顺序不对');
const pr = E.buildLiveReplay('contest', prov, {});
for (const r of prov.results) {
  check(r.marks && Array.isArray(r.marks.blanks) && typeof r.marks.route === 'number', `${r.name} 缺少比赛真实标记`);
  check(Array.isArray(r.talents), `${r.name} 缺少天赋快照`);
  const st = pr.students.find(x => x.sid === r.sid);
  check(st && st.frames[st.frames.length - 1].score === r.total, `${r.name} 省复赛回放总分不一致`);
  (r.marks.blanks || []).forEach(no => check(r.qs.find(q => q.no === no).score === 0, `${r.name} 心算判零但 T${no} 不是 0 分`));
  if (r.marks.route !== 1) check(pr.students.find(x => x.sid === r.sid).events.some(e => e.type === 'adjust'), `${r.name} 路线修正没有核算事件`);
}
const nation = setupContest('nation');
check(nation.lines.map(l => l.name).join(',') === '金牌,银牌,集训队', '全国决赛分数线名称不对：' + nation.lines.map(l => l.name).join(','));
check(nation.results.every(r => ['金牌', '银牌', '铜牌'].includes(r.award)), '全国决赛奖牌记录异常');

/* ---------- 周内考试回放：真实写入 marks / talents，总分对齐 ---------- */
G.reset({ neutral: true });
{
  const st = G.getState();
  st.students.forEach(s => { s.weekActs = 7; s.sick = false; s.stress = 5; s.talents = ['stage_fright', 'mental_math']; s.xp = { 力学: 900, 电磁学: 900, 热学: 900, 光学: 900, 近代物理: 900 }; s.prof = { 力学: 70, 电磁学: 70, 热学: 70, 光学: 70, 近代物理: 70 }; });
  st.money = 9000; st.stamina = 3;
  G.act('fullExam', '力学', st.students[0].id);
  const ex = G.getState().lastExam;
  check(ex && ex.kind === 'full' && Array.isArray(ex.paper) && ex.entries.length > 0, '综合考试没有生成可回放的记录');
  const rr = E.buildLiveReplay('exam', ex, {});
  for (const en of ex.entries) {
    check(en.marks && typeof en.marks.stageFright === 'number', '考试没有记录怯场标记');
    check(Array.isArray(en.talents), '考试没有记录天赋快照');
    const st2 = rr.students.find(x => x.sid === en.sid);
    check(st2 && st2.frames[st2.frames.length - 1].score === en.total, `${en.name} 考试回放总分不一致`);
  }
  const withFright = ex.entries.find(e => e.talents.includes('stage_fright'));
  if (withFright) check(withFright.marks.stageFright < 1 && withFright.marks.stageFright >= 0.9, `怯场倍率异常：${withFright.marks.stageFright}`);
}

if (fail.length) {
  console.error('FAIL 赛事实时回放：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 赛事实时回放：marks / 分数线 / 回放一致性 / 状态类天赋过程影响 全部通过');
