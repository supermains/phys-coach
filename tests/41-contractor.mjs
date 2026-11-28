// 竞赛机构：外培解锁 / 签约与换约冷却 / 外培倍率 / 教练成长 / 赠教练 / 年费宽限
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const KEY = 'phys-coach-sim-v1';
const store = new Map();
function boot() {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
    addEventListener() {},
    querySelector() { return null; }
  };
  const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
  sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
  return { G: sb.window.PhysCoach, els, sb };
}
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

/* 外培默认锁，20 关系点解锁 */
{
  const { G } = boot();
  G.reset();
  const st = G.getState();
  check(st.campUnlocked === false, '新开局外培没有锁');
  st.money = 10000; st.stamina = 3;
  check(G.act('camp', '力学', 's1') === false, '未解锁外培却执行成功');
  st.reputation = 20;
  check(G.unlockCamp() === false, '关系点不够却解锁成功');
  st.reputation = 35;
  check(G.unlockCamp() === true, '35 关系点没有解锁外培');
  check(st.reputation === 0, '解锁没有扣关系点：' + st.reputation);
  check(G.act('camp', '力学', 's1') === true, '解锁后外培仍不可用');
}

/* 签约、年费、换约冷却、名声门槛 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 100000; st.fame = 200;
  check(G.signContractor('tianli') === true, '天立签约失败');
  check(st.money === 91000, '签约没有扣年费：' + st.money);
  check(st.contract && st.contract.id === 'tianli' && st.contract.dueWeek === 25, '合同字段不对');
  check(G.constants.contractorCampMul('D') === 1.35, '天立 D 倍率不对');
  check(G.signContractor('aipeiyou') === false, '换约冷却没有生效');
  st.week = 5;
  check(G.signContractor('aipeiyou') === true, '冷却结束后换约失败');
  check(st.contract.id === 'aipeiyou', '换约后机构不对');

  G.reset({ neutral: true });
  const s2 = G.getState();
  s2.money = 100000; s2.fame = 0;
  check(G.signContractor('aipeiyou') === false, '名声不足却签约成功');

  G.reset({ neutral: true });
  const s3 = G.getState();
  s3.money = 1000; s3.fame = 200;
  check(G.signContractor('tianli') === false, '经费不足却签约成功');
}

/* 外培倍率实际生效（用预览估算，避免随机波动） */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 20000; st.fame = 200; st.ui.campDiff = 'D';
  const stu = st.students[0];
  const without = G.constants.estimateStudyGain(G.constants.ACTS.camp, stu, '力学');
  G.signContractor('tianli');
  const withC = G.constants.estimateStudyGain(G.constants.ACTS.camp, stu, '力学');
  check(withC > without * 1.05, `天立 D 级外培倍率没有生效：${without} → ${withC}`);
}

/* 教练成长速度 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200; st.reputation = 999;
  G.hireCoach();
  const id = st.coachList[0].id;
  G.trainCoach(id);
  G.advance();
  check(st.coachList[0].training && st.coachList[0].training.left === 1, '无机构时培训进度不是 1：' + (st.coachList[0].training && st.coachList[0].training.left));

  G.reset({ neutral: true });
  const s2 = G.getState();
  s2.money = 1000000; s2.fame = 200; s2.reputation = 999;
  G.signContractor('sibokairui');
  G.recruit();          // 赠教练占了一个组，先多开一组
  G.hireCoach();
  const id2 = s2.coachList.find(c => !c.gifted).id;
  G.trainCoach(id2);
  G.advance();
  const c2 = s2.coachList.find(c => c.id === id2);
  check(c2.level === 2 && !c2.training, '思博凯瑞 ×2 成长没有让 Lv2 一回合完成：' + JSON.stringify(c2.training));
}

/* 赠教练：唯一、免薪、不可解雇、随机构更换 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200;
  G.signContractor('bozhihui');
  const gift = st.coachList.find(c => c.gifted);
  check(gift && gift.level === 3, '博智汇没有赠送 Lv3 教练');
  check(st.coachList.filter(c => c.gifted).length === 1, '赠教练不是唯一');
  check(G.constants.coachSalary() === 0, '赠教练的薪水仍由学校支付');
  G.fireCoach(gift.id);
  check(st.coachList.some(c => c.gifted), '赠教练被解雇了');

  st.week = 5;
  check(G.signContractor('tianli') === true, '换成天立失败');
  check(!st.coachList.some(c => c.gifted), '换机构后旧赠教练没有离队');

  st.week = 9;
  check(G.signContractor('sibokairui') === true, '换成思博凯瑞失败');
  const gift3 = st.coachList.find(c => c.gifted);
  check(gift3 && gift3.level === 3, '思博凯瑞没有赠送 Lv3 教练');
  check(st.coachList.filter(c => c.gifted).length === 1, '换机构后赠教练数量不对');
}

/* 年费宽限 6 回合后解约 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200;
  G.signContractor('tianli');
  st.money = 0;
  st.contract.dueWeek = st.week;
  G.advance();
  check(st.contract && st.contract.graceLeft === 6, '到期未缴费没有进入 6 回合宽限：' + JSON.stringify(st.contract));
  for (let i = 0; i < 6; i++) G.advance();
  check(st.contract === null, '宽限结束没有解约：' + JSON.stringify(st.contract));
  check(st.log.some(l => l.text.includes('宽限期结束')), '缺少宽限结束日志');
}

/* 旧存档：没有外培字段时默认已解锁 */
{
  const { G } = boot();
  G.reset();
  const raw = JSON.parse(store.get(KEY));
  delete raw.campUnlocked;
  delete raw.contract;
  store.set(KEY, JSON.stringify(raw));
  const { G: G2 } = boot();
  const st2 = G2.getState();
  check(st2.campUnlocked === true, '旧存档没有默认解锁外培');
  check(st2.contract === null, '旧存档不应有机构合同');
}

/* 行政楼渲染 */
{
  const { G, els, sb } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 100000; st.fame = 200;
  st.ui.tab = 'admin';
  st.ui.adminTab = 'partner';
  sb.GameUI.render();
  const html = els.get('app').innerHTML;
  check(html.includes('竞赛机构'), '行政楼没有竞赛机构卡');
  check(html.includes('外培资质'), '行政楼没有外培资质');
  check(!html.includes('undefined'), '竞赛机构卡出现 undefined');
}


/* 日常训练加成 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 50000; st.fame = 200;
  const stu = st.students[0];
  const C = G.constants;
  const before = C.estimateStudyGain(C.ACTS.self, stu, '力学');
  check(G.signContractor('tianli') === true, '天立签约失败（日常测试）');
  const after = C.estimateStudyGain(C.ACTS.self, stu, '力学');
  check(C.contractorDailyMul('D') === 1.2, '天立 D 日常倍率不对：' + C.contractorDailyMul('D'));
  check(after > before * 1.1, `日常训练倍率没有生效：${before} → ${after}`);
}

/* 旧机构存档迁移 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const raw = JSON.parse(store.get(KEY));
  raw.contract = { id: 'qiming', dueWeek: 30, lastSwitchWeek: 1, graceLeft: 0 };
  store.set(KEY, JSON.stringify(raw));
  const { G: G2 } = boot();
  check(G2.getState().contract && G2.getState().contract.id === 'tianli', '旧机构没有迁移到天立：' + JSON.stringify(G2.getState().contract));
}

/* 教练培训费按机构折扣实扣：博智汇 ×0.85 → round(2450*0.85)=2083 */
{
  const { G, sb, els } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200; st.reputation = 999;
  check(G.signContractor('bozhihui') === true, '博智汇签约失败（培训折扣测试）');
  G.recruit();                 // 第 2 组：赠教练占 1 组，自聘教练需要空组
  check(st.groups.length === 2, '没有开出 2 组：' + st.groups.length);
  check(st.coachList.filter(c => c.gifted).length === 1, '赠教练数量不对');
  G.hireCoach();
  const self = st.coachList.find(c => !c.gifted);
  check(self && self.level === 1, '没有自聘到 Lv1 教练：' + JSON.stringify(self));
  const before = st.money;
  G.trainCoach(self.id);
  const paid = before - st.money;
  const expected = Math.round(G.constants.COACH_TRAIN[2].money * 0.85);
  check(expected === 2083, '折扣后培训费基准不对：' + expected);
  check(paid === expected, `博智汇培训没有按 85% 实扣：${paid}，应为 ${expected}`);
  check(st.reputation === 999 - G.constants.COACH_TRAIN[2].rep, '培训关系点扣除不对：' + st.reputation);
  // 赠 Lv3 教练不可训练：满级且 UI 不提供培训按钮
  const gift = st.coachList.find(c => c.gifted);
  const giftBefore = gift.level;
  G.trainCoach(gift.id);
  check(st.coachList.find(c => c.id === gift.id).training === null, '赠教练不应可训练');
  st.ui.tab = 'admin'; st.ui.adminTab = 'staff';
  sb.GameUI.render();
  const staffHtml = els.get('app').innerHTML;
  check(!staffHtml.includes(`data-train-coach="${gift.id}"`), '赠教练出现了培训按钮');
  check(st.coachList.find(c => c.id === gift.id).level === giftBefore, '赠教练等级被改动');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 竞赛机构（外培解锁 / 签约冷却 / 外培倍率 / 教练成长 / 赠教练 / 宽限解约 / 培训折扣实扣）');
