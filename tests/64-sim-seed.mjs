// sim 与浏览器（同一套 rng.js + 引擎）同种子初始名单对拍
import fs from 'node:fs';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname;
const code = ['rng', 'data', 'engine', 'ui', 'main']
  .map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function browserNames(seed) {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {}, dataset: {} }); return els.get(id); },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  };
  const store = new Map();
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console,
    location: { search: '?seed=' + seed, hash: '' },
    navigator: { userAgent: 'node' }, URLSearchParams
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(code, sb);
  return sb.window.PhysCoach.getState().students.map(s => s.name);
}

const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const res = spawnSync(process.execPath, ['tools/sim.mjs', '--names', '--seeds', '3'], { cwd: root, encoding: 'utf8' });
check(res.status === 0, 'sim --names 运行失败：' + (res.stderr || '').slice(0, 300));
const sim = {};
String(res.stdout || '').split('\n').forEach(line => {
  const m = line.match(/^seed (\d+): (.+)$/);
  if (m) sim[Number(m[1])] = m[2].split(',');
});
for (let seed = 1; seed <= 3; seed++) {
  check(!!sim[seed], `sim 没有输出 seed ${seed} 的名单`);
  if (!sim[seed]) continue;
  const browser = browserNames(seed);
  check(sim[seed].join(',') === browser.join(','), `seed ${seed} sim 与浏览器不一致：sim=${sim[seed].join(',')} browser=${browser.join(',')}`);
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: sim 与浏览器同种子初始名单一致（1~3）');
