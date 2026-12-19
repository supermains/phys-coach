// 季度邀请赛 B 方案：时间点 / 金牌联盟全省前25资格 / 参赛学生所在组各付整周体力 / 奖励 / 一次
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); }, addEventListener() {} };
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, C = G.constants, MODS = C.MODULES;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const maxAll = st => st.students.forEach(s => {
  s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0;
  s.xp = Object.fromEntries(MODS.map(m => [m, 2050]));
  s.prof = Object.fromEntries(MODS.map(m => [m, 100]));
  s.styleProf = Object.fromEntries(C.STYLE_DEFS.map(x => [x.id, 100]));
});
const setGroupFull = st => st.groups.forEach(g => { g.stamina = C.groupStaminaMax(g); });

/* 时间点 */
G.reset({ neutral: true });
check(G.invitationAt(4)?.id === 'gold' && G.invitationAt(14)?.id === 'qihui' && G.invitationAt(20)?.id === 'panzhu', '邀请赛时间点不对');
check(G.invitationAt(5) === null && G.invitationAt(6) === null, '非邀请赛周不应出现邀请赛');

/* 金牌联盟=全省前25：满配学生可进；资格名单受前25限制 */
G.reset({ neutral: true });
{
  const st = G.getState(); st.week = 4; maxAll(st);
  const info = G.invitationInfo();
  check(info && info.inv.id === 'gold', '第4周应是金牌联盟');
  check(info.list.length >= 1 && info.list.length <= C.INVITE_GOLD_TOP, `前25资格名单异常：${info.list.length}`);
  check(info.list.length <= st.students.length && info.list.every(s => st.students.includes(s)), '资格名单含非法学生');
  check(info.groupCaps.length >= 1 && info.cap === info.groupCaps.reduce((n, g) => n + g.cap, 0), '参赛组体力统计不对');
}
/* B：所有符合资格学生参赛；参赛学生所在组各扣整周体力，未参与组不动；未入选同组有顺带自习 */
G.reset({ neutral: true });
{
  const st = G.getState(); st.week = 4; maxAll(st);
  st.groups.push({ id: 'g2', name: '2 组', stamina: 3, schedule: [] });
  st.students[1].groupId = 'g2'; st.students[2].groupId = 'g2';
  setGroupFull(st);
  const info = G.invitationInfo();
  const beforeMoney = st.money, beforeRep = st.reputation, beforeFame = st.fame;
  const paidIds = info.groups.map(g => g.id);
  check(paidIds.length === 2, '两个组都应有符合资格学生：' + JSON.stringify(info.groupCaps));
  const prof0 = MODS.map(m => st.students[0].prof[m]);
  const ok = G.runInvitational('gold');
  check(ok === true, '参赛应成功');
  check(paidIds.every(id => st.groups.find(g => g.id === id).stamina === 0), '参赛学生所在组应全部清空体力');
  check(st.money > beforeMoney && st.reputation >= beforeRep && st.fame >= beforeFame, '邀请赛奖励没有到账');
  check(MODS.some(m => st.students[0].prof[m] > 50), '应随机抬升一个模块熟练');
  check(st.lastInvite && st.lastInvite.id === 'gold' && st.lastInvite.paidGroups.length === 2 && st.lastInvite.participants === info.list.length, 'lastInvite 未记录参赛组/人数');
  check(st.inviteDone === 4, '应记录本周已参赛');
  check(G.runInvitational('gold') === false, '同一周不能参赛两次');
}
/* 未参与组不动（只让g2有资格学生：把g1学生移走） */
G.reset({ neutral: true });
{
  const st = G.getState(); st.week = 14; maxAll(st);
  st.groups.push({ id: 'g2', name: '2 组', stamina: 3, schedule: [] });
  st.students.forEach(s => { s.groupId = 'g2'; });
  setGroupFull(st);
  const info = G.invitationInfo();
  check(info.groups.length === 1 && info.groups[0].id === 'g2', '应只有 g2 参赛');
  const ok = G.runInvitational('qihui');
  check(ok === true, '启慧邀请赛应成功');
  check(st.groups.find(g => g.id === 'g2').stamina === 0 && st.groups.find(g => g.id === 'g1').stamina === C.groupStaminaMax(st.groups[0]), '未参与组不应被扣体力');
}
/* 体力不满不能参赛 */
G.reset({ neutral: true });
{
  const st = G.getState(); st.week = 14;
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0; });
  st.stamina = 1;
  check(G.runInvitational('qihui') === false, '体力不满时不能参赛');
}
/* 月度成长评审 */
G.reset({ neutral: true });
{
  const st = G.getState();
  st.students.forEach(s => { s.joinWeek = -40; s.sick = false; s.leave = false; s.stress = 0; });
  G.runMonthlyReview();
  const repBefore = st.reputation;
  st.students.forEach(s => { s.xp = Object.fromEntries(MODS.map(m => [m, 1200])); });
  G.runMonthlyReview();
  check(st.reputation > repBefore, `成长评审应发关系点，实际 +${st.reputation - repBefore}`);
  check(st.log.some(l => l.text.includes('月度评审')), '日志应有月度评审记录');
}
if (fail.length) { console.error('FAIL 邀请赛/成长评审：\n - ' + fail.join('\n - ')); process.exit(1); }
console.log('PASS 邀请赛/成长评审：时间点/前25资格/B方案按组清体力/未参与组不动/奖励/一次/评审 全部通过');
