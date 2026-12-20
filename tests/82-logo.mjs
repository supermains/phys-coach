// 现代 SVG Logo 接入 + 8bit/像素风 UI 残留清理回归
import fs from 'node:fs';
import vm from 'node:vm';
const root = new URL('..', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root));
const exists = p => { try { return read(p).length > 0; } catch (e) { return false; } };
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 1. 现代 Logo 资产与 HTML 接入 */
check(exists('assets/logo/logo-modern.svg'), '缺少现代 SVG Logo 资产');
const html = read('index.html').toString();
check(/<img class="brand-mark"[^>]*src="assets\/logo\/logo-modern\.svg"/.test(html), '顶栏未使用现代 SVG Logo');
check(/rel="icon"[^>]*href="assets\/logo\/logo-modern\.svg"/.test(html), '未使用现代 SVG favicon');
check(/rel="icon"[^>]*href="favicon\.ico"/.test(html) === false, '仍引用旧 favicon.ico');
check(!html.includes('assets/logo/logo-34.png') && !html.includes('assets/logo/favicon-32.png'), 'index 仍引用旧像素 logo 资产');
check(!html.includes('assets/art/title-scene.png'), 'index 仍引用旧像素插画');

/* 2. 标题页：现代 Logo + 无 8BIT 徽章/像素插画 */
{
  const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
  const els = new Map();
  const document = { getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); }, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, documentElement: { getAttribute() { return null; }, setAttribute() {}, removeAttribute() {} }, body: {} };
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
  check(out.includes('class="start-logo"') && out.includes('assets/logo/logo-modern.svg'), '标题页未渲染现代 SVG Logo');
  check(out.includes('class="start-brand"') && out.includes('class="start-brand-text"'), '标题页缺少 Logo + 标题品牌结构');
  check(!out.includes('8-BIT') && !out.includes('8bit') && !out.includes('title-scene.png'), '标题页仍出现 8bit 徽章或旧像素插画');
  check(!out.includes('>物<'), '标题页不应出现“物”字占位');
}

/* 3. CSS：现代主题，无 8bit 主题块 / 像素字体 / 像素化图片 */
{
  const css = read('css/style.css').toString();
  check(!/\[data-theme="8bit"\]/.test(css), 'CSS 仍有 data-theme="8bit" 规则');
  check(!/font-pixel|Ark Pixel|Cubic 11/.test(css), 'CSS 仍加载/引用像素字体');
  check(!/image-rendering\s*:\s*pixelated/.test(css), 'CSS 仍有 image-rendering:pixelated');
  check(/\.start-logo\{[^}]*width:\s*58px/.test(css), '缺少现代 .start-logo 尺寸样式');
  check(/\.start-brand\{[^}]*display:\s*flex/.test(css), '缺少 .start-brand 布局样式');
  check(/\.brand-mark\{[^}]*object-fit:\s*contain/.test(css), '.brand-mark 没有按图片方式适配');
  check(/\.pf-panel\{[^}]*var\(--card/.test(css), '学生档案弹窗未使用现代主题变量');
}
{
  const js = ['js/main.js', 'js/ui.js'].map(p => read(p).toString()).join('\n');
  check(!/setAttribute\(['"]data-theme['"],\s*['"]8bit['"]\)/.test(js), 'JS 仍会启用 8bit 主题');
  check(!js.includes('8-BIT'), 'JS 仍包含 8-BIT 文案');
}

if (fail.length) { console.error('FAIL 现代 Logo / 8bit 清理：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 现代 Logo / 8bit 清理：SVG Logo与favicon、标题页现代化、无8bit主题/像素字体/像素化样式 全部通过');
