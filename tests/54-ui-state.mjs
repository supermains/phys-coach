// UI 状态：不写入存档 / 读档重置 / 旧档兼容
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

G.reset({ neutral: true });
const st = G.getState();
check(Object.keys(st).indexOf('ui') === -1, 'ui 仍是 state 的可枚举字段');
check(JSON.stringify(st).indexOf('"ui"') === -1, 'JSON 里仍有 ui');
const saved = JSON.parse(store.get('phys-coach-sim-v1'));
check(!('ui' in saved), '存档里仍有 ui');

st.ui.tab = 'admin';
check(G.getState().ui.tab === 'admin', 'uiState 修改不生效');
G.advance();
const saved2 = JSON.parse(store.get('phys-coach-sim-v1'));
check(!('ui' in saved2), '推进后存档又写入了 ui');

G.reset({ neutral: true });
check(G.getState().ui.tab === 'coach', '重置后 UI 没有回到默认');

// 旧存档带 ui：读档时迁移到内存，但不回写
const old = JSON.parse(store.get('phys-coach-sim-v1'));
old.ui = { tab: 'admin', adminTab: 'facility' };
store.set('phys-coach-sim-v1', JSON.stringify(old));
const els2 = new Map();
const doc2 = { getElementById(id) { if (!els2.has(id)) els2.set(id, { innerHTML: '', textContent: '', style: {} }); return els2.get(id); }, addEventListener() {} };
const sb2 = { document: doc2, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb2.window = sb2; sb2.globalThis = sb2; vm.createContext(sb2); vm.runInContext(code, sb2);
const st2 = sb2.window.PhysCoach.getState();
check(st2.ui.tab === 'admin' && st2.ui.adminTab === 'facility', '旧档 ui 没迁移到 uiState');

/* 旧档迁移：facilities.coach 对象 {1:2,2:2,3:2} → 3 名 Lv2 教练，迁移后删除该字段 */
{
  G.reset({ neutral: true });
  const raw = JSON.parse(store.get('phys-coach-sim-v1'));
  delete raw.coachList;
  raw.facilities = Object.assign({}, raw.facilities, { coach: { 1: 2, 2: 2, 3: 2 } });
  store.set('phys-coach-sim-v1', JSON.stringify(raw));
  const newEnv = () => {
    const els3 = new Map();
    const doc3 = { getElementById(id) { if (!els3.has(id)) els3.set(id, { innerHTML: '', textContent: '', style: {} }); return els3.get(id); }, addEventListener() {} };
    const sb3 = { document: doc3, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
    sb3.window = sb3; sb3.globalThis = sb3; vm.createContext(sb3); vm.runInContext(code, sb3);
    return sb3;
  };
  const s3 = newEnv();
  const loaded = s3.window.GameEngine.api.load();
  check(loaded, '旧档 load() 失败');
  const list = loaded.coachList || [];
  check(list.length === 3, '旧档 3 名教练没有迁移出来：' + list.length);
  check(list.every(c => c.level === 2), '旧档教练等级不对：' + list.map(c => c.level).join('/'));
  check(list[0].groupId === 'g1', '迁移出的教练没有按顺序分配到组：' + list[0].groupId);
  check(list.filter(c => c.groupId).length === 1, '多余教练不应分配到不存在的组');
  check(!('coach' in (loaded.facilities || {})), '迁移后没有删除 facilities.coach');
  check(!('coach' in (JSON.parse(store.get('phys-coach-sim-v1')).facilities || {})), '迁移没有回写');

  // 数字旧值：1 名该等级教练
  G.reset({ neutral: true });
  const raw2 = JSON.parse(store.get('phys-coach-sim-v1'));
  delete raw2.coachList;
  raw2.facilities = Object.assign({}, raw2.facilities, { coach: 3 });
  store.set('phys-coach-sim-v1', JSON.stringify(raw2));
  const s4 = newEnv();
  const loaded2 = s4.window.GameEngine.api.load();
  check(loaded2 && (loaded2.coachList || []).length === 1, '数字旧值没有迁移出 1 名教练：' + (loaded2 && (loaded2.coachList || []).length));
  check(loaded2.coachList[0].level === 3, '数字旧值教练等级不对：' + (loaded2.coachList[0] && loaded2.coachList[0].level));
  check(!('coach' in (loaded2.facilities || {})), '数字旧值迁移后没有删除 facilities.coach');
}

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: UI 状态（不入档 / 重置 / 旧档迁移 / facilities.coach 迁移）');
