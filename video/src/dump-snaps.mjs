// 从还活着的模拟页面里，把 run2 的关键存档快照导出到 video/sim/snaps/。
import fs from 'node:fs/promises';

const BASE = 'http://127.0.0.1:9333';
const OUT = new URL('../assets/sim/snaps/', import.meta.url).pathname;
const NEED = ['c5-run2', 'c6-run2', 'c29-run2', 'c30-run2', 'c33-run2', 'y2-34-run2', 'c53-run2', 'c54-run2', 'c57-run2', 'y3-58-run2', 'final-run2'];

const targets = await (await fetch(`${BASE}/json/list`)).json();
await fs.mkdir(OUT, { recursive: true });

let ok = 0;
for (const t of targets.filter(x => x.type === 'page')) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  try {
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  } catch { continue; }
  let seq = 0; const pending = new Map();
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); p(m); } });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, m => (m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };
  const has = await ev('typeof window.__SNAPS === "object" && window.__SNAPS && !!window.__SNAPS.run2');
  if (!has) { ws.close(); continue; }
  for (const key of NEED) {
    const json = await ev(`window.__SNAPS.run2[${JSON.stringify(key)}] || ''`);
    if (!json) { console.log('missing', key); continue; }
    await fs.writeFile(`${OUT}${key}.json`, json);
    console.log('saved', key, (json.length / 1024).toFixed(0) + 'KB');
    ok++;
  }
  ws.close();
  if (ok) break;
}
console.log('total', ok);
