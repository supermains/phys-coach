// A/B/C：临时降级（只减维护费、不返还、恢复再付一次）、升级前现金流预检、黄牌整改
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
const confirms = [];
const sb = {
  document,
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
  confirm: msg => { confirms.push(String(msg)); return true; }, console,
  location: { search: '', hash: '' }, navigator: { userAgent: 'node' }, URLSearchParams
};
sb.window = sb; sb.globalThis = sb;
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach, API = sb.window.GameEngine.api, C = G.constants;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const reset = () => { G.reset({ neutral: true }); const st = G.getState(); st.eventsEnabled = false; st.ui.tab = 'admin'; st.ui.adminTab = 'facility'; return st; };
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };

/* ========== 1. 设施临时降级：只减维护费；不返还；恢复再付一次；宿舍无维护费不降 ========== */
{
  reset();
  const st = G.getState();
  st.facilities.bank = 1;
  st.money = 10000; st.reputation = 30;
  G.switchGroup(st.groups[0].id);
  st.week = 3;
  const cost0 = API.weeklyCost();
  const r = API.downgradeFacilityLevel('bank');
  check(r.ok === true && st.facilities.bank === 0, '习题库 Lv1 降级失败：' + JSON.stringify(r));
  check(st.money === 10000, '降级不应返还经费：' + st.money);
  check(st.reputation === 30, '降级不应返还/扣除关系点：' + st.reputation);
  check(API.weeklyCost() === cost0 - 100, `降级后周支出应减少 ¥100：${cost0} → ${API.weeklyCost()}`);
  check((st.log || []).some(l => /临时降级/.test(l.text)), '降级没有写日志');
  check(API.downgradeFacilityLevel('bank').ok === false, 'Lv0 不应还能降级');

  // 恢复 Lv1：按原价 50% 付恢复费（¥1800 → ¥900、关系点 30 → 15），不是免费、也不是全价
  const beforeMoney = st.money, beforeRep = st.reputation;
  const up1 = API.upgradeFacilityLevel('bank');
  check(up1.ok === true && st.facilities.bank === 1, '降级后无法再升级回 Lv1');
  check(st.money === beforeMoney - 900, '恢复 Lv1 应扣恢复价 ¥900（原价 ¥1800 的 50%）：' + st.money);
  check(st.reputation === beforeRep - 15, '恢复 Lv1 应扣恢复价 15 关系点（原价 30 的 50%）：' + st.reputation);
  check(up1.restore === true && up1.paid === 900, '恢复没有标记为恢复价/金额不对：' + JSON.stringify(up1));
  // 再降级再恢复：再一次付 ¥900（每次恢复都是半价）
  check(API.downgradeFacilityLevel('bank').ok === true, '第二次降级失败');
  const m2 = st.money, r2 = st.reputation;
  check(API.upgradeFacilityLevel('bank').ok === true && st.money === m2 - 900 && st.reputation === r2 - 15, '第二次恢复没有再次扣恢复价 ¥900 + 15 关系点');

  // Lv2→Lv1 还原：升级费 2600 + 关系点 5；降级返 0；再升再付
  st.facilities.bank = 2; st.money = 10000; st.reputation = 60;
  const c2 = API.weeklyCost();
  const d2 = API.downgradeFacilityLevel('bank');
  check(d2.ok === true && st.facilities.bank === 1 && d2.saved === 100, 'Lv2→Lv1 降级维护费应减 ¥100：' + JSON.stringify(d2));
  check(API.weeklyCost() === c2 - 100, 'Lv2→Lv1 后周支出不对');
  check(st.money === 10000 && st.reputation === 60, 'Lv2→Lv1 降级不应返还钱/关系点');
  const up2 = API.upgradeFacilityLevel('bank');
  check(up2.ok === true && st.facilities.bank === 2, '恢复 Lv2 失败');
  check(st.money === 10000 - 1300 && st.reputation === 60 - 50, `恢复 Lv2 应扣恢复价 ¥1300+50 关系点（原价 ¥2600+100 的 50%）：money=${st.money} rep=${st.reputation}`);
  check(up2.restore === true && st.tempDown && !(st.tempDown.bank || []).includes(2), '恢复后应清除该级临时降级记录');

  // 教室设施按人数计维护；降级省 (8-4)*人数
  st.facilities.room = 2; st.money = 10000; st.reputation = 60;
  const n = st.students.length;
  const c3 = API.weeklyCost();
  const d3 = API.downgradeFacilityLevel('room');
  check(d3.ok === true && d3.saved === 4 * n, `教室设施 Lv2→Lv1 应省 ¥${4 * n}/周：${JSON.stringify(d3)}`);
  check(API.weeklyCost() === c3 - 4 * n, '教室设施降级后周支出不对');
  const m4 = st.money, r4 = st.reputation;
  const up3 = API.upgradeFacilityLevel('room');
  check(up3.ok === true && st.facilities.room === 2 && up3.paid === 1100 && up3.paidRep === 50, `恢复教室设施 Lv2 应为半价 ¥1100+50 关系点：${JSON.stringify(up3)}`);
  check(st.money === m4 - 1100 && st.reputation === r4 - 50, '教室设施恢复价扣款不对');

  // 宿舍无维护费：不允许临时降级（降了也省不到钱）
  st.facilities.dorm = 2;
  check(API.downgradeFacilityLevel('dorm').ok === false, '宿舍没有维护费，不应允许临时降级');
  check(st.facilities.dorm === 2, '宿舍降级被误改');

  // 没临时降级过的升级仍是全价：全新 Lv0→Lv1 按 ¥1800（不是半价）
  reset();
  const s0 = G.getState();
  s0.money = 5000; s0.reputation = 30;   // 新升级 Lv.1：¥1800 + 30 关系点（不享半价）
  const fresh = API.upgradeFacilityLevel('bank');
  check(fresh.ok === true && fresh.restore === false && s0.money === 5000 - 1800 && s0.reputation === 0, '未降级过的全新升级应按全价 ¥1800+30 关系点：' + JSON.stringify(fresh));
}

/* ========== 2. 实验室临时降级：只减维护；上限降低；恢复再付 ¥+关系点；Lv0 实验课不可用 ========== */
{
  reset();
  const st = G.getState();
  st.facilities.lab = 2; st.money = 20000; st.reputation = 60;
  st.week = 3;
  const c0 = API.weeklyCost();
  const r = API.downgradeLab();
  check(r.ok === true && API.labLevel() === 1, '实验室 Lv2→Lv1 降级失败：' + JSON.stringify(r));
  check(r.saved === 80, '实验室 Lv2→Lv1 应省 ¥80/周：' + r.saved);
  check(API.weeklyCost() === c0 - 80, '实验室降级后周支出不对');
  check(st.money === 20000 && st.reputation === 60, '实验室降级不应返还钱/关系点');
  check(API.labDef(1).knowledgeCap === 600 && API.labDef(1).profCap === 60, '实验室上限没有按 Lv1 生效');
  check((st.log || []).some(l => /临时降级/.test(l.text) && /实验室/.test(l.text)), '实验室降级没有写日志');
  // 恢复 Lv2：重新扣 2500 + 50 关系点（原价 5000 + 100 的 50%）
  const up = API.upgradeLab();
  check(up.ok === true && API.labLevel() === 2, '实验室恢复 Lv2 失败');
  check(st.money === 20000 - 2500 && st.reputation === 60 - 50, `恢复实验室 Lv2 应扣恢复价 ¥2500+50 关系点（原价 ¥5000+100 的 50%）：money=${st.money} rep=${st.reputation}`);
  check(up.restore === true && st.tempDown && !(st.tempDown.lab || []).includes(2), '恢复实验室后应清除该级临时降级记录');

  // 降到 Lv0：实验课请求应被拒（需先有实验室）；再建 Lv1 重新付 3000+5
  check(API.downgradeLab().ok === true && API.labLevel() === 1, 'Lv2→Lv1 第二次降级失败');
  check(API.downgradeLab().ok === true && API.labLevel() === 0, 'Lv1→Lv0 降级失败');
  check(API.downgradeLab().ok === false, 'Lv0 不应还能降级');
  const rExp = G.act('experiment', '力学', st.students[0].id);
  check(rExp === false, 'Lv0 实验室不应能上实验课');
  st.reputation = 30;
  const beforeM = st.money, beforeR = st.reputation;
  const rebuild = API.upgradeLab();
  check(rebuild.ok === true && API.labLevel() === 1, 'Lv0→Lv1 重建失败');
  check(rebuild.restore === true && st.money === beforeM - 1500 && st.reputation === beforeR - 15, `重建实验室 Lv1 应扣恢复价 ¥1500+15 关系点（原价 ¥3000+30 的 50%）：money=${st.money} rep=${st.reputation}`);
  // 全新实验室（没降级过）仍按全价
  reset();
  const sf = G.getState(); sf.money = 20000; sf.reputation = 30;
  const fresh = API.upgradeLab();
  check(fresh.ok === true && fresh.restore === false && sf.money === 20000 - 3000 && sf.reputation === 0, '全新实验室 Lv1 应按全价 ¥3000+30 关系点');
}

/* ========== 3. 升级前预检（UI）：周维护/周结余/现金可撑周数 + 风险提示；降级按钮 ========== */
{
  reset();
  const st = G.getState();
  st.week = 3;
  st.money = 5000; st.reputation = 30;
  st.ui.tab = 'admin'; st.ui.adminTab = 'facility';
  // 3 名 Lv3 教练：周支出大增，升级题库后会进入「现金 < 8 周见底」风险区
  st.coachList = [1, 2, 3].map(i => ({ id: 'c' + i, name: '教练' + i, level: 3, groupId: null, training: null, degraded: false }));
  let html = render();
  check(html.includes('升级后：周维护 +¥100/周'), '设施卡片没有显示升级后周维护增量');
  check(html.includes('周结余'), '设施卡片没有显示升级后周结余');
  check(html.includes('⚠') && /现金约 \d+ 周见底/.test(html), '升级后周结余为负时没有风险提示');

  // 已有等级：左栏放“当前状态”，右栏只留按钮 + 一行预检（不再堆小字）
  st.facilities.bank = 2; st.facilities.room = 1; st.facilities.dorm = 1; st.facilities.lab = 1;
  html = render();
  check(html.includes('class="fac-state"') && html.includes('当前：<b>'), '设施卡片没有把“当前状态”放到左栏');
  check(html.includes('维护 ¥200/周'), '左栏当前状态没有写维护费');
  check(html.includes('data-facility-down="bank"') && html.includes('临时降级 Lv.1'), '没有渲染习题库的临时降级按钮');
  check(html.includes('省 ¥100/周'), '题库降级按钮没有写省多少维护费');
  check(html.includes('data-facility-down="room"'), '没有渲染教室设施的临时降级按钮');
  check(!html.includes('data-facility-down="dorm"'), '宿舍无维护费，不应有降级按钮');
  check(html.includes('data-lab-down="1"'), '没有渲染实验室的临时降级按钮');
  // 恢复价（50%）写在降级按钮的 title 与确认里；恢复时按钮直接显示恢复价
  check(html.includes('恢复 Lv.2 需再付 ¥1,300 + 关系点 50'), '题库降级按钮提示没有写半价恢复费');
  check(!html.includes('恢复 Lv.2 需再付 ¥2,600'), '恢复价不应再显示全价 ¥2,600');
  check(html.includes('升级后：周维护 +¥140/周'), '题库 Lv2→Lv3 的预检周维护不对');

  // 降级后：按钮变为「恢复 Lv.X · 半价」，预检改为「恢复后：…」
  API.downgradeFacilityLevel('bank');   // 2→1（记录 Lv2 待恢复）
  API.downgradeLab();                   // 1→0（记录 Lv1 待恢复）
  html = render();
  check(html.includes('恢复 Lv.2 · ¥1,300 · 关系点 50'), '题库降级后没有显示半价“恢复 Lv.2 · ¥1,300 · 关系点 50”');
  check(html.includes('恢复后：周维护 +¥100/周'), '题库降级后恢复预检没有写“恢复后：周维护 +¥100/周”');
  check(html.includes('恢复 Lv.1 · ¥1,500 · 关系点 15'), '实验室降级后没有显示半价“恢复 Lv.1 · ¥1,500 · 关系点 15”');
  check(html.includes('恢复后：周维护 +¥120/周'), '实验室降级后恢复预检没有写“恢复后：周维护 +¥120/周”');
  check(!html.includes('升级 Lv.2 · ¥2,600'), '待恢复的等级不应再显示全价升级按钮');

  // 暂停卡：经费暂停时应给「去降级/解雇止损」入口（并跳到设施页）
  reset();
  const st2 = G.getState();
  st2.clock.auto = true; st2.clock.suspended = true;
  st2.clock.lastPause = { key: 'money', text: '经费将不足', detail: '先减少高支出安排/设施' };
  html = render();
  check(html.includes('去降级/解雇止损'), '经费暂停卡没有降级/解雇止损入口');
  check(html.includes('data-admin-tab="facility"'), '止损入口没有指向设施页');
}

/* ========== 4. 黄牌整改（C）：首次 8 周黄牌、整改年清零、再犯撤并；信息条/帮助/结局提示 ========== */
{
  reset();
  const st = G.getState();
  st.week = 24; st.money = 50000; st.yearEval.deficits = 8;
  G.advance();
  check(!st.ended && !!st.deficitWarn, '首次一学年赤字 8 周应黄牌而非撤并');
  check(st.deficitWarn && st.deficitWarn.season === 1, '黄牌没有记录学年：' + JSON.stringify(st.deficitWarn));
  st.ui.tab = 'coach';
  let html = render();
  check(html.includes('黄牌整改') && html.includes('再满 8 周撤并'), '信息条没有黄牌整改提示');
  check(html.includes('is-warn'), '黄牌提示缺少样式');

  // 整改年 <8 周 → 解除黄牌
  st.week = 48; st.yearEval.deficits = 3;
  G.advance();
  check(!st.ended && !st.deficitWarn, '整改年赤字 <8 周应解除黄牌');
  check((st.log || []).some(l => /黄牌解除/.test(l.text)), '黄牌解除没有写日志');

  // 连续两学年 8 周 → 撤并（整改期内再犯）
  st.week = 72; st.yearEval.deficits = 8;
  G.advance();
  check(!st.ended && !!st.deficitWarn, '第一次 8 周应重新黄牌');
  st.week = 96; st.yearEval.deficits = 8;
  G.advance();
  check(!!st.ended && /整改/.test(st.ended.reason || '') && /8 周/.test(st.ended.reason || ''), '整改期内再犯应撤并且原因写明整改/8 周：' + (st.ended && st.ended.reason));
  html = render();
  check(html.includes('临时降级') && html.includes('黄牌整改'), '结局提示没有说明临时降级/黄牌机制');

  const helpEval = (sb.window.HELP_SECTIONS || []).find(x => x.id === 'eval');
  const helpHtml = helpEval ? helpEval.render() : '';
  check(helpHtml.includes('黄牌') && helpHtml.includes('临时降级') && helpHtml.includes('不返还'), '帮助没有说明黄牌整改与临时降级规则');
}

if (fail.length) { console.error('FAIL 临时降级/预检/黄牌：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 临时降级/预检/黄牌：降级只减维护不返还、恢复按原价 50%、实验室上限、升级前现金流提示、黄牌整改与撤并 全部通过');
