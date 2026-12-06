// 快速平衡检查：3 seeds × 10 年（迭代用），完整结论仍用 sim.mjs --seeds 10
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const has = k => args.some(a => a === k || a.startsWith(k + '='));
const extra = [];
if (!has('--years')) extra.push('--years', '10');
if (!has('--seeds')) extra.push('--seeds', '3');
if (!has('--quiet')) extra.push('--quiet');
const r = spawnSync(process.execPath, [new URL('./sim.mjs', import.meta.url).pathname, ...extra, ...args], { stdio: 'inherit' });
process.exit(r.status == null ? 1 : r.status);
