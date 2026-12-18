// 竞赛班建制：一次性投入大幅上调 + 竞赛班每组 +1 体力、拔尖班每组 +2 体力（与尖子组叠加，单组上限 7）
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
const fresh = () => { G.reset({ neutral: true }); const st = G.getState(); st.eventsEnabled = false; return st; };
const render = () => { sb.GameUI.render(); return els.get('app').innerHTML; };

/* ========== 1. 新一次性投入：竞赛班 ¥100,000+300 关系点+80 名声；拔尖班 ¥300,000+900 关系点+150 名声（≈10 / 30 个省一奖励） ========== */
{
  const cls = C.SCHOOL_CLASSES;
  check(cls.length === 3 && cls[0].level === 1 && cls[0].stamina === 0 && cls[0].cost === null, '兴趣小组应免费且无体力加成');
  check(cls[1].level === 2 && cls[1].stamina === 1 && cls[1].cost.money === 100000 && cls[1].cost.reputation === 300 && cls[1].cost.fame === 80, '竞赛班应为 ¥100,000 + 300 关系点 + 80 名声、体力 +1：' + JSON.stringify(cls[1]));
  check(cls[2].level === 3 && cls[2].stamina === 2 && cls[2].cost.money === 300000 && cls[2].cost.reputation === 900 && cls[2].cost.fame === 150, '拔尖班应为 ¥300,000 + 900 关系点 + 150 名声、体力 +2：' + JSON.stringify(cls[2]));
  check(C.MAX_STAMINA_TOTAL === 7, '单组体力上限常量应为 7：' + C.MAX_STAMINA_TOTAL);
}

/* ========== 2. 三项资源都要够：钱 / 关系点 / 名声；扣款精确 ========== */
{
  let st = fresh();
  check(st.schoolClass === 1 && C.classStaminaBonus() === 0, '开局应为兴趣小组 / 班制体力 0');
  check(C.groupStaminaMax(st.groups[0]) === 3, '初始 4 人组体力应为 3');
  // 钱不够
  st.money = 99999; st.reputation = 300; st.fame = 80;
  check(G.upgradeSchoolClass() === false && st.schoolClass === 1, '差 1 元不应升级成功');
  // 关系点不够（需 300 ≈ 10 个省一）
  st.money = 100000; st.reputation = 299; st.fame = 80;
  check(G.upgradeSchoolClass() === false && st.schoolClass === 1, '差 1 关系点不应升级成功（299 < 300）');
  // 名声不够
  st.money = 100000; st.reputation = 300; st.fame = 79;
  check(G.upgradeSchoolClass() === false && st.schoolClass === 1, '差 1 名声不应升级成功');
  check(st.money === 100000 && st.reputation === 300 && st.fame === 79, '升级失败不应扣资源');
  // 刚好够 → 竞赛班
  st.fame = 80;
  check(G.upgradeSchoolClass() === true && st.schoolClass === 2, '资源刚好够时应升到竞赛班');
  check(st.money === 0 && st.reputation === 0 && st.fame === 80, `竞赛班应扣 ¥100,000 + 300 关系点，名声只作门槛不扣：money=${st.money} rep=${st.reputation} fame=${st.fame}`);
  check(C.classStaminaBonus() === 1, '竞赛班班制体力应为 +1');
  check(C.groupStaminaMax(st.groups[0]) === 4, '竞赛班 4 人组体力应为 4：' + C.groupStaminaMax(st.groups[0]));
  // 拔尖班
  st.money = 299999; st.reputation = 900; st.fame = 150;
  check(G.upgradeSchoolClass() === false, '拔尖班钱不够不应升级');
  st.money = 300000;
  st.reputation = 899;
  check(G.upgradeSchoolClass() === false, '拔尖班关系点 899 不应升级（需 900 ≈ 30 个省一）');
  st.reputation = 900;
  check(G.upgradeSchoolClass() === true && st.schoolClass === 3, '应升到拔尖班');
  check(st.money === 0 && st.reputation === 0 && st.fame === 150, `拔尖班应扣 ¥300,000 + 900 关系点，名声只作门槛不扣：money=${st.money} rep=${st.reputation} fame=${st.fame}`);
  check(C.classStaminaBonus() === 2, '拔尖班班制体力应为 +2');
  check(C.groupStaminaMax(st.groups[0]) === 5, '拔尖班 4 人组体力应为 5：' + C.groupStaminaMax(st.groups[0]));
}

/* ========== 3. 班制体力真的可用：竞赛班 4 点、拔尖班 5 点；课表槽位随之扩展；尖子组叠加到 7 ========== */
{
  let st = fresh();
  st.money = 100000; st.reputation = 300; st.fame = 80;
  G.upgradeSchoolClass();
  check(C.groupStaminaMax(st.groups[0]) === 4, '竞赛班体力上限应为 4');
  st.groups[0].stamina = 0;
  G.advance();   // 周结算回满 + 规范化课表
  check(st.groups[0].stamina === 4, '竞赛班周结算没有回满 4 点：' + st.groups[0].stamina);
  check(G.getSchedule(st.groups[0].id).length === 4, '竞赛班课表应扩展为 4 槽：' + G.getSchedule(st.groups[0].id).length);
  // 4 次行动都可用（第 5 次被拒）
  let used = 0;
  for (let i = 0; i < 5; i++) { if (G.act('self', '力学', st.students[0].id)) used++; }
  check(used === 4, '竞赛班 4 点体力应能用 4 次行动，实际 ' + used);
  check(st.stamina === 0, '4 次行动后体力应归零：' + st.stamina);

  // 拔尖班 + 尖子组：1 人组 3+2+2=7；3 人组 3+2+0=5；空组 3+2=5（不享受尖子组）
  st.money = 300000; st.reputation = 900; st.fame = 150;
  check(G.upgradeSchoolClass() === true && st.schoolClass === 3, '应升到拔尖班');
  st.groups.push({ id: 'g2', name: '2 组', stamina: 3, schedule: [] });
  st.groups.push({ id: 'g3', name: '3 组', stamina: 3, schedule: [] });
  const [g1, g2, g3] = st.groups;
  st.students.forEach((s, i) => { s.groupId = i === 0 ? g1.id : (i <= 3 ? g2.id : g3.id); });
  const nG2 = st.students.filter(s => s.groupId === g2.id).length;
  check(C.groupStaminaMax(g1) === 7, '拔尖班 + 1 人尖子组应为 7：' + C.groupStaminaMax(g1));
  check(C.groupStaminaMax(g2) === 3 + 2 + Math.max(0, 3 - nG2), `拔尖班 ${nG2} 人组体力不对：` + C.groupStaminaMax(g2));
  check(C.groupStaminaMax(g3) === 5, '拔尖班空组应为 5（仅班制 +2，无尖子组）：' + C.groupStaminaMax(g3));
  check(G.getSchedule(g1.id).length === 7, '1 人尖子组 + 拔尖班课表应为 7 槽：' + G.getSchedule(g1.id).length);
  st.groups.forEach(g => { g.stamina = 0; });
  G.advance();
  check(g1.stamina === 7, '周结算 1 人尖子组应回满 7：' + g1.stamina);
  check(g2.stamina === C.groupStaminaMax(g2), '周结算 2 组回满不对');
  // 存档读档：7 点体力 / 7 槽课表不被旧上限 6 截断
  API.save();
  const back = API.load();
  const bg1 = back.groups.find(g => g.id === g1.id);
  check(bg1 && bg1.stamina === 7, '读档后拔尖班尖子组体力应保留 7：' + (bg1 && bg1.stamina));
  check(bg1 && G.getSchedule(bg1.id).length === 7, '读档后 7 槽课表应保留：' + (bg1 && G.getSchedule(bg1.id).length));
}

/* ========== 4. UI / 帮助同步 ========== */
{
  const st = fresh();
  st.money = 500000; st.reputation = 1200; st.fame = 300;
  st.ui.tab = 'admin'; st.ui.adminTab = 'facility';
  let html = render();
  check(html.includes('¥100,000') && html.includes('300 关系点') && html.includes('体力 +1/组'), '兴趣小组时竞赛班卡片应显示 ¥100,000 + 300 关系点 + 体力 +1/组');
  G.upgradeSchoolClass();
  html = render();
  check(html.includes('¥300,000') && html.includes('900 关系点') && html.includes('体力 +2/组'), '竞赛班时拔尖班卡片应显示 ¥300,000 + 900 关系点 + 体力 +2/组');
  st.ui.tab = 'coach';
  html = render();
  check(html.includes('班制+1'), '竞赛班后分组栏没有显示班制 +1');
  check(/title="[^"]*竞赛班 \+1[^"]*"/.test(html), '竞赛班后分组栏 title 没有写体力来源');
  G.upgradeSchoolClass();
  html = render();
  check(html.includes('班制+2'), '拔尖班后分组栏没有显示班制 +2');
  check(/title="[^"]*拔尖班 \+2[^"]*"/.test(html), '拔尖班后分组栏 title 没有写体力来源');

  const help = fs.readFileSync(new URL('../js/help.js', import.meta.url), 'utf8');
  check(help.includes('每组每周 +1 / +2 点体力') && help.includes('单组上限 7 点'), '帮助没有说明竞赛班/拔尖班体力');
  check(help.includes('300 关系点') && help.includes('900 关系点') && help.includes('≈ 10 个省一') && help.includes('≈ 30 个省一'), '帮助没有同步竞赛班/拔尖班 300/900 关系点及 10/30 个省一折算');
  check(help.includes('体力/组'), '帮助表格缺少体力列');
}

if (fail.length) { console.error('FAIL 竞赛班建制（新投入 + 体力奖励）：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 竞赛班建制：新一次性投入（10万+300关系点+80名声 / 30万+900关系点+150名声，≈10/30 个省一）/ 竞赛班 +1 体力 / 拔尖班 +2 体力 / 尖子组叠加 7 / 课表扩展 / 存档 / UI·帮助 全部通过');
