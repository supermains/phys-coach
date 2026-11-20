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
  st.reputation = 10;
  check(G.unlockCamp() === false, '关系点不够却解锁成功');
  st.reputation = 20;
  check(G.unlockCamp() === true, '20 关系点没有解锁外培');
  check(st.reputation === 0, '解锁没有扣关系点：' + st.reputation);
  check(G.act('camp', '力学', 's1') === true, '解锁后外培仍不可用');
}

/* 签约、年费、换约冷却、名声门槛 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 100000; st.fame = 200;
  check(G.signContractor('qiming') === true, '启明签约失败');
  check(st.money === 98000, '签约没有扣年费：' + st.money);
  check(st.contract && st.contract.id === 'qiming' && st.contract.dueWeek === 25, '合同字段不对');
  check(G.constants.contractorCampMul('D') === 1.1, '启明 D 倍率不对');
  check(G.signContractor('gezhi') === false, '换约冷却没有生效');
  st.week = 5;
  check(G.signContractor('gezhi') === true, '冷却结束后换约失败');
  check(st.contract.id === 'gezhi', '换约后机构不对');

  G.reset({ neutral: true });
  const s2 = G.getState();
  s2.money = 100000; s2.fame = 0;
  check(G.signContractor('gezhi') === false, '名声不足却签约成功');

  G.reset({ neutral: true });
  const s3 = G.getState();
  s3.money = 1000; s3.fame = 200;
  check(G.signContractor('qiming') === false, '经费不足却签约成功');
}

/* 外培倍率实际生效 */
{
  const { G } = boot();
  const gain = (withContractor) => {
    const arr = [];
    for (let i = 0; i < 40; i++) {
      G.reset({ neutral: true });
      const st = G.getState();
      st.money = 20000; st.fame = 200; st.ui.campDiff = 'D';
      st.students.forEach(s => { s.stress = 0; });
      if (withContractor) G.signContractor('qiming');
      const b = st.students[0].xp['力学'];
      G.act('camp', '力学', 's1');
      arr.push(G.getState().students[0].xp['力学'] - b);
    }
    return avg(arr);
  };
  const without = gain(false);
  const withC = gain(true);
  check(withC > without * 1.04, `启明 D 级外培倍率没有生效：${without.toFixed(0)} → ${withC.toFixed(0)}`);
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
  G.signContractor('jinpai');
  G.recruit();          // 赠教练占了一个组，先多开一组
  G.hireCoach();
  const id2 = s2.coachList.find(c => !c.gifted).id;
  G.trainCoach(id2);
  G.advance();
  const c2 = s2.coachList.find(c => c.id === id2);
  check(c2.level === 2 && !c2.training, '金牌 ×2 成长没有让 Lv2 一回合完成：' + JSON.stringify(c2.training));
}

/* 赠教练：唯一、免薪、不可解雇、随机构更换 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200;
  G.signContractor('saixiansheng');
  const gift = st.coachList.find(c => c.gifted);
  check(gift && gift.level === 2, '赛先生没有赠送 Lv2 教练');
  check(st.coachList.filter(c => c.gifted).length === 1, '赠教练不是唯一');
  check(G.constants.coachSalary() === 0, '赠教练的薪水仍由学校支付');
  G.fireCoach(gift.id);
  check(st.coachList.some(c => c.gifted), '赠教练被解雇了');

  st.week = 5;
  check(G.signContractor('qiming') === true, '换成启明失败');
  check(!st.coachList.some(c => c.gifted), '换机构后旧赠教练没有离队');

  st.week = 9;
  check(G.signContractor('jinpai') === true, '换成金牌失败');
  const gift3 = st.coachList.find(c => c.gifted);
  check(gift3 && gift3.level === 3, '金牌没有赠送 Lv3 教练');
  check(st.coachList.filter(c => c.gifted).length === 1, '换机构后赠教练数量不对');
}

/* 年费宽限 6 回合后解约 */
{
  const { G } = boot();
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1000000; st.fame = 200;
  G.signContractor('qiming');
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
  sb.render();
  const html = els.get('app').innerHTML;
  check(html.includes('竞赛机构'), '行政楼没有竞赛机构卡');
  check(html.includes('外培资质'), '行政楼没有外培资质');
  check(!html.includes('undefined'), '竞赛机构卡出现 undefined');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 竞赛机构（外培解锁 / 签约冷却 / 外培倍率 / 教练成长 / 赠教练 / 宽限解约）');
