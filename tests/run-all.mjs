// 跑全部 Node 测试（不需要浏览器）。部分测试含随机采样，失败时自动重试一次。
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const dir = new URL('.', import.meta.url);
const files = readdirSync(dir).filter(f => /^\d\d-.*\.mjs$/.test(f)).sort();
let failed = 0;
for (const f of files) {
  let ok = false, line = '', retried = false;
  for (let attempt = 0; attempt < 2 && !ok; attempt++) {
    const r = spawnSync(process.execPath, [new URL(f, dir).pathname], { encoding: 'utf8' });
    line = (r.stdout + r.stderr).trim().split('\n').filter(l => /PASS|FAIL|Error/.test(l)).pop() || '';
    ok = r.status === 0;
    retried = attempt === 1;
  }
  console.log(`${ok ? '✓' : '✗'} ${f} ${ok && retried ? '(重试通过)' : ''} ${line}`);
  if (!ok) failed++;
}
console.log(failed ? `\n${failed} 个测试失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
