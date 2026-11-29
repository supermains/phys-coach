// 渲染完整性：属性引号成对、天赋词条结构正确（防止 data-tip 截断整页）
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}, confirm:()=>true, console };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok,msg)=>{ if(!ok) fail.push(msg); };

G.reset();
const out = els.get('app').innerHTML;

const quotes = (out.match(/"/g) || []).length;
check(quotes % 2 === 0, '渲染结果里的双引号不成对：' + quotes);

const chips = (out.match(/class="tal (good|bad)"/g) || []).length;
const tips = (out.match(/class="tal (?:good|bad)" data-tip="[^"]*">/g) || []).length;
check(chips > 0, '没有渲染出天赋词条');
check(tips === chips, `天赋词条的 data-tip 没有正确闭合：${tips}/${chips}`);

check(!/data-tip="[^"]*<span/.test(out), 'data-tip 吞掉了后面的标签（属性未闭合）');

/* 外培未解锁提示：写清「35 关系点」 */
{
  const st = G.getState();
  st.campUnlocked = false;
  st.ui.act = 'camp';
  sb.GameUI.render();
  const campHtml = els.get('app').innerHTML;
  check(campHtml.includes('35 关系点'), '外培未解锁提示没有写 35 关系点');
  check(campHtml.includes('外培未解锁'), '外培未解锁提示缺失');
}

/* 考试卡 / 模拟考卡不再输出 [[good:]] 之类的原始标记 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 9000; st.stamina = 3;
  st.students.forEach(s => { s.xp = Object.fromEntries(G.constants.MODULES.map(m => [m, 350])); s.stress = 0; });
  st.ui.act = 'fullExam'; st.ui.diff = 'prelim';
  G.act('fullExam', '力学', 's1');
  sb.GameUI.render();
  const examHtml = els.get('app').innerHTML;
  check(!examHtml.includes('[[') && !examHtml.includes(']]'), '考试卡仍在输出 [[...]] 原始标记');
  check(examHtml.includes('成绩') || examHtml.includes('得分'), '考试卡没有渲染成绩');
}

{
  G.reset({ neutral: true });
  const st = G.getState();
  st.students.forEach(s => { s.joinWeek = 1; s.stress = 0; s.sick = false; });
  ['1:city','1:prov','1:nation'].forEach(k => { st.contests[k] = { done: true, results: [] }; });
  st.week = 6;
  G.advance();   // 模拟考
  check(G.getState().lastExam && G.getState().lastExam.kind === 'mock', '没有触发模拟考');
  sb.GameUI.render();
  const mockHtml = els.get('app').innerHTML;
  check(!mockHtml.includes('[[') && !mockHtml.includes(']]'), '模拟考卡仍在输出 [[...]] 原始标记');
  check(!/\[\[good:/.test(mockHtml), '模拟考卡出现 [[good:]] 原始标记');
}

/* 方法论卡：开局显示 +0.0% */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.ui.tab = 'admin'; st.ui.adminTab = 'staff';
  sb.GameUI.render();
  const methodHtml = els.get('app').innerHTML;
  check(methodHtml.includes('方法论'), '方法论卡没有渲染');
  check(methodHtml.includes('+0.0%'), '方法论卡开局没有显示 +0.0%');
}

/* 自动时钟：顶栏控件 + 默认暂停横幅 + 暂停原因详情 */
{
  G.reset({ neutral: true });
  sb.GameUI.render();
  const bar = els.get('clockBar') ? els.get('clockBar').innerHTML : '';
  check(/data-clock-toggle/.test(bar) && /data-clock-settings/.test(bar), '顶栏缺少自动时钟控件');
  const defaultApp = els.get('app').innerHTML;
  check(/自动推进已就绪/.test(defaultApp), '自动推进默认暂停横幅缺失');
  const tb = els.get('timeBar') ? els.get('timeBar').innerHTML : '';
  check(/上半月|下半月/.test(tb) && /学年/.test(tb), '底部月份时间条缺失');

  const st = G.getState();
  st.clock.auto = true;
  st.clock.suspended = true;
  st.clock.lastPause = { key: 'stress', text: '学生压力过高：张三 92（阈值 85）', detail: '可安排体育/散步，或谈心降压。' };
  sb.GameUI.render();
  const appText = els.get('app').innerHTML;
  check(/学生压力/.test(appText), '自动暂停横幅没有显示暂停类别');
  check(/张三 92/.test(appText), '自动暂停横幅没有显示具体学生');
  check(/谈心降压/.test(appText), '自动暂停横幅没有显示处理建议');
  check(/去处理/.test(appText), '自动暂停横幅没有快捷处理按钮');
}

/* 回合制：课表旁有「执行安排」；自动模式不显示 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.clock.auto = false;
  sb.GameUI.render();
  check(/data-run-schedule/.test(els.get('app').innerHTML), '回合制课表缺少执行安排按钮');
  st.clock.auto = true;
  st.clock.suspended = true;
  sb.GameUI.render();
  check(!/data-run-schedule/.test(els.get('app').innerHTML), '自动模式不应显示执行安排按钮');
}

/* 课表考试槽位：动作 chips / 难度 chips / 课表卡费用提示 */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.money = 9999;
  st.groups[0].schedule = [
    { act: 'moduleExam', mod: '力学', diff: 'semi' },
    { act: 'fullExam', diff: 'prelim' },
    { act: 'sport' }
  ];
  sb.GameUI.render();
  const card = els.get('app').innerHTML;
  check(/模块考试/.test(card) && /综合考试/.test(card), '课表卡没有显示考试槽位');
  check(/考试费约 ¥/.test(card), '课表卡没有显示考试费用提示');
  st.ui.scheduleOpen = true;
  st.ui.scheduleDraft = st.groups[0].schedule.map(x => ({ ...x }));
  sb.GameUI.render();
  const modal = els.get('app').innerHTML;
  check(/data-schedule-act="moduleExam"/.test(modal) && /data-schedule-act="fullExam"/.test(modal), '课表编辑没有考试动作');
  check(/data-schedule-diff="semi"/.test(modal), '课表编辑没有考试难度选择');
  st.ui.scheduleOpen = false; st.ui.scheduleDraft = null;
}

/* 课表卡：单科练习不能出现风格名（旧档/切换模式后残留 style 也不显示） */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.groups[0].schedule = [
    { act: 'drill', mod: '力学', mode: 'single', style: 'math' },
    { act: 'drill', mod: '力学', mode: 'combo', style: 'math' },
    { act: 'drill', mod: '力学', mode: 'mixed', style: 'math' }
  ];
  sb.GameUI.render();
  const sched = els.get('app').innerHTML;
  check(!/单科练习 · 数学攻坚型/.test(sched), '单科练习仍显示了残留风格名');
  check(/单科练习 · 力学/.test(sched), '单科练习没有显示模块名');
  check(/组合练习 · 力学 × 数学攻坚型/.test(sched), '组合练习没有显示模块×风格');
  check(/综合卷 · 随机 2~4 科/.test(sched), '综合卷仍显示具体风格');
}

/* 习题课选择器：单科练习不显示风格，单风格练习不显示模块（含课表编辑） */
{
  G.reset({ neutral: true });
  const st = G.getState();
  st.ui.act = 'drill';
  const htmlFor = (mode) => { st.ui.drillMode = mode; sb.GameUI.render(); return els.get('app').innerHTML; };
  const single = htmlFor('single');
  check(!/data-drillstyle=/.test(single), '单科练习仍显示风格选择');
  check(/data-mod="/.test(single), '单科练习缺少模块选择');
  const style = htmlFor('style');
  check(!/data-mod="/.test(style), '单风格练习仍显示模块选择');
  check(/data-drillstyle=/.test(style), '单风格练习缺少风格选择');
  const combo = htmlFor('combo');
  check(/data-mod="/.test(combo) && /data-drillstyle=/.test(combo), '组合练习缺少模块或风格选择');
  check(/data-drillstyle="auto"/.test(combo), '组合练习缺少自动风格选项');
  const mixed = htmlFor('mixed');
  check(!/data-mod="/.test(mixed) && !/data-drillstyle=/.test(mixed), '综合卷仍显示模块/风格选择');
  check(/随机覆盖 2~4 科/.test(mixed), '综合卷没有说明随机覆盖范围');

  st.ui.scheduleOpen = true;
  st.ui.scheduleDraft = [
    { act: 'drill', mod: '力学', mode: 'single', style: 'est' },
    { act: 'drill', mod: '力学', mode: 'style', style: 'est' },
    { act: 'drill', mod: '力学', mode: 'mixed', style: 'est' }
  ];
  sb.GameUI.render();
  const sched = els.get('app').innerHTML;
  const styleCount = (sched.match(/data-schedule-style=/g) || []).length;
  const modCount = (sched.match(/data-schedule-mod=/g) || []).length;
  check(styleCount === 6, '课表单科槽位风格/自动选项数量不对：' + styleCount);
  check(modCount === 7, '课表单风格槽位模块/自动选项数量不对：' + modCount);
  check(/data-schedule-style="auto"/.test(sched) && /data-schedule-mod="auto"/.test(sched), '课表缺少单科/单风格自动遍历选项');
  check(/随机 2~4 科/.test(sched), '课表综合卷没有说明随机覆盖范围');
  st.ui.scheduleOpen = false; st.ui.scheduleDraft = null;
  st.ui.act = 'self';
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 渲染标记完整（引号成对 / 天赋词条闭合 / 外培提示 / 考试卡无原始标记 / 方法论 +0.0% / 习题课选择器）');
