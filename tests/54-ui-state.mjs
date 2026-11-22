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

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: UI 状态（不入档 / 重置 / 旧档迁移）');
