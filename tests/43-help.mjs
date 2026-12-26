// 帮助 / 教程：首次自动弹出、5 步快速开始、目录章节、关闭与重开
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'help', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){ return null; } };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset({ neutral: true });
sb.GameUI.render();
let html = els.get('app').innerHTML;
check(html.includes('help-overlay'), '新开局没有自动弹出帮助');
check(html.includes('快速开始'), '帮助里没有快速开始');
check(html.includes('第 1 / 5 步'), '快速开始不是 5 步');
check(html.includes('学生与成长') && html.includes('比赛与奖项') && html.includes('外培与竞赛机构'), '帮助目录缺少核心章节');

G.helpNext();
html = els.get('app').innerHTML;
check(html.includes('第 2 / 5 步'), '下一步没有推进');

G.helpFinish();
html = els.get('app').innerHTML;
check(!html.includes('help-overlay'), '点开始游戏后帮助没有关闭');
check(G.getState().tutorialDone === true, '教程完成后没有标记');

G.openHelp('camp');
html = els.get('app').innerHTML;
check(html.includes('help-overlay') && html.includes('外培与竞赛机构'), '重新打开机构章节失败');
check(html.includes('天立集团'), '机构章节没有列出机构');
check(!html.includes('undefined'), '帮助出现 undefined');
G.closeHelp();

G.openHelp('student');
html = els.get('app').innerHTML;
check(html.includes('学生与成长') && html.includes('潜力上限'), '学生章节内容不完整');
G.closeHelp();
G.openHelp('school');
html = els.get('app').innerHTML;
check(html.includes('竞赛班建制') && html.includes('拔尖班'), '竞赛班帮助章节不完整');
G.closeHelp();
check(sb.window.HELP_SECTIONS.length === 12, '章节数量不是 12：' + sb.window.HELP_SECTIONS.length);
check(sb.window.HELP_SECTIONS.some(x => x.id === 'finalSprint'), '缺少决赛冲刺帮助章节');
G.openHelp('eval');
html = els.get('app').innerHTML;
check(html.includes('办学评估与学校评级') && html.includes('主动申请') && html.includes('省示范'), '办学评估帮助章节不完整');
check(html.includes('办学条件') && html.includes('撤并'), '教育局评估帮助缺少办学条件/撤并说明');
G.closeHelp();


/* P1：搜索过滤 + 上下文帮助按钮 */
{
  const st = G.getState();
  G.openHelp('quickstart');
  st.ui.helpSearch = '课内';
  sb.GameUI.render();
  html = els.get('app').innerHTML;
  check(html.includes('课内考试'), '搜索“课内”没有匹配章节');
  check(!html.includes('学生与成长'), '搜索没有过滤掉无关章节');
  st.ui.helpSearch = '';
  st.ui.tab = 'admin'; st.ui.adminTab = 'partner'; st.ui.helpOpen = false;
  sb.GameUI.render();
  html = els.get('app').innerHTML;
  check(html.includes('data-help-section="camp"'), '机构卡没有上下文帮助按钮');
  st.ui.tab = 'academic';
  sb.GameUI.render();
  html = els.get('app').innerHTML;
  check(html.includes('data-help-section="academic"'), '课内卡没有上下文帮助按钮');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 帮助（首次弹出 / 5 步教程 / 目录章节 / 关闭重开）');
