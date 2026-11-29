/* 全局可复现随机数：在 data/engine 之前加载
 * 用法：?seed=12345 复现同一局；不传则自动生成种子。
 * 存档会保存 seed 与 rngState；读档后恢复 RNG 状态，保证“同种子 + 同操作”可复现。
 */
(function () {
  function mulberry32(seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.getState = () => a >>> 0;
    next.setState = v => { a = v >>> 0; };
    return next;
  }

  function urlSeed() {
    try {
      if (typeof location === 'undefined' || !location.search) return null;
      const raw = new URLSearchParams(location.search).get('seed');
      if (raw == null || raw === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 && n <= 0xffffffff ? (n >>> 0) : null;
    } catch (e) { return null; }
  }

  function randomSeed() {
    try {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const a = new Uint32Array(1);
        crypto.getRandomValues(a);
        if (a[0]) return a[0] >>> 0;
      }
    } catch (e) {}
    return ((Date.now() ^ ((Math.random() * 0xffffffff) >>> 0)) >>> 0) || 1;
  }

  const initialSeed = urlSeed();
  let seed = initialSeed == null ? randomSeed() : initialSeed;
  let rng = mulberry32(seed);

  // 全局接管：游戏里所有 Math.random 都走同一个可复现序列
  Math.random = () => rng();

  window.GameRng = {
    initialSeed,
    get seed() { return seed; },
    getState: () => rng.getState(),
    setState: v => { if (Number.isFinite(Number(v))) rng.setState(Number(v)); },
    reseed: s => {
      const n = Number(s);
      seed = Number.isFinite(n) && n >= 0 && n <= 0xffffffff ? (n >>> 0) : randomSeed();
      rng = mulberry32(seed);
      return seed;
    },
    newSeed: () => randomSeed()
  };
})();
