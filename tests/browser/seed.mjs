import fs from 'node:fs';
const PORT = 9333;
const URL_GAME = new URL('../../index.html', import.meta.url).href;
const created = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(created.webSocketDebuggerUrl);
let seq = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
const send = (m, p = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method: m, params: p })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception));
  return r.result.result.value;
};
const fails = []; const check = (ok, msg) => { if (!ok) fails.push(msg); };

await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url: URL_GAME }); await sleep(1200);
await ev(`localStorage.clear(); 1`); await sleep(100);
await ev(`location.reload(); 1`).catch(() => {}); await sleep(1500);

/* 1) 顶栏种子徽章与弹窗 */
const seed = await ev(`PhysCoach.getState().seed`);
check(Number.isInteger(seed), '新局没有 seed：' + seed);
const badge = await ev(`document.getElementById('seedBadge').textContent`);
check(badge.includes(String(seed)), '种子徽章没有显示当前种子：' + badge);
await ev(`document.getElementById('seedBadge').click(); 1`);
await sleep(150);
const panel = await ev(`document.querySelector('.seed-panel') ? document.querySelector('.seed-panel').innerText : ''`);
check(panel.length > 0, '点击种子徽章没有打开弹窗');
check(panel.includes('#' + seed), '种子弹窗没有大号种子：' + panel.slice(0, 120));
const link = await ev(`document.querySelector('.seed-link').innerText`);
check(link.includes('?seed=' + seed) && link.includes('fresh=1'), '挑战链接格式不对：' + link);
check((await ev(`document.querySelectorAll('[data-seed-copy],[data-seed-challenge]').length`)) === 2, '种子弹窗缺少复制/重开按钮');
await ev(`document.querySelector('[data-seed-close]').click(); 1`);
await sleep(100);
check((await ev(`!!document.querySelector('.seed-panel')`)) === false, '关闭后种子弹窗仍存在');

/* 2) ?seed=0 合法 */
await ev(`localStorage.clear(); 1`); await sleep(80);
await send('Page.navigate', { url: URL_GAME + '?seed=0' }); await sleep(1500);
const st0 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(st0.seed === 0, '?seed=0 没有生效：' + st0.seed);
const badge0 = await ev(`document.getElementById('seedBadge').textContent`);
check(badge0.includes('0'), '?seed=0 徽章显示异常：' + badge0);

/* 3) ?seed=42&fresh=1 无存档时直接开种子局 */
await ev(`localStorage.clear(); 1`); await sleep(80);
await send('Page.navigate', { url: URL_GAME + '?seed=42&fresh=1' }); await sleep(1500);
const st42 = JSON.parse(await ev(`JSON.stringify(PhysCoach.getState())`));
check(st42.seed === 42, 'fresh=1 没有按 URL 种子开局：' + st42.seed);
check(st42.students.length >= 4, 'fresh=1 没有生成学生');

if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS: 种子徽章 / 弹窗 / 挑战链接 / ?seed=0 / ?seed=42&fresh=1');
ws.close(); process.exit(0);
