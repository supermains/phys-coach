// 开屏美术/像素校徽接入 + 8bit 主题清理回归
import fs from 'node:fs';
import vm from 'node:vm';
const root = new URL('..', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root));
const exists = p => { try { return read(p).length > 0; } catch (e) { return false; } };
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

/* 1. 原始美术资产与 HTML 接入 */
['assets/logo/logo-256.png','assets/logo/logo-34.png','assets/logo/logo-68.png','assets/logo/favicon-32.png','assets/logo/favicon-16.png','assets/logo/apple-touch-icon.png','favicon.ico','assets/art/title-scene.png','assets/icons/coach.png','assets/icons/academic.png','assets/icons/admin.png','assets/icons/contest.png','assets/icons/book.png','assets/icons/flask.png','assets/icons/idea.png','assets/icons/medal.png'].forEach(p => check(exists(p), '缺少美术资产：' + p));
const html = read('index.html').toString();
check(/<img class="brand-mark"[^>]*src="assets\/logo\/logo-34\.png"[^>]*logo-68\.png 2x/.test(html.replace(/\n/g, ' ')) || (html.includes('assets/logo/logo-34.png') && html.includes('assets/logo/logo-68.png')), '顶栏未恢复像素校徽 logo-34/logo-68');
check(/rel="icon"[^>]*href="favicon\.ico"/.test(html), '未恢复 favicon.ico');
check(html.includes('assets/logo/favicon-32.png') && html.includes('assets/logo/favicon-16.png'), '未恢复 PNG favicon');
check(/rel="apple-touch-icon"[^>]*apple-touch-icon\.png/.test(html), '未恢复 apple-touch-icon');
check(/name="theme-color"[^>]*#173b36/i.test(html), '主题色不是墨绿 #173b36');

/* 2. 标题页：开屏像素插画 + 像素校徽，但仍使用现代版式/无 8BIT 徽章 */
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
  check(out.includes('class="start-art"') && out.includes('assets/art/title-scene.png'), '标题页未恢复开屏图 title-scene.png');
  check(out.includes('class="start-logo"') && out.includes('assets/logo/logo-256.png'), '标题页未恢复像素校徽 logo-256.png');
  check(out.includes('class="start-brand"') && out.includes('class="start-brand-text"'), '标题页缺少 Logo + 标题品牌结构');
  check(!out.includes('8-BIT') && !out.includes('8bit'), '标题页仍出现 8bit 主题徽章/文案');
  check(!out.includes('>物<'), '标题页不应出现“物”字占位');
}

/* 3. CSS：现代主题壳保留，无 8bit 主题块/像素字体；开屏美术允许像素化渲染 */
{
  const css = read('css/style.css').toString();
  check(!/\[data-theme="8bit"\]/.test(css), 'CSS 仍有 data-theme="8bit" 规则');
  check(!/font-pixel|Ark Pixel|Cubic 11/.test(css), 'CSS 仍加载/引用像素字体');
  check(/\.start-art\{[^}]*image-rendering:\s*pixelated/.test(css), '开屏图未按像素美术渲染');
  check(/\.start-logo\{[^}]*width:\s*64px/.test(css), '缺少恢复后的 .start-logo 尺寸样式');
  check(/\.start-brand\{[^}]*display:\s*flex/.test(css), '缺少 .start-brand 布局样式');
  check(/\.brand-mark\{[^}]*object-fit:\s*contain/.test(css), '.brand-mark 没有按图片方式适配');
  check(/\.pf-panel\{[^}]*var\(--card/.test(css), '学生档案弹窗未使用现代主题变量');
  ['--accent-ink','--accent-border','--accent-border-strong','--accent-soft-2','--accent-selection'].forEach(v => check(new RegExp(v + ':').test(css), '现代主题缺少变量 ' + v));
}
{
  const js = ['js/main.js', 'js/ui.js'].map(p => read(p).toString()).join('\n');
  check(!/setAttribute\(['"]data-theme['"],\s*['"]8bit['"]\)/.test(js), 'JS 仍会启用 8bit 主题');
  check(!js.includes('8-BIT'), 'JS 仍包含 8-BIT 文案');
}

if (fail.length) { console.error('FAIL 开屏美术 / 8bit 清理：\n' + fail.map(x => ' - ' + x).join('\n')); process.exit(1); }
console.log('PASS 开屏美术 / 8bit 清理：原始开屏图与像素校徽已恢复，旧8bit主题/像素字体仍保持移除');
