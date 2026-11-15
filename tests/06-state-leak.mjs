// “全模块”选择不应泄漏到不支持它的行动里
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener(t, f) { this._handler = f; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const click = d => document._handler({ target: { closest: sel => (Object.keys(d).some(k => sel.includes('data-' + k)) ? { dataset: d } : null) } });
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

G.reset();
click({ act: 'walk' }); click({ mod: '全模块' });
check(els.get('app').innerHTML.includes('顺带自习「全模块」'), '全模块散步应显示全模块顺带自习');

click({ act: 'class' });
check(G.getState().ui.mod === '力学', '切到上课后模块没有归位：' + G.getState().ui.mod);

click({ act: 'self' }); click({ mod: '全模块' });
G.getState().stamina = 3; G.getState().money = 5000;
G.act('self', '全模块', 's1');
const st = G.getState();
const bad = st.students.filter(s => '全模块' in s.xp);
check(bad.length === 0, '出现了非法模块 key');
check(st.students.every(s => ['力学','电磁学','热学','光学','近代物理'].every(m => s.xp[m] > 0)), '自习全模块没有覆盖五科');

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 全模块状态不会泄漏，且顺带自习按全模块执行');
