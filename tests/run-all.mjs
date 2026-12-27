// 跑 Node 测试（不需要浏览器）。部分测试含随机采样，失败时自动重试一次，
// 重试通过时会同时打印首轮失败原因（方便定位偶发失败）。
//
//   node tests/run-all.mjs                    # 全量
//   node tests/run-all.mjs 52 eval            # 只跑文件名/内容匹配这些关键字的测试
//
// 全量时数量应与 tests/README.md 的表格一致（当前 100 个）；过滤时不校验数量。
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('.', import.meta.url);
const EXPECTED_COUNT = 100;
const args = process.argv.slice(2).filter(a => !a.startsWith('-'));
const allFiles = readdirSync(dir).filter(f => /^\d{2,3}-.*\.mjs$/.test(f)).sort();
const filtered = args.length
  ? allFiles.filter(f => args.some(a => f.includes(a)))
  : allFiles;
if (args.length && !filtered.length) {
  console.error('✗ 没有匹配的测试：' + args.join(' '));
  process.exit(1);
}
const files = filtered;

// README 是测试清单的唯一来源：缺文件 / 多文件都能定位到具体编号
let documented = [];
try {
  const md = readFileSync(new URL('README.md', dir), 'utf8');
  documented = [...new Set([...md.matchAll(/`(\d{2,3}-[A-Za-z0-9_-]+\.mjs)`/g)].map(m => m[1]))];
} catch (e) { /* README 缺失时只做数量校验 */ }
const missing = documented.filter(f => !allFiles.includes(f));
const undocumented = allFiles.filter(f => !documented.includes(f));

let metaFailed = false;
if (args.length) { /* 过滤模式：跳过数量校验 */ }
else if (files.length < EXPECTED_COUNT) {
  console.error(`✗ 测试数量不足：发现 ${files.length} 个，应为 ${EXPECTED_COUNT} 个`);
  if (missing.length) console.error('  缺失编号：' + missing.join(', '));
  else console.error('  缺失编号：' + files.map(f => f.slice(0, 2)).join(',') + ' 之外有编号空缺');
  metaFailed = true;
} else if (files.length > EXPECTED_COUNT) {
  console.warn(`⚠ 测试数量 ${files.length} 个，多于文档记录的 ${EXPECTED_COUNT} 个：请更新 tests/README.md 与相关文档`);
  if (undocumented.length) console.warn('  未写入 README 的测试：' + undocumented.join(', '));
}

let failed = 0;
for (const f of files) {
  let ok = false, line = '', firstFail = '', retried = false;
  for (let attempt = 0; attempt < 2 && !ok; attempt++) {
    const r = spawnSync(process.execPath, [new URL(f, dir).pathname], { encoding: 'utf8' });
    const out = (r.stdout + r.stderr).trim();
    line = out.split('\n').filter(l => /PASS|FAIL|Error/.test(l)).pop() || '';
    ok = r.status === 0;
    if (!ok && attempt === 0) {
      firstFail = out.split('\n').filter(l => l.trim()).slice(-6).join('\n');
    } else if (ok && attempt === 1) {
      retried = true;
    }
  }
  console.log(`${ok ? '✓' : '✗'} ${f} ${line}`);
  if (retried) {
    console.log(`  (首轮失败后重试通过) 首轮失败原因：\n${firstFail.split('\n').map(l => '    ' + l).join('\n')}`);
  }
  if (!ok) failed++;
}
console.log(failed ? `\n${failed} 个测试失败` : args.length ? `\n全部通过（${files.length} 个匹配测试）` : `\n全部通过（${files.length}/${EXPECTED_COUNT} 个测试）`);
process.exit(failed || metaFailed ? 1 : 0);
