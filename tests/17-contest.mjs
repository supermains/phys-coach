// 正式比赛：两学年各三轮，逐级晋级；高一落榜不退役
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
const API = sb.window.GameEngine.api;
const C = G.constants;
const STYLES = C.STYLE_DEFS;
const MODS = C.MODULES;
// 这个测试只验证“预赛→复赛→决赛”的晋级链路，不验证平衡；
// 把赛场调回弱场，避免 A 级学生在强赛场下拿不到省一导致测试随难度漂移。
C.CONTEST_FIELDS.prov.elite.mean = 120;
C.CONTEST_FIELDS.nation.mean = 87;
C.CONTEST_FIELDS.nation.sd = 17.7;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };
const calm = () => G.getState().students.forEach(s => { s.stress = 0; s.sick = false; });
// 本测试只验证比赛晋级链路；若10月触发决赛冲刺，直接放弃冲刺进入11月
const step = () => { calm(); G.advance(); if (G.getState().finalSprint && G.getState().finalSprint.phase === 'active') API.finishFinalSprintAndAdvance(true); };

G.reset({ neutral: true });
G.getState().money = 50000;
const startN = G.getState().students.length;
G.getState().students.forEach(s => {
  s.xp = Object.fromEntries(MODS.map(m => [m, 2050]));
  s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
  s.styleProf = Object.fromEntries(STYLES.map(st => [st.id, 100]));
  s.stress = 0;
});

for (let i = 0; i < 18; i++) step();
const y1 = G.getState();
check(y1.contests['1:city'] && y1.contests['1:city'].done, '第一学年市预赛没举行');
check(y1.contests['1:prov'] && y1.contests['1:prov'].done, '第一学年省复赛没举行');
check(y1.contests['1:nation'] && y1.contests['1:nation'].done, '第一学年全国决赛没举行');
check(y1.students.length === startN, '高一阶段出现了退役：' + y1.students.length + '/' + startN);

for (let i = 18; i < 44; i++) step();
const st = G.getState();

check(st.contests['2:city'] && st.contests['2:city'].done, '第二学年市预赛没举行');
check(st.contests['2:prov'] && st.contests['2:prov'].done, '第二学年省复赛没举行');

const prov1 = st.contests['1:prov'];
check((prov1.awards['一等'] || []).length > 0, '第一学年省赛没有一等奖');
check(prov1.qualifiedIds.every(id => prov1.results.some(r => r.sid === id && r.award === '一等')), '晋级的不是一等奖');
const nat1 = st.contests['1:nation'];
check(nat1.results.every(r => prov1.qualifiedIds.includes(r.sid)), '有人越级参加全国决赛');

// 第二学年开始后才会退役
check(st.students.length <= 16, '学生数异常：' + st.students.length);

check(st.money > 50000, '比赛奖励没有到账：' + st.money);

/* ---------- 省队 / 集训队统计：与 contestHistory 的奖项口径一致 ---------- */
{
  const hist = st.contestHistory || [];
  const teamStat = hist.filter(h => h.id === 'prov').reduce((n, h) => n + (h.qualifiedIds || []).length, 0);
  const campStat = hist.filter(h => h.id === 'nation').reduce((n, h) => n + (h.teamIds || []).length, 0);
  const goldStat = hist.filter(h => h.id === 'nation').reduce((n, h) => n + ((h.awards && h.awards['金牌']) || []).length, 0);
  check(st.stats.team === teamStat, `省队统计与赛场记录不一致：${st.stats.team} vs ${teamStat}`);
  check(st.stats.camp === campStat, `集训队统计与赛场记录不一致：${st.stats.camp} vs ${campStat}`);
  check(st.stats.natGold === goldStat, `金牌统计与赛场记录不一致：${st.stats.natGold} vs ${goldStat}`);
}

/* ---------- 教练经验：省一×15、省队×30、集训队×60（隔离到单场结算） ---------- */
{
  // 临时改成“只要参赛就一等奖/进省队”的弱场，保证计数确定
  const orig = C.CONTEST_FIELDS.prov;
  C.CONTEST_FIELDS.prov = { n: 0, mean: 0, sd: 0, cuts: [['一等', 1.0]], advance: 1.0 };
  G.reset({ neutral: true });
  const s2 = G.getState();
  s2.money = 50000; s2.coach.xp = 0;
  s2.students.forEach(x => { x.xp = Object.fromEntries(MODS.map(m => [m, 2050])); x.stress = 0; x.sick = false; });
  s2.contests['1:city'] = { done: true, passedIds: s2.students.map(x => x.id), results: [] };
  s2.week = 11;   // 省复赛在9月第3回合结算
  const xp0 = s2.coach.xp;
  G.advance();
  C.CONTEST_FIELDS.prov = orig;
  const prov = s2.contests['1:prov'];
  const n = prov.results.length;
  const provFirst = (prov.awards['一等'] || []).length;
  const team = (prov.qualifiedIds || []).length;
  check(n === s2.students.length, '省复赛没有全员参加：' + n);
  check(provFirst === n, '省复赛一等奖计数不对：' + provFirst + '/' + n);
  check(team === n, '省复赛省队计数不对：' + team + '/' + n);
  const expected = 4 + provFirst * 15 + team * 30;   // 4 = 每周固定经验
  check(s2.coach.xp - xp0 === expected, `省赛教练经验不对：+${s2.coach.xp - xp0}，应为 +${expected}（省一 ${provFirst} / 省队 ${team}）`);
  check(s2.coach.milestones.firstProvFirst === true, '首次省一里程碑没有由真实比赛触发');
  check(s2.coach.milestones.firstTeam === true, '首次省队里程碑没有由真实比赛触发');
  check(s2.artSeen.first_prov_first === true, '首次省一插画没有由真实比赛触发');
  check(s2.artSeen.first_team === true, '首次省队插画没有由真实比赛触发');
}
{
  const orig = C.CONTEST_FIELDS.nation;
  C.CONTEST_FIELDS.nation = { n: 0, mean: 0, sd: 0, medal: [['金牌', 1.0]], advance: 1.0 };
  G.reset({ neutral: true });
  const s3 = G.getState();
  s3.money = 50000; s3.coach.xp = 0;
  s3.students.forEach(x => { x.xp = Object.fromEntries(MODS.map(m => [m, 2050])); x.stress = 0; x.sick = false; });
  s3.contests['1:prov'] = { done: true, qualifiedIds: s3.students.map(x => x.id), results: [] };
  s3.week = 15;   // 全国决赛在11月第1回合结算
  const xp0 = s3.coach.xp;
  G.advance();
  C.CONTEST_FIELDS.nation = orig;
  const nat = s3.contests['1:nation'];
  const n = nat.results.length;
  const gold = (nat.awards['金牌'] || []).length;
  const camp = (nat.teamIds || []).length;
  check(gold === n && camp === n, `决赛金牌/集训队计数不对：金 ${gold}/${n}，队 ${camp}/${n}`);
  const expected = 4 + camp * 60;   // 决赛不产生省一/省队，教练经验只看集训队
  check(s3.coach.xp - xp0 === expected, `决赛教练经验不对：+${s3.coach.xp - xp0}，应为 +${expected}（金牌 ${gold} / 集训队 ${camp}）`);
  check(s3.coach.milestones.firstCamp === true, '首次集训队里程碑没有由真实比赛触发');
  check(s3.artSeen.first_gold === true, '金牌插画没有由真实比赛触发');
  check(s3.artSeen.first_camp === true, '集训队插画没有由真实比赛触发');
}

/* ---------- 病假 / 请假学生不参加省赛 / 决赛 ---------- */
{
  G.reset({ neutral: true });
  const s5 = G.getState();
  s5.money = 50000;
  s5.students.forEach(x => { x.joinWeek = 1; x.xp = Object.fromEntries(MODS.map(m => [m, 2050])); x.stress = 0; x.sick = false; x.leave = 0; });
  const sick = s5.students[0], away = s5.students[1];
  sick.sick = true; away.leave = 2;
  s5.contests['1:city'] = { done: true, passedIds: s5.students.map(x => x.id), results: [] };
  s5.week = 11;
  G.advance();
  const prov = s5.contests['1:prov'];
  const provIds = (prov.results || []).map(r => r.sid);
  check(!provIds.includes(sick.id), '病假学生参加了省赛');
  check(!provIds.includes(away.id), '请假学生参加了省赛');
  check(provIds.length === s5.students.length - 2, '健康学生没有全部参加省赛：' + provIds.length + '/' + (s5.students.length - 2));
}
{
  G.reset({ neutral: true });
  const s6 = G.getState();
  s6.money = 50000;
  s6.students.forEach(x => { x.joinWeek = 1; x.xp = Object.fromEntries(MODS.map(m => [m, 2050])); x.stress = 0; x.sick = false; x.leave = 0; });
  const sick2 = s6.students[0], away2 = s6.students[1];
  sick2.sick = true; away2.leave = 2;
  s6.contests['1:prov'] = { done: true, qualifiedIds: s6.students.map(x => x.id), results: [] };
  s6.week = 15;
  G.advance();
  const nat2 = s6.contests['1:nation'];
  const natIds = (nat2.results || []).map(r => r.sid);
  check(!natIds.includes(sick2.id), '病假学生参加了全国决赛');
  check(!natIds.includes(away2.id), '请假学生参加了全国决赛');
  check(natIds.length === s6.students.length - 2, '健康学生没有全部参加全国决赛：' + natIds.length + '/' + (s6.students.length - 2));
}

/* ---------- 高三被淘汰：本场战绩先写入 contestLog，退役/校友不丢奖 ---------- */
{
  G.reset({ neutral: true });
  const s4 = G.getState();
  s4.week = 79;   // 第 3 学年全国决赛（第 79 回合，11月第1回合），全员高三
  s4.money = 80000;
  s4.students.forEach(x => {
    x.joinWeek = 1;
    x.xp = Object.fromEntries(MODS.map(m => [m, 0]));   // 低分：拿铜牌但进不了集训队
    x.stress = 0; x.sick = false;
  });
  const loser = s4.students[0];
  s4.contests['3:city'] = { done: true, passedIds: [loser.id], results: [] };
  s4.contests['3:prov'] = { done: true, qualifiedIds: [loser.id], results: [] };
  G.advance();
  const nat = s4.lastContest;
  check(nat && nat.id === 'nation', '第 79 回合全国决赛没有举行：' + (nat && nat.id));
  const row = (nat.results || []).find(r => r.sid === loser.id);
  check(row && row.award === '铜牌', '低分高三生没有拿到决赛铜牌：' + (row && row.award));
  check(!(nat.teamIds || []).includes(loser.id), '低分高三生不该进集训队');
  check(!s4.students.some(x => x.id === loser.id), '高三被淘汰后仍留在队里');
  check((s4.contestHistory || []).some(h => h.id === 'nation' && (h.results || []).some(r => r.sid === loser.id && r.award === '铜牌')), 'contestHistory 丢失高三最后一场战绩');
  const alumni = (s4.alumni || []).find(a => a.name === loser.name);
  check(!!alumni, '高三被淘汰后没有写校友记录');
  check(alumni && alumni.award === '铜牌', '校友记录丢失本场奖牌：' + (alumni && alumni.award));
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 两学年比赛（预赛→复赛→决赛 / 高一不退役 / 奖励）');
