// 存档导出/导入 v13.2：导出包、校验预览、覆盖导入、旧原始档、坏档回滚、UI 入口
import fs from 'node:fs'; import vm from 'node:vm';
const root = new URL('..', import.meta.url);
const code=['rng','data','help','events','art','engine','ui','main'].map(f=>fs.readFileSync(new URL('js/'+f+'.js', root),'utf8')).join('\n');
const KEY='phys-coach-sim-v1';
function boot(initial){
  const els=new Map();
  const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{},dataset:{},querySelector(){return null;}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
  const store=new Map(initial?Object.entries(initial):[]);
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const sb={document,localStorage,confirm:()=>true,console,location:{search:'',hash:'',reload(){}},navigator:{userAgent:'node'},URLSearchParams};
  sb.window=sb; sb.globalThis=sb; vm.createContext(sb); vm.runInContext(code,sb);
  return {sb,G:sb.window.PhysCoach,API:sb.window.GameEngine.api,store};
}
const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
const A=boot(); A.G.reset({neutral:true,seed:7}); A.G.advance(); A.G.advance();
const stA=A.G.getState();
const ex=A.API.exportSave();
check(ex&&ex.ok,'exportSave 失败');
check(/^phys-coach-save-y\d+-w\d+-seed7-\d{8}-\d{4}\.json$/.test(ex.filename||''),'导出文件名不符合预期：'+(ex&&ex.filename));
const wrap=JSON.parse(ex.json);
check(wrap.format==='phys-coach-save'&&wrap.formatVersion===1&&wrap.gameVersion,'导出包元信息缺失');
check(wrap.save&&wrap.save._saveFormat===2&&!('contests' in wrap.save)&&!('lastContest' in wrap.save),'导出包内部不是 compact 存档');
check(wrap.summary&&wrap.summary.week===stA.week&&wrap.summary.seed===7,'导出摘要不对：'+JSON.stringify(wrap.summary));
check(ex.bytes===ex.json.length&&ex.bytes<50000,'小局导出体积异常：'+ex.bytes);
// 预览
const ins=A.API.inspectSave(ex.json);
check(ins.ok&&ins.summary.week===stA.week&&ins.summary.students===stA.students.length&&ins.summary.source==='export-file','inspectSave 预览不对');
check(Array.isArray(ins.warnings),'inspectSave 应返回 warnings 数组');
// 导入到另一个已有进度的环境
const B=boot(); B.G.reset({neutral:false,seed:99}); B.G.advance();
const beforeRaw=B.store.get(KEY);
const imp=B.API.importSave(ex.json);
check(imp.ok,'importSave 失败：'+(imp&&imp.error));
const stB=B.G.getState();
check(stB.week===stA.week,'导入后周数不对：'+stB.week+' vs '+stA.week);
check(stB.seed===7,'导入后种子不对：'+stB.seed);
check(stB.students.map(x=>x.name).join(',')===stA.students.map(x=>x.name).join(','),'导入后学生名单不对');
check(stB.money===stA.money,'导入后经费不对');
check(JSON.stringify(stB.contests)===JSON.stringify(stA.contests),'导入后 contests（重建）不对');
check((stB.lastContest && stB.lastContest.week)===(stA.lastContest && stA.lastContest.week),'导入后 lastContest 不对');
const rawB=JSON.parse(B.store.get(KEY)||'{}');
check(rawB._saveFormat===2&&!('contests' in rawB),'导入后主档没有重新瘦身');
check(B.store.has(KEY+'.bak'),'导入前旧档没有留备份');
check(B.store.get(KEY+'.bak')===beforeRaw,'导入前备份不是旧主档');
// 旧版原始档（未 compact：带 contests / lastContest / 全量 awards）
const oldRaw=JSON.stringify(stA);
const C=boot(); C.G.reset({neutral:true,seed:11});
const insOld=C.API.inspectSave(oldRaw);
check(insOld.ok&&insOld.summary.oldFormat===true,'旧格式原始档应可预览并标 oldFormat');
const impOld=C.API.importSave(oldRaw);
check(impOld.ok&&C.G.getState().week===stA.week,'旧格式原始档导入失败');
const rawC=JSON.parse(C.store.get(KEY)||'{}');
check(rawC._saveFormat===2&&!('contests' in rawC),'旧档导入后没有自动瘦身');
// 坏档 / 不兼容档：拒绝且不改当前存档
const D=boot(); D.G.reset({neutral:true,seed:5}); D.G.advance();
const keepRaw=D.store.get(KEY), keepWeek=D.G.getState().week;
const bads=[
  ['', '空内容'], ['{bad', '坏 JSON'], ['[]', '数组'], ['{"format":"other","save":{}}', '未知包'], ['{"format":"phys-coach-save","save":{"v":999,"week":1,"money":1}}', '未来版本'], ['{"format":"phys-coach-save","save":{"v":13,"week":"x","money":1}}', '字段类型不对'],
];
bads.forEach(([txt,label])=>{
  const r=D.API.importSave(txt);
  check(r.ok===false&&r.error,label+' 应被拒绝');
  check(D.store.get(KEY)===keepRaw&&D.G.getState().week===keepWeek,label+' 被拒后原存档被改动');
});
const badFile=JSON.stringify({format:'phys-coach-save',formatVersion:1,save:{v:13,week:1,money:1,groups:[{id:'g1'}],students:[]}});
const rBad=D.API.importSave(badFile); check(rBad.ok===false,'缺字段的存档应被拒绝');
// 导出不应改变已有进度/存档
const E=boot({'phys-coach-sim-v1':JSON.stringify(wrap.save)}); const beforeExport=E.store.get(KEY); const e2=E.API.exportSave();
check(e2.ok&&E.store.get(KEY)===beforeExport,'exportSave 不应改写主档');
// UI 入口与静态接线
const ui=fs.readFileSync(new URL('js/ui.js', root),'utf8'); const html=fs.readFileSync(new URL('index.html', root),'utf8');
['data-save-open','data-save-export','data-save-copy','data-save-parse','data-save-import','data-save-cancel','data-save-close'].forEach(a=>check(ui.includes(a),'ui.js 缺少入口/按钮 '+a));
check(ui.includes('function renderSaveModal')&&ui.includes('renderSaveModal()'),'ui.js 未接入 renderSaveModal');
check(/data-save-open="1"/.test(html),'顶栏菜单缺少「存档备份」入口');
check(ui.includes('data-save-open="1">导入/导出存档')||ui.includes('导入/导出存档</button>'),'标题页缺少导入/导出入口');
check(fs.readFileSync(new URL('css/style.css', root),'utf8').includes('.save-overlay'),'style.css 缺少存档弹窗样式');
if(fail.length){ console.error('FAIL 存档导出/导入：\n - '+fail.join('\n - ')); process.exit(1); }
console.log('PASS 存档导出/导入：导出包/预览/覆盖导入/旧原始档/坏档回滚/自动瘦身/UI 入口');
