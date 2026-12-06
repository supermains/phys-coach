// 学校事件：触发 / 友好效果 / 对手比赛胜负 / 经费不足 / 迁移
import fs from 'node:fs';
import vm from 'node:vm';

const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }, body: { appendChild() {} }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb;
Object.defineProperty(sb, 'Math', { value: Object.create(Math) });
vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const fresh = () => { G.reset({ neutral: true }); return G.getState(); };

/* 触发：满足间隔 + 概率必中 */
{
  const st = fresh();
  st.week = 20;
  st.lastSchoolEventWeek = -99;
  sb.Math.random = () => 0;   // 必触发、选第一个事件
  const ev = G.maybeTriggerSchoolEvent();
  check(!!ev && !!ev.id && !!ev.schoolName, '满足条件时没有触发学校事件');
  check(!!G.schoolEventInfo(), 'schoolEventInfo 为空');
  sb.Math.random = Math.random;
}

/* 友好事件：参加 → 友好 +10、实力 +0.5、体力 -1 */
{
  const st = fresh();
  const school = st.schools.list[1];
  school.friend = 40;
  st.schoolEvent = { id: 'joint_research', schoolId: school.id, schoolName: school.name, week: 20 };
  const friend0 = school.friend || 0;
  const str0 = st.playerStrength;
  const sta0 = st.groups[0].stamina;
  check(G.resolveSchoolEvent('go') === true, '友好事件应能选择');
  check((school.friend || 0) > friend0, '关系没有提升：' + school.friend);
  check(st.playerStrength > str0, '实力没有提升：' + st.playerStrength);
  check(st.groups[0].stamina === Math.max(0, sta0 - 1), '体力没有扣减');
  check(st.schoolEvent === null, '事件没有清空');
}

/* 对手比赛：实力高于对方 → 关系点 +8 */
{
  const st = fresh();
  const rival = st.schools.list.find(x => x.id === st.schools.rivalId) || st.schools.list[0];
  st.schools.rivalId = rival.id;
  st.playerStrength = 90;
  rival.strength = 40;
  st.schoolEvent = { id: 'friendly_contest', schoolId: rival.id, schoolName: rival.name, week: 22 };
  const rep0 = st.reputation || 0;
  check(G.resolveSchoolEvent('play') === true, '校际比赛应能选择');
  check((st.reputation || 0) === rep0 + 8, '赢下对手后关系点没有 +8：' + st.reputation);
}

/* 经费不足：付费选项被拒绝且事件保留 */
{
  const st = fresh();
  const school = st.schools.list[1];
  st.money = 100;
  st.schoolEvent = { id: 'joint_paper', schoolId: school.id, schoolName: school.name, week: 24 };
  check(G.resolveSchoolEvent('pay') === false, '经费不足时不应成功');
  check(!!st.schoolEvent, '失败后事件不应被清空');
  check(st.money === 100, '失败不应扣钱');
}

/* 迁移 */
{
  const st = fresh();
  delete st.schoolEvent;
  delete st.lastSchoolEventWeek;
  delete st.schoolEventCount;
  const API = sb.window.GameEngine.api;
  API.save();
  const back = API.load();
  check(back && back.schoolEvent === null, '读档后应补 schoolEvent');
  check(typeof back.lastSchoolEventWeek === 'number', '读档后应补 lastSchoolEventWeek');
}


/* 零和事件：按双方实力判定胜负 */
{
  const st = fresh();
  const sc = st.schools.list[1];
  st.schools.rivalId = sc.id;
  sc.strength = 40;
  st.playerStrength = 90;
  st.schoolEvent = { id: 'quota', schoolId: sc.id, schoolName: sc.name, week: 26 };
  const fame0 = st.fame || 0;
  check(G.resolveSchoolEvent('fight') === true, '零和事件应能选择');
  check((st.fame || 0) > fame0, '赢了名额后名声没有提升');
  // 输的一方
  const st2 = fresh();
  const sc2 = st2.schools.list[1];
  sc2.strength = 95;
  st2.playerStrength = 40;
  st2.schoolEvent = { id: 'quota', schoolId: sc2.id, schoolName: sc2.name, week: 27 };
  const friend0 = sc2.friend || 0;
  check(G.resolveSchoolEvent('fight') === true, '零和事件（输）应能选择');
  check((sc2.friend || 0) < friend0, '输了之后关系没有下降');
}

if (fail.length) {
  console.error('FAIL 学校事件：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log('PASS 学校事件：触发 / 友好效果 / 对手胜负 / 经费不足 / 迁移 全部通过');
