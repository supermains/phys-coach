// 经费不足提示：周结算缺口不再静默归零；购买按钮显示“还差”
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
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 周结算缺口：应写警告，且经费归零 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 0;
  st.groups = [
    { id: 'g1', name: '1 组', stamina: 3 },
    { id: 'g2', name: '2 组', stamina: 3 },
    { id: 'g3', name: '3 组', stamina: 3 }
  ];
  st.students.forEach(s => { s.groupId = 'g1'; s.stress = 0; s.sick = false; });
  st.facilities.room = 3;   // 维护费 14×人数
  st.coachList = [{ id: 'co1', name: '测试教练', level: 3, groupId: null, training: null, degraded: false }];
  const before = st.log.length;
  G.advance();
  const logs = G.getState().log.slice(before).map(l => l.text);
  check(G.getState().money === 0, '经费缺口后没有归零：' + G.getState().money);
  check(logs.some(t => t.includes('经费不足')), '周结算没有经费不足警告');
  check(logs.some(t => t.includes('缺口')), '周结算没有写出缺口金额');
}

/* 钱为 0 时，行政楼购买按钮旁应显示“还差” */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.ui.tab = 'admin';
  st.money = 0;
  st.stats.provFirst = 8;   // 成绩门槛已过，才能看到“还差 ¥1,800”
  st.student = st.students[0];
  st.ui.adminTab = 'staff';
  sb.GameUI.render();
  let html = els.get('app').innerHTML;
  check(html.includes('还差 ¥'), '行政楼没有显示还差金额');
  check(html.includes('还差 ¥40,000'), '重点培养没有显示还差 ¥40,000');
  st.ui.adminTab = 'facility';
  sb.GameUI.render();
  html = els.get('app').innerHTML;
  check(html.includes('还差 ¥1,800'), '设施升级没有显示还差 ¥1,800');
}

/* 钱够时不应出现该按钮的“还差” */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.ui.tab = 'admin';
  st.ui.adminTab = 'staff';
  st.money = 200000;
  sb.GameUI.render();
  const html = els.get('app').innerHTML;
  check(!html.includes('还差 ¥40,000'), '经费充足时仍显示培养还差');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 经费不足提示（周结算缺口 / 行政楼还差金额 / 充足时不提示）');
