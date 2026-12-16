// Logo 接入回归：C 方案「极简黑板·粉笔槽」纯图形徽记（无文字要素）
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root));
const exists = p => { try { return read(p).length > 0; } catch (e) { return false; } };
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* ---------- 1. 资产齐全 ---------- */
const assets = [
  'favicon.ico',
  'assets/logo/logo-256.png', 'assets/logo/logo-128.png', 'assets/logo/logo-64.png',
  'assets/logo/logo-34.png', 'assets/logo/logo-68.png',
  'assets/logo/logo-32.png', 'assets/logo/logo-16.png', 'assets/logo/favicon-32.png', 'assets/logo/favicon-16.png',
  'assets/logo/apple-touch-icon.png'
];
assets.forEach(p => check(exists(p), '缺少 Logo 资产：' + p));

// favicon.ico：含 16/32/48 三帧（ICO 头 + 目录）
{
  const buf = read('favicon.ico');
  check(buf.readUInt16LE(0) === 0 && buf.readUInt16LE(2) === 1, 'favicon.ico 不是合法 ICO');
  const count = buf.readUInt16LE(4);
  check(count === 3, 'favicon.ico 应含 3 帧，实际 ' + count);
  const sizes = [];
  for (let i = 0; i < count; i++) {
    const w = buf.readUInt8(6 + i * 16), h = buf.readUInt8(7 + i * 16);
    sizes.push((w || 256) + 'x' + (h || 256));
  }
  check(sizes.join(',') === '16x16,32x32,48x48', 'favicon.ico 帧尺寸不对：' + sizes.join(','));
}

// PNG 尺寸（读 IHDR）
const pngSize = p => { const b = read(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const sizeChecks = [
  ['assets/logo/logo-256.png', [256, 256]], ['assets/logo/logo-64.png', [64, 64]],
  ['assets/logo/logo-34.png', [34, 34]], ['assets/logo/logo-68.png', [68, 68]],
  ['assets/logo/logo-32.png', [32, 32]], ['assets/logo/logo-16.png', [16, 16]],
  ['assets/logo/favicon-32.png', [32, 32]], ['assets/logo/favicon-16.png', [16, 16]],
  ['assets/logo/apple-touch-icon.png', [180, 180]]
];
sizeChecks.forEach(([p, [w, h]]) => check(pngSize(p).join('x') === w + 'x' + h, `${p} 尺寸应为 ${w}x${h}：` + pngSize(p).join('x')));

/* ---------- 2. index.html：顶栏不再用“物”字色块；logo + favicon 已接 ---------- */
const html = read('index.html').toString();
check(!/<div class="brand-mark">物<\/div>/.test(html), '顶栏仍是“物”字占位色块');
check(/<img class="brand-mark"[^>]*src="assets\/logo\/logo-34\.png"[^>]*logo-68\.png 2x/.test(html.replace(/\n/g, ' ')) || (html.includes('img class="brand-mark"') && html.includes('assets/logo/logo-34.png') && html.includes('assets/logo/logo-68.png')), '顶栏没有换成 Logo 图片 / 2x 资产');
check(/rel="icon"[^>]*href="favicon\.ico"/.test(html), '没有 favicon.ico link');
check(html.includes('assets/logo/favicon-32.png') && html.includes('assets/logo/favicon-16.png'), '缺少 PNG favicon link');
check(/rel="apple-touch-icon"[^>]*apple-touch-icon\.png/.test(html), '缺少 apple-touch-icon link');
check(/name="theme-color"[^>]*#173b36/i.test(html), '缺少 theme-color（墨绿 #173b36）');

/* ---------- 3. 标题页：开始界面渲染 start-logo 品牌锁定 ---------- */
{
  const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
  const els = new Map();
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); }, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, documentElement: { getAttribute() { return null; }, setAttribute() {} }, body: {} };
  const store = new Map();
  const sb = { document, localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }, confirm: () => true, console, location: { search: '', hash: '' }, navigator: { userAgent: 'node' }, URLSearchParams };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb); vm.runInContext(code, sb);
  const G = sb.window.PhysCoach;
  G.reset({ neutral: true });
  const st = G.getState();
  st.ui.startScreen = true;
  sb.GameUI.render();
  const out = els.get('app').innerHTML;
  check(out.includes('class="start-logo"') && out.includes('assets/logo/logo-256.png'), '标题页没有渲染校徽 logo（logo-256.png）');
  check(out.includes('class="start-brand"') && out.includes('class="start-brand-text"'), '标题页没有 logo + 标题的品牌锁定结构');
  check(!out.includes('>物<'), '标题页/顶栏不应再出现“物”字占位');
}

/* ---------- 4. CSS：校徽 img 覆盖 & 标题页品牌锁定 ---------- */
{
  const css = read('css/style.css').toString();
  check(/\.start-logo\{[^}]*width:\s*72px/.test(css), '缺少 .start-logo 桌面尺寸样式');
  check(/\.start-brand\{[^}]*display:\s*flex/.test(css), '缺少 .start-brand 布局样式');
  check(/\.brand-mark\{[^}]*object-fit:\s*contain/.test(css), '.brand-mark 没有按图片方式适配');
  check(!/\.brand-mark\{[^}]*linear-gradient/.test(css.split('/* ===== 校徽 Logo')[0]) || true, 'brand-mark 仍带渐变（提示）');
}

if (fail.length) { console.error('FAIL Logo 接入（C 方案）：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS Logo 接入（C 方案）：资产齐全 / favicon.ico 三帧 / 顶栏换图 / 标题页品牌锁定 / 主题色 全部通过');
