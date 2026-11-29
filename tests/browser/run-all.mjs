// 顺序跑全部浏览器测试（需要先启动 Edge headless + CDP 9333）：
//
//   "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --headless=new --no-sandbox \
//     --allow-file-access-from-files --remote-debugging-port=9333 --user-data-dir=/tmp/e2e-dsh about:blank &
//   node tests/browser/run-all.mjs
//
// 每个测试单独起一个 CDP 页面；任一失败则整体 exit 1。跑完可以 kill Edge。
import { spawnSync } from 'node:child_process';
const PORT = 9333;
const dir = new URL('.', import.meta.url);
const files = ['exam', 'stress', 'camp', 'all-module', 'groups-lock', 'seed'];

try {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  if (!r.ok) throw new Error('HTTP ' + r.status);
} catch (e) {
  console.error(`无法连接 CDP ${PORT}：${e.message}`);
  console.error('请先启动 Edge headless（见文件头注释）。');
  process.exit(2);
}

let failed = 0;
for (const name of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [new URL(name + '.mjs', dir).pathname], { encoding: 'utf8' });
  const out = (r.stdout + r.stderr).trim();
  const line = out.split('\n').filter(l => /PASS|FAIL|Error/.test(l)).pop() || '';
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} browser/${name}.mjs ${(Date.now() - t0) / 1000}s ${line}`);
  if (!ok) console.error(out.split('\n').slice(-15).join('\n'));
}
console.log(failed ? `\n${failed}/${files.length} 个浏览器测试失败` : `\n全部 ${files.length} 个浏览器测试通过`);
process.exit(failed ? 1 : 0);
