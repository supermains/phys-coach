// UI 点击链路静态检查：每个进入 closest() 选择器的 data-* 都必须有对应的 el.dataset.X 分支
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
const fail = [];
const check = (ok, msg) => { if (!ok) fail.push(msg); };

const start = src.indexOf('[data-act],[data-mod]');
const end = src.indexOf("')", start);
check(start >= 0 && end > start, '找不到点击分发器的 closest 选择器');
const selector = src.slice(start, end);
const attrs = [...new Set([...selector.matchAll(/\[data-([a-z-]+)\]/g)].map(m => m[1]))];
const camel = a => a.split('-').map((p, i) => i ? p[0].toUpperCase() + p.slice(1) : p).join('');
const handled = new Set([...src.matchAll(/el\.dataset\.([A-Za-z0-9]+)/g)].map(m => m[1]));
const missing = attrs.filter(a => !handled.has(camel(a)));

check(attrs.length > 60, '选择器属性数量异常：' + attrs.length);
check(!missing.length, '这些 data-* 在选择器里但没有处理分支：' + missing.join(', '));

/* 关键弹窗按钮必须有处理 */
const must = [
  ['data-event-choice', 'resolveEvent'],
  ['data-school-event-choice', 'resolveSchoolEvent'],
  ['data-upgrade-apply', 'applyForUpgrade'],
  ['data-reclock', 'lockCandidate'],
  ['data-result-close', 'resultDismissed'],
];
must.forEach(([attr, fn]) => {
  const name = camel(attr.replace(/^data-/, ''));
  check(handled.has(name), `缺少 ${attr} 的处理分支`);
  check(src.includes(fn), `处理分支里没有调用 ${fn}`);
});

if (fail.length) {
  console.error('FAIL UI 点击链路：\n - ' + fail.join('\n - '));
  process.exit(1);
}
console.log(`PASS UI 点击链路：${attrs.length} 个 data-* 全部有处理分支`);
