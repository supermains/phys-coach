// 成就：解锁 / 去重 / 跨存档 / 成就点
import fs from 'node:fs';
import vm from 'node:vm';
const code = ['data', 'engine', 'ui', 'main'].map(f => fs.readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8')).join('\n');
const els = new Map();
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', style: {} }); return els.get(id); },
  addEventListener() {}, querySelector() { return null; }
};
const store = new Map();
const sb = { document, localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) }, confirm: () => true, console };
sb.window = sb; sb.globalThis = sb; vm.createContext(sb); vm.runInContext(code, sb);
const G = sb.window.PhysCoach;
const fail = []; const check = (ok, msg) => { if (!ok) fail.push(msg); };

G.reset({ neutral: true });
let p = G.achievements();
check(!!p.unlocked.rating_qu, '开局区重点成就没解锁');
const base = p.points;

const st = G.getState();
st.money = 100000;
G.checkAchievements();
p = G.achievements();
check(!!p.unlocked.money10w, '万元户没解锁');
check(p.points === base + 1, '万元户分数不对：' + p.points);

G.checkAchievements();
check(G.achievements().points === base + 1, '重复解锁加了分');

st.stats = { provFirst: 1, team: 0, natGold: 0, camp: 0 };
G.checkAchievements();
check(!!G.achievements().unlocked.first_prov, '省一成就没解锁');

G.reset({ neutral: true });
p = G.achievements();
check(!!p.unlocked.money10w && !!p.unlocked.first_prov, '重置后成就丢失');
check(p.points === base + 2, '重置后分数变了：' + p.points);

const st2 = G.getState();
st2.fame = 200;
st2.money = 1000000;
G.checkAchievements();
p = G.achievements();
check(!!p.unlocked.fame200, '传奇教练没解锁');
check(!!p.unlocked.money100w, '百万富翁没解锁');
check(p.points === base + 2 + 8 + 3, '分数合计不对：' + p.points);
check(G.getState().fame === 200, '成就检查不应改状态');


/* 两个曾经的不可达成就：三连省一 / 起死回生 */
{
  G.reset({ neutral: true });
  const s3 = G.getState();
  s3.yearly = [
    { season: 1, awards: { '省一': 1 } },
    { season: 2, awards: { '省一': 2 } },
    { season: 3, awards: { '省一': 1 } }
  ];
  G.checkAchievements();
  check(!!G.achievements().unlocked.three_excellent, '连续 3 年省一没有解锁三连省一');

  const s4 = G.getState();
  s4.wasBroke = true;
  s4.money = 20000;
  G.checkAchievements();
  check(!!G.achievements().unlocked.comeback, '经费翻身没有解锁起死回生');
}


/* S 级成就只能由「教练的估计」触发，不能泄露真实 XP */
{
  G.reset({ neutral: true });
  const s5 = G.getState();
  s5.students.forEach(x => { x.xp = Object.fromEntries(G.constants.MODULES.map(m => [m, 3000])); });
  G.checkAchievements();
  check(!G.achievements().unlocked.first_s, '真实 XP 全 S 不应直接解锁「第一个 S」（会泄露）');
  const a = s5.students[0];
  a.measure['力学'] = { obs: [{ w: s5.week, k: 1, daily: false }], est: 0.95, peak: 0.95, bad: 0 };
  G.checkAchievements();
  check(!!G.achievements().unlocked.first_s, '估计到 S 时应解锁「第一个 S」');
}

if (fail.length) { console.log('FAIL:'); fail.forEach(f => console.log(' - ' + f)); process.exit(1); }
console.log('PASS: 成就（解锁 / 去重 / 跨存档 / 成就点）');
