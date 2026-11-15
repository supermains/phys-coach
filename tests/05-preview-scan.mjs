import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); }, addEventListener(t, f) { this._handler = f; } };
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;

// 测试用：重置时把学习能力/勤奋固定为 1，避免随机属性影响断言
const _resetRaw = G.reset.bind(G);
G.reset = () => _resetRaw({ neutral: true });
const click = (d) => document._handler({ target: { closest: sel => (Object.keys(d).some(k => sel.includes('data-' + k)) ? { dataset: d } : null) } });
const bad = [];
const read = () => (els.get('app').innerHTML.match(/<div class="preview">([\s\S]*?)<\/div>/) || [])[1] || '';

['self', 'class', 'camp', 'moduleExam', 'fullExam', 'walk', 'meal'].forEach(actId => {
  click({ act: actId });
  ['prelim', 'semi', 'final'].forEach(diff => {
    click({ diff });
    ['D', 'C', 'B', 'A', 'S'].forEach(cd => click({ campdiff: cd }));
    ['力学', '全模块'].forEach(mod => {
      click({ mod });
      const text = read().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (/NaN|undefined/.test(text) || !text) bad.push(`${actId}/${diff}/${mod}: ${text.slice(0, 100)}`);
    });
  });
});

click({ act: 'camp' }); click({ mod: '全模块' });
const t = read().replace(/<[^>]+>/g, ' ');
if (!/五科合计/.test(t)) bad.push('全模块预览缺失：' + t.slice(0, 100));

if (bad.length) { console.error('FAIL:\n' + bad.slice(0, 6).join('\n')); process.exit(1); }
console.log('PASS: 7 活动 × 3 考试难度 × 5 外培难度 × 2 模块范围，预览无 NaN');
