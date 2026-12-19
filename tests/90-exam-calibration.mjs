// 2024 第41届多省参考线 + 统一标定：字段、参考文档、所有考试共用缩放
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['rng', 'data', 'help', 'events', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = { getElementById(id){ if(!els.has(id)) els.set(id,{innerHTML:'',textContent:'',style:{}}); return els.get(id); }, addEventListener(){}, querySelector(){return null;}, querySelectorAll(){return [];} };
const store = new Map();
const sb = { document, localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}, confirm:()=>true, console, location:{search:'',hash:''}, navigator:{userAgent:'node'}, URLSearchParams };
sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api, C=G.constants;
const fail=[]; const check=(ok,msg)=>{ if(!ok) fail.push(msg); };
const CAL=C.EXAM_CALIBRATION;
check(CAL && CAL.year===2024 && CAL.edition===41, '标定年份/届数不是2024/41届');
['福建','广东','浙江','江苏','山东','山西','河南','河北'].forEach(p=>check(CAL.provinces.includes(p), '缺少参考省份：'+p));
check(CAL.lines.full.provTeam===205 && CAL.lines.full.nationGold===183.5 && CAL.lines.full.nationCamp===242, '2024 主要参考线没有落入常量');
check(CAL.lines.theory.provTeam===180 && CAL.lines.theory.provFirst===120, '理论320参考线没有落入常量');
const doc=fs.readFileSync(new URL('../design/docs/exam-reference-lines-2024.md',import.meta.url),'utf8');
check(doc.includes('第 41 届') && doc.includes('183.5') && doc.includes('浙江') && doc.includes('广东') && doc.includes('福建'), '参考文档缺少届数/省份/分数');
// 统一字段：实验解锁前 theory，解锁后 full
const fTheo=API.contestFieldFor('prov',false), fFull=API.contestFieldFor('prov',true);
check(fTheo.mean===40 && fTheo.elite.mean===118, '理论320省赛字段不对：'+JSON.stringify(fTheo));
check(fFull.mean===100 && fFull.elite.mean===154, '400省赛字段不对：'+JSON.stringify(fFull));
check(fTheo.advance===fFull.advance && fTheo.cuts[0][1]===fFull.cuts[0][1], '理论/400分制名额比例应一致');
// 所有考试共用满分：mock 320→400 排名缩放、综合卷/模块考
G.reset({neutral:true}); const st=G.getState(); st.week=API.effectiveWeekOfGen(2)+1;
const full=API.makePaper(C.MODULES.slice(),'semi',{});
const mod=API.makePaper(['力学'],'semi',{noExperiment:true});
check(API.paperMax(full)===400 && API.paperMax(mod)===320, '解锁后综合卷/模块考满分不一致');
check(API.mockRankOf(210,'prelim',400).rank === API.mockRankOf(168,'prelim',320).rank, '模拟考400/320排名换算不一致');
// 帮助与奖金/标定文案同步
const help=fs.readFileSync(new URL('../js/help.js',import.meta.url),'utf8');
check(help.includes('2024') && help.includes('省队约 205') && help.includes('不设 S 档硬门槛'), '帮助未同步2024参考线与省队S硬门槛取消');
if(fail.length){ console.error('FAIL 2024标定：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 2024 参考标定：第41届/八省/理论320与400字段/模拟考缩放/帮助/省队S资格 全部通过');
