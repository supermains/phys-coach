// 刷新读档：课表含习题课时不能回退成新档（load 期间 state 尚未建立）
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');

function makeEnv(store) {
  const els = new Map();
  const document = {
    getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {}, dataset: {} }); return els.get(id); },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }
  };
  const sb = {
    document,
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    confirm: () => true, console, location: { search: '', hash: '' }, navigator: { userAgent: '' }
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(code, sb, { filename: 'bundle.js' });
  return sb;
}

const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };
const store = new Map();
const A = makeEnv(store);
A.window.PhysCoach.reset({ neutral: true });
const r = A.window.PhysCoach.setSchedule('g1', [
  { act: 'drill', mod: '力学', mode: 'combo', style: 'sym' },
  { act: 'class', mod: '电磁学' },
  { act: 'fullExam', diff: 'semi' }
]);
check(r.ok, '第一局设置课表失败：' + JSON.stringify(r));
A.window.PhysCoach.advance();                 // 推进一周并写入存档
// 模拟旧档里残留一条“初三/高一学生”的退役判定
const saved = JSON.parse(store.get('phys-coach-sim-v1'));
saved.retire = { list: [{ sid: saved.students[0].id, chance: 1, due: saved.week + 3 }] };
store.set('phys-coach-sim-v1', JSON.stringify(saved));

// 新沙箱 = 刷新页面：main.js 启动时自动 load
const B = makeEnv(store);
const st = B.window.PhysCoach.getState();
check(st.week === 2, '刷新后周次不对：' + st.week + '（疑似读档失败，回退成新档）');
check(st.groups[0].schedule && st.groups[0].schedule[0].act === 'drill', '刷新后课表被重置：' + JSON.stringify(st.groups[0].schedule));
check(st.groups[0].schedule[0].style === 'sym', '刷新后习题课风格丢失：' + JSON.stringify(st.groups[0].schedule[0]));
check(st.groups[0].schedule[1].mod === '电磁学', '刷新后第二槽模块丢失：' + JSON.stringify(st.groups[0].schedule[1]));
check(st.groups[0].schedule[2].act === 'fullExam' && st.groups[0].schedule[2].diff === 'semi', '刷新后考试槽位丢失：' + JSON.stringify(st.groups[0].schedule[2]));
check(!st.retire || !st.retire.list || st.retire.list.length === 0, '读档没有清理初三/高一学生的陈旧退役判定：' + JSON.stringify(st.retire));
const raw = JSON.parse(store.get('phys-coach-sim-v1'));
check(raw && raw.v === 9, '刷新后存档版本不是 9');

/* 备份档：主档损坏时回退上一份可用存档 */
{
  const bak = store.get('phys-coach-sim-v1.bak');
  check(!!bak, '没有生成备份存档');
  store.set('phys-coach-sim-v1', '{bad json');
  const C = makeEnv(store);
  const stC = C.window.PhysCoach.getState();
  check(stC && stC.week >= 1, '主档损坏后没有从备份读档');
  check(C.window.GameEngine.api.wasBackupLoaded() === true, '没有标记为备份恢复');
}

if (fail.length) { console.error('FAIL:\n' + fail.join('\n')); process.exit(1); }
console.log('PASS: 刷新读档保留课表（含习题课风格）/ 周次 / 存档版本');
