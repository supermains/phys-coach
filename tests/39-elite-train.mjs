// 尖子组体力 + 重点培养计划
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {},
  querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const C = G.constants;
const MODS = C.MODULES;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* ---- 尖子组体力 ---- */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1e6;
  G.recruit(); G.recruit();          // 3 组（中性开局 5 人）
  const [g1, g2, g3] = st.groups;
  // 2 组 1 人、1 组 2 人、3 组其余 2 人
  st.students.forEach((x, i) => { x.groupId = i === 0 ? g2.id : (i <= 2 ? g1.id : g3.id); });
  // 若不是 5 人，按实际人数校验
  const total = st.students.length;   // 中性开局随机 4~5 人
  check(C.groupStaminaMax(g1) === 4, '2 人组体力上限应为 4：' + C.groupStaminaMax(g1));   // 5-3+... 见下
  check(C.groupStaminaMax(g2) === 5, '1 人组体力上限应为 5：' + C.groupStaminaMax(g2));
  check(C.groupStaminaMax({ id: 'nobody' }) === 3, '空组不应享受加成：' + C.groupStaminaMax({ id: 'nobody' }));
  st.groups.forEach(g => { g.stamina = 0; });
  G.advance();
  check(st.groups.find(g => g.id === g2.id).stamina === 5, '周结算没有按尖子组回满：' + st.groups.map(g => g.stamina));
  check(st.groups.find(g => g.id === g1.id).stamina === 4, '2 人组周结算体力不对');
}

/* 3 人及以上仍是 3 点 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 1e6;
  G.recruit();
  const [g1, g2] = st.groups;
  const n = st.students.length;
  st.students.forEach((x, i) => { x.groupId = i < 3 ? g1.id : g2.id; });
  check(C.groupStaminaMax(g1) === 3, '3 人组不应加成：' + C.groupStaminaMax(g1));
  const expectG2 = n - 3 >= 3 ? 3 : 3 + (3 - (n - 3));
  check(C.groupStaminaMax(g2) === expectG2, `${n - 3} 人组体力上限应为 ${expectG2}：` + C.groupStaminaMax(g2));
}

/* ---- 重点培养 ---- */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 199999;
  const stu = st.students[0];
  // 上限 B、已到 B 线
  MODS.forEach(m => { stu.ceil[m] = 'B'; stu.xp[m] = C.TIER_XP[2]; });
  check(G.train(stu.id, '力学') === false, '经费不足时不应开始培养');
  st.money = 260000;
  check(G.train(stu.id, '力学') === true, '重点培养没有启动');
  check(st.money === 60000, '扣款不对：' + st.money);
  check(stu.train && stu.train.left === 4 && stu.train.mod === '力学', '培养状态不对：' + JSON.stringify(stu.train));
  check(G.train(stu.id, '力学') === false, '同一科目不应重复培养');
  check(G.train(stu.id, '光学') === false, '已在培养中不应再开新科目');

  // 培养期间该科不受上限压制
  const stress0 = stu.stress;
  const before = stu.xp['力学'];
  G.act('self', '力学', stu.id);
  const gainTrain = G.getState().students[0].xp['力学'] - before;
  check(gainTrain > 20, '培养期间收益没有解除上限：' + gainTrain);

  // 未培养的科目仍受上限压制
  const other = stu.xp['光学'];
  G.act('self', '光学', stu.id);
  const gainOther = G.getState().students[0].xp['光学'] - other;
  check(gainOther < gainTrain * 0.6, `未培养科目仍应被上限压制：${gainOther} vs ${gainTrain}`);

  // 4 回合后结束
  for (let i = 0; i < 4; i++) G.advance();
  check(G.getState().students[0].train === null, '培养没有在 4 回合后结束');
  check(G.getState().students[0].trainCount['力学'] === 1, '培养次数没有记录');
}

/* 培养不影响其他学生与学习倍率 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 300000;
  const m0 = C.learnMul();
  G.train('s1', '力学');
  const m1 = C.learnMul();
  check(m0 === m1, '重点培养改动了学习倍率');
  check(st.students.filter(s => s.train).length === 1, '应该只有 1 人在培养');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 尖子组体力（1/2 人 +2/+1，空组不加） + 重点培养（扣费/一次性/解除上限/4 回合结束）');
