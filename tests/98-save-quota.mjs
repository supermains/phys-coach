// 长局存档配额回归：主档接近/超过备份阈值时，优先保证主档写入，不再因整份备份占满 localStorage 而丢档
import fs from 'node:fs'; import vm from 'node:vm';
const code=['rng','data','help','events','engine','ui','main'].map(f=>fs.readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8')).join('\n');
const els=new Map(); const document={getElementById(id){if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',style:{}});return els.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];}};
const store=new Map(); const QUOTA=1800000;
const total=()=>[...store.entries()].reduce((n,[k,v])=>n+k.length+v.length,0);
const localStorage={getItem:k=>store.get(k)??null,setItem(k,v){v=String(v);const old=store.get(k);const next=total()-(old?old.length:0)+v.length;if(next>QUOTA) throw new Error('QuotaExceededError');store.set(k,v);},removeItem:k=>store.delete(k)};
const sb={document,localStorage,confirm:()=>true,console,location:{search:'',hash:''},navigator:{userAgent:'node'},URLSearchParams}; sb.window=sb;sb.globalThis=sb;vm.createContext(sb);vm.runInContext(code,sb);
const G=sb.window.PhysCoach, API=sb.window.GameEngine.api; const fail=[]; const check=(ok,m)=>{if(!ok)fail.push(m);};
G.reset({neutral:true,seed:7}); const st=G.getState();
const growTo=(target,mark)=>{let i=0;while(JSON.stringify(st).length<target){st.log.push({w:st.week,text:(mark||'L')+i+':'+'x'.repeat(300)});i++;}};
// 小档：保留备份
growTo(800000,'A'); let r=API.save(); check(r!==false,'小档保存返回 false');
check(store.has('phys-coach-sim-v1'),'小档主存档缺失');
const len1=(store.get('phys-coach-sim-v1')||'').length; check(len1>=800000,'小档主存档长度异常：'+len1);
// 增长到 900k；主+备份仍可容纳
growTo(900000,'B'); r=API.save(); check(store.has('phys-coach-sim-v1.bak'),'900k 时备份不应被删');
// 增长到 1.1M：超过备份阈值 → 删备份、只写主档，必须成功且是最新状态
growTo(1100000,'C_MARK'); r=API.save();
check(r!==false,'大档保存返回 false');
const raw=store.get('phys-coach-sim-v1')||'';
check(raw.length>=1100000,'大档主存档没有更新：'+raw.length);
check(raw.includes('C_MARK'),'大档主存档不是最新状态');
check(!store.has('phys-coach-sim-v1.bak'),'大档保存后仍保留整份备份，可能挤爆配额');
check(total()<=QUOTA,'保存后存储总量超过配额');
const loaded=API.load(); check(!!loaded && loaded.log.some(x=>String(x.text||'').includes('C_MARK')),'刷新/读档后丢掉了最新进度');
if(fail.length){console.error('FAIL 存档配额：\n - '+fail.join('\n - '));process.exit(1);}
console.log('PASS 存档配额：小档保留备份；大档（>1M 字符）自动删除备份并成功写入最新主档，读档不丢进度');
