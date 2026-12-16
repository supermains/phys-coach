// P0 修复：自动/手动拨款一致、pauseMoney 纯预测、赤字红线可见、管理技能事件折扣、省二退役档
import fs from 'node:fs';
import vm from 'node:vm';

const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main']
  .map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
};
const store = new Map();
const sb = {
  document,
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  confirm: () => true, console, location: { search: '', hash: '' }, navigator: { userAgent: 'node' }, URLSearchParams
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, API = sb.window.GameEngine.api, C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true, seed: 20261216 }); const st = G.getState(); st.eventsEnabled = false; return st; };
const noPause = () => ({ contest: false, academic: false, eval: false, money: false, stress: false, retire: false, reform: false, summary: false });
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };
const fundingOf = st => (st.log || []).filter(l => /教育局拨款/.test(l.text));

/* ========== 1. 自动 / 手动拨款一致（旧 bug：pauseMoney 提前发一次 + advanceWeek 再发，自动变成 2~3 倍） ========== */
{
  // 固定学校池与实力（避免随机生成学校导致拨款额差异），比较“拨款次数/周次/金额”
  const fundKey = st => fundingOf(st).map(l => l.w + ':' + (l.text.replace(/<[^>]+>/g, '').match(/¥(\d+)/) || [])[1]).join('|');
  const prepFund = () => { const s = reset(); API.ensureSchools(); s.schools.list.forEach((x, i) => { x.strength = 30 + i * 3; }); s.playerStrength = 48; return s; };
  const st = prepFund();
  for (let i = 0; i < 6; i++) G.advance();
  const mKey = fundKey(st);
  check(fundingOf(st).map(l => l.w).join(',') === '3,5', '手动 6 周内应在第 3、5 周各发一次拨款，实际：' + fundingOf(st).map(l => l.w).join(','));

  const st2 = prepFund();
  st2.clock.pauseSettings = noPause();
  const r = API.advanceAuto(6);
  check(r.weeks === 6, '自动 6 周没有走完：' + JSON.stringify(r));
  check(fundingOf(st2).length === 2, '自动 6 周应只发 2 次拨款，实际：' + fundingOf(st2).length);
  check(fundKey(st2) === mKey, `自动与手动拨款不一致：自动 ${fundKey(st2)} / 手动 ${mKey}`);

  // 逐周自动推进同样不能多拨
  const st3 = prepFund();
  st3.clock.pauseSettings = noPause();
  for (let i = 0; i < 6; i++) {
    const rr = API.advanceAuto(1);
    check(rr.weeks === 1, '逐周自动推进失败：' + JSON.stringify(rr));
  }
  check(fundKey(st3) === mKey, `逐周自动与手动拨款不一致：自动 ${fundKey(st3)} / 手动 ${mKey}`);
}

/* ========== 2. pauseMoney 纯预测：不发现金、不改经费/日志/lastFundingMonth ========== */
{
  reset();
  API.ensureSchools();
  const st = G.getState();
  st.week = 3;                     // 奇数周（本月拨款周）
  st.money = 5000;
  const snap = { money: st.money, lastFm: st.lastFundingMonth || 0, log: st.log.length, fund: st.funding ? st.funding.last : 0 };
  const p0 = API.autoBlockReason();
  check(p0 === null, '现金充足时不应报经费不足：' + JSON.stringify(p0));
  check(st.money === snap.money, 'pauseMoney 不应改变经费：' + st.money);
  check((st.lastFundingMonth || 0) === snap.lastFm, 'pauseMoney 不应改 lastFundingMonth');
  check(st.log.length === snap.log, 'pauseMoney 不应写日志');

  // 预计为负：文案要含“本周拨款”，且仍然不动钱
  st.money = 0;
  st.incomeCut = { pct: 0.99, weeks: 2 };
  st.coachList = [{ id: 'c1', name: '测试教练', level: 3, groupId: null, training: null, degraded: false }, { id: 'c2', name: '测试教练2', level: 3, groupId: null, training: null, degraded: false }];
  st.facilities.bank = 3; st.facilities.room = 3;
  const logBefore = st.log.length;
  const p1 = API.autoBlockReason();
  check(p1 && p1.key === 'money', '预计赤字应被经费用暂停拦住：' + JSON.stringify(p1));
  check(/本周拨款/.test(p1.text || ''), '奇数周预测应写明本周拨款：' + (p1 && p1.text));
  check(st.money === 0, '预测赤字时不应提前发钱：' + st.money);
  check(st.log.length === logBefore, '预测赤字时不应写拨款日志');
  check((st.lastFundingMonth || 0) === 0, '预测赤字时不应标记 lastFundingMonth');
  check(/8 周/.test(p1.detail || ''), '经费暂停说明没有提到 8 周撤并红线：' + (p1 && p1.detail));

  // 自动推进被拦后也不应产生“幽灵拨款”
  const r = API.advanceAuto(1);
  check(r.weeks === 0 && r.pause && r.pause.key === 'money', '自动推进应被经费用暂停拦住');
  check(fundingOf(st).length === 0 && st.money === 0, '被拦住后不应出现幽灵拨款');
}

/* ========== 3. 赤字红线可见：信息条「本学年赤字 X/8 周」、周日志累计、评估卡、帮助、撤并原因 ========== */
{
  reset();
  const st = G.getState();
  st.money = 0;
  st.incomeCut = { pct: 0.99, weeks: 2 };
  // 先把本周预计为负（成本高），确保结算出缺口
  st.facilities.bank = 3; st.facilities.room = 3;
  st.coachList = [{ id: 'c1', name: '测试教练', level: 3, groupId: null, training: null, degraded: false }];
  G.advance();
  check(st.yearEval.deficits === 1, '缺口周没有计入 yearEval.deficits：' + st.yearEval.deficits);
  const dl = (st.log || []).filter(l => /本学年赤字/.test(l.text));
  check(dl.length === 1 && /1\/8/.test(dl[0].text), '周日志没有写明本学年赤字 1/8：' + (dl[0] && dl[0].text));

  st.incomeCut = null;
  let html = render();
  check(html.includes('本学年赤字'), '顶部信息条没有显示本学年赤字');
  check(html.includes('/8 周'), '顶部信息条没有显示 /8 周');
  check(html.includes('is-deficit'), '赤字信息条缺少 is-deficit 样式');

  st.yearEval.deficits = 6;
  html = render();
  check(html.includes('is-deficit danger'), '赤字达到 6 周时没有危险高亮');

  // 黄牌整改：首次一学年赤字 8 周 → 学年末黄牌警告（不撤并）；整改期内再犯 → 撤并
  reset();
  const st2 = G.getState();
  st2.week = 24;                // 推进第 24 周后进入学年末结算
  st2.money = 50000;
  st2.yearEval.deficits = 8;
  G.advance();
  check(!st2.ended, '首次一学年赤字 8 周不应直接撤并（应先黄牌）');
  check(!!st2.deficitWarn, '首次达 8 周后没有记录黄牌');
  check((st2.log || []).some(l => /黄牌整改/.test(l.text)), '黄牌没有写入日志');
  html = render();
  check(html.includes('黄牌整改'), '顶部信息条/页面没有显示黄牌整改');
  // 整改年回到 <8 周 → 解除黄牌
  st2.week = 48;
  st2.yearEval.deficits = 3;
  G.advance();
  check(!st2.ended && !st2.deficitWarn, '整改年赤字 <8 周应解除黄牌');
  // 再次达 8 周（无黄牌在身）→ 仍是首次黄牌；再连续一年 8 周 → 撤并
  st2.week = 72;
  st2.yearEval.deficits = 8;
  G.advance();
  check(!st2.ended && !!st2.deficitWarn, '再次出现首犯应重新黄牌而非撤并');
  st2.week = 96;
  st2.yearEval.deficits = 8;
  G.advance();
  check(!!st2.ended, '整改期内再次一学年赤字 8 周后学年末没有撤并');
  check(/8 周/.test(st2.ended.reason || '') && /整改/.test(st2.ended.reason || ''), '撤并原因没有写明 8 周/整改：' + (st2.ended && st2.ended.reason));
  html = render();
  check(html.includes('ending-tip') && /本学年赤字/.test(html), '撤并结局没有给出赤字提示');

  // 帮助里写明 8 周 + 信息条，不再是含糊的“长期赤字”
  const helpEval = (sb.window.HELP_SECTIONS || []).find(x => x.id === 'eval');
  const helpHtml = helpEval ? helpEval.render() : '';
  check(helpHtml.includes('本学年赤字') && helpHtml.includes('8 周'), '帮助没有写明本学年赤字 8 周与信息条');

  // 评估卡：赤字 X/8
  reset();
  const st3 = G.getState();
  st3.yearEval.deficits = 2;
  st3.ui.tab = 'admin';
  html = render();
  if (!(html.includes('2/8 周') || html.includes('2/8'))) console.error('[dbg] tab=', st3.ui && st3.ui.tab, 'len=', html.length, 'hasAdmin=', html.includes('办学评估'), 'hasUpg=', html.includes('upgrade-card'), 'hasInfo=', html.includes('info-strip'));
  check(html.includes('2/8 周') || html.includes('2/8'), '评估卡没有显示赤字 2/8');
}

/* ========== 4. 管理技能降低事件花费（学生事件 / 学校事件；含标签与锁定检查） ========== */
{
  reset();
  const st = G.getState();
  st.eventsEnabled = true;
  st.coach.skills.manage = 2;            // -10%
  st.money = 1400;                        // 原价 1500 付不起，折后 1350 付得起
  st.events.pending = { id: 'family_issue', sid: st.students[0].id, targetType: 'student', week: st.week };
  let html = render();
  check(html.includes('资助 ¥1,350'), '学生事件标签没有显示折后价：缺少 资助 ¥1,350');
  check(html.includes('管理减免 -¥150'), '学生事件代价没有说明管理减免');
  check(!/disabled/.test((html.match(/data-event-choice="aid"[^>]*/) || [''])[0]), '折后付得起时资助选项不应被禁用');
  check(G.resolveEvent('aid') === true, '折后资助结算失败');
  check(st.money === 1400 - 1350, '管理 Lv2 资助应扣 1350，实际：' + st.money);

  // 管理 Lv0：原价，现有测试 45-events 已覆盖；这里校验锁差
  reset();
  const st0 = G.getState();
  st0.eventsEnabled = true;
  st0.money = 1400;
  st0.events.pending = { id: 'family_issue', sid: st0.students[0].id, targetType: 'student', week: st0.week };
  html = render();
  check(html.includes('资助 ¥1,500'), '管理 Lv0 应显示原价 ¥1,500');
  check(/data-event-choice="aid"[^>]*disabled/.test(html), '管理 Lv0 时 1400 不应能选 1500 的资助');
  check(G.resolveEvent('aid') === false && st0.money === 1400, '管理 Lv0 时付不起却结算成功');

  // 学校事件：接待 ¥800 → 管理 Lv2 折后 ¥720
  reset();
  const sts = G.getState();
  API.ensureSchools();
  const sch = sts.schools.list[0];
  sts.coach.skills.manage = 2;
  sts.money = 5000;
  sts.schoolEvent = { id: 'student_visit', schoolId: sch.id, schoolName: sch.name, week: sts.week };
  html = render();
  check(html.includes('接待 ¥720'), '学校事件标签没有显示折后价：缺少 接待 ¥720');
  check(html.includes('管理减免 -¥80'), '学校事件代价没有说明管理减免');
  check(G.resolveSchoolEvent('host') === true, '学校事件结算失败');
  check(sts.money === 5000 - 720, '学校事件管理 Lv2 应扣 720，实际：' + sts.money);
}

/* ========== 5. 省二退役概率单独一档（不再按“无奖”0.48 算） ========== */
{
  reset();
  const st = G.getState();
  const stu = st.students[0];
  stu.disposition = 1; stu.bond = 50;
  const pFirst = API.retireChance(stu, 'provFirst');
  const pSecond = API.retireChance(stu, 'provSecond');
  const pNone = API.retireChance(stu, 'provNoAward');
  check(pFirst < pSecond && pSecond < pNone, `退役概率应满足 省一 < 省二 < 无奖：${pFirst.toFixed(3)} / ${pSecond.toFixed(3)} / ${pNone.toFixed(3)}`);
  check(Math.abs(pSecond - 0.28 * 1.05) < 0.02, '省二档基准应约为 0.28（含兴趣小组 1.05）：' + pSecond.toFixed(3));
}

if (fail.length) { console.error('FAIL P0 修复：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS P0 修复：自动/手动拨款一致 / pauseMoney 纯预测 / 赤字红线可见 / 管理技能事件折扣 / 省二退役档 全部通过');
