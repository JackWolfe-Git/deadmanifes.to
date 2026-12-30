/* Orangwurds level generator. Pure functions, no DOM: the same file bakes levels in Node and runs in the page.
   A level is a short string:  cols ; WORD row col dir path ; ...
   row/col/dir place the word in the crossword, path lists its tile cells (base 36, one character each).
   Letters and use-counts are derived from the paths, so they can never disagree with the answers. */
const OW = (() => {
  const rng = seed => { // xmur3 hash into mulberry32: same seed, same level, on every device
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16;
    return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // longest first with some jitter. The random draw happens once per word, outside the sort: engines call a comparator differently
  const longFirst = (words, r, jitter) => shuffle(words, r).map(w => [w, w.length + (r() - .5) * jitter]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const reverse = w => [...w].reverse().join("");
  const clashes = (a, b) => a.includes(b) || b.includes(a) || a.includes(reverse(b)) || b.includes(reverse(a));

  // twelve steps: words, shortest, longest letter count, rough letters in total
  const STEPS = [
    {n:3,min:3,max:4,sum:11},{n:4,min:3,max:5,sum:17},{n:4,min:3,max:6,sum:20},{n:5,min:3,max:6,sum:24},
    {n:5,min:3,max:7,sum:27},{n:6,min:3,max:7,sum:31},{n:6,min:3,max:8,sum:34},{n:6,min:4,max:8,sum:37},
    {n:7,min:3,max:8,sum:39},{n:7,min:4,max:9,sum:43},{n:8,min:3,max:9,sum:45},{n:8,min:3,max:9,sum:48}];

  // fewest tiles the words could ever share down to: each letter as often as its greediest word needs it
  const floor = words => { const m = {}; for (const w of words) { const c = {}; for (const l of w) m[l] = Math.max(m[l] || 0, c[l] = (c[l] || 0) + 1); } return Object.values(m).reduce((a, b) => a + b, 0); };

  function pick(bank, step, r) {
    let best = null;
    for (let t = 0; t < 60; t++) {
      const out = [];
      for (const w of shuffle(bank, r)) {
        if (w.length < step.min || w.length > step.max || out.some(o => clashes(o, w))) continue;
        out.push(w); if (out.length === step.n) break;
      }
      if (out.length < step.n) continue;
      const miss = Math.abs(out.join("").length - step.sum) + floor(out) * .5;
      if (!best || miss < best.miss) best = {out, miss};
    }
    return best && best.out;
  }

  const LIM = {w: 11, h: 9};
  function crossword(words, r, tries = 40) {
    let best = null;
    for (let t = 0; t < tries; t++) {
      const cells = new Map(), put = [], key = (y, x) => (y + 50) * 200 + x + 50;
      let y0 = 0, x0 = 0, y1 = 0, x1 = 0;
      const lay = (w, y, x, d) => { // -1 not allowed, otherwise number of crossings
        const dy = d, dx = 1 - d; let hit = 0;
        if (cells.has(key(y - dy, x - dx)) || cells.has(key(y + dy * w.length, x + dx * w.length))) return -1;
        for (let i = 0; i < w.length; i++) {
          const yy = y + dy * i, xx = x + dx * i, c = cells.get(key(yy, xx));
          if (c) { if (c.l !== w[i] || c.d & (1 << d)) return -1; hit++; }
          else if (cells.has(key(yy + dx, xx + dy)) || cells.has(key(yy - dx, xx - dy))) return -1;
        }
        return hit;
      };
      const commit = (w, y, x, d) => {
        [...w].forEach((l, i) => { const k = key(y + d * i, x + (1 - d) * i), c = cells.get(k); if (c) c.d |= 1 << d; else cells.set(k, {l, d: 1 << d}); });
        put.push({w, y, x, d}); y0 = Math.min(y0, y); x0 = Math.min(x0, x);
        y1 = Math.max(y1, y + d * (w.length - 1)); x1 = Math.max(x1, x + (1 - d) * (w.length - 1));
      };
      let queue = longFirst(words, r, 4);
      commit(queue.shift(), 0, 0, r() < .7 ? 0 : 1);
      let crossings = 0, stuck = 0;
      while (queue.length && stuck < queue.length) {
        const w = queue.shift(); let top = null;
        for (const p of put) for (let i = 0; i < p.w.length; i++) for (let j = 0; j < w.length; j++) if (p.w[i] === w[j]) {
          const d = 1 - p.d, y = p.y + p.d * i - d * j, x = p.x + (1 - p.d) * i - (1 - d) * j;
          const ny = Math.min(y0, y), nx = Math.min(x0, x), my = Math.max(y1, y + d * (w.length - 1)), mx = Math.max(x1, x + (1 - d) * (w.length - 1));
          if (mx - nx >= LIM.w || my - ny >= LIM.h) continue;
          const hit = lay(w, y, x, d); if (hit < 1) continue;
          const s = hit * 12 - (my - ny + 1) * (mx - nx + 1) * .4 + r() * 6;
          if (!top || s > top.s) top = {s, y, x, d, hit};
        }
        if (top) { commit(w, top.y, top.x, top.d); crossings += top.hit; stuck = 0; } else { queue.push(w); stuck++; }
      }
      if (queue.length) continue;
      const h = y1 - y0 + 1, wd = x1 - x0 + 1, s = crossings * 8 - h * wd * .5 - h * 1.5;
      if (!best || s > best.s) best = {s, crossings, slots: put.map(p => ({w: p.w, r: p.y - y0, c: p.x - x0, d: p.d}))};
    }
    return best;
  }

  const near = (W, H) => Array.from({length: W * H}, (_, i) => {
    const x = i % W, y = i / W | 0, o = [];
    if (y) o.push(i - W); if (x < W - 1) o.push(i + 1); if (y < H - 1) o.push(i + W); if (x) o.push(i - 1);
    return o;
  });

  // every distinct set of tiles that spells the word, up to `cap` sets
  function traces(grid, nb, word, cap = 2) {
    const sets = new Map(), path = [];
    const go = (i, k) => {
      if (grid[i] !== word[k] || path.includes(i)) return;
      path.push(i);
      if (k === word.length - 1) { const id = path.slice().sort((a, b) => a - b).join(); if (!sets.has(id)) sets.set(id, path.slice()); }
      else for (const j of nb[i]) { if (sets.size >= cap) break; go(j, k + 1); }
      path.pop();
    };
    for (let i = 0; i < grid.length && sets.size < cap; i++) go(i, 0);
    return [...sets.values()];
  }

  function board(words, r, W, H, maxUse = 4) {
    const nb = near(W, H), grid = Array(W * H).fill(""), use = Array(W * H).fill(0), paths = {};
    const queue = longFirst(words, r, 3);
    for (const w of queue) {
      let best = null, budget = 260;
      const path = [];
      const walk = (i, k) => {
        if (budget-- < 0 || path.includes(i) || (grid[i] && (grid[i] !== w[k] || use[i] >= maxUse))) return false;
        path.push(i);
        if (k === w.length - 1) {
          let s = r() * 1.5;
          for (const c of path) {
            if (grid[c]) s += 5;
            else for (const j of nb[c]) if (grid[j]) s += .5; // hug what is already there
          }
          const mine = new Set(path);
          for (const c of path) for (const j of nb[c]) if (!grid[j] && !mine.has(j) && nb[j].every(q => grid[q] || mine.has(q))) s -= 2; // do not strand a gap
          if (!best || s > best.s) best = {s, p: path.slice()};
          path.pop(); return true;
        }
        for (const j of shuffle(nb[i], r)) if (walk(j, k + 1)) { path.pop(); return true; }
        path.pop(); return false;
      };
      const starts = shuffle([...grid.keys()], r);
      for (let round = 0; round < 2; round++) for (const i of starts) { budget = 260; walk(i, 0); }
      if (!best) return null;
      best.p.forEach((c, k) => { grid[c] = w[k]; use[c]++; }); paths[w] = best.p;
    }
    return {W, H, grid, use, paths, nb};
  }

  const linked = b => { // every tile reachable from every other
    const on = b.grid.map((l, i) => l ? i : -1).filter(i => i >= 0), seen = new Set([on[0]]), q = [on[0]];
    while (q.length) for (const j of b.nb[q.pop()]) if (b.grid[j] && !seen.has(j)) { seen.add(j); q.push(j); }
    return seen.size === on.length;
  };

  const SIZES = [[3,3],[4,3],[4,4],[5,4],[6,4],[5,5],[6,5],[6,6]];
  function tiles(words, r, rounds = 60) {
    const letters = words.join("").length, longest = Math.max(...words.map(w => w.length));
    let best = null, tried = 0;
    const fit = SIZES.filter(([w, h]) => w * h >= longest && w * h >= letters * .5 && w * h <= letters * .95);
    for (const [W, H] of fit.length ? fit : [[6, 6]]) for (let t = 0; t < rounds; t++) {
      tried++;
      const b = board(words, r, W, H); if (!b || !linked(b)) continue;
      const gaps = b.grid.filter(l => !l).length, s = -gaps * 2 - Math.max(0, W * H - gaps - letters * .62); // fewer tiles means bigger numbers
      if (best && s <= best.s) continue;
      if (!words.every(w => traces(b.grid, b.nb, w).length === 1)) continue; // the no-dead-ends rule
      best = {...b, s, gaps};
    }
    return best && {...best, tried};
  }

  const encode = (cw, b) => b.W + ";" + cw.slots.map(s => s.w + s.r + s.c.toString(36) + s.d + b.paths[s.w].map(i => i.toString(36)).join("")).join(";");
  function decode(str) {
    const [W, ...rest] = str.split(";"), cols = +W, slots = rest.map(t => {
      const m = /^([A-Z]+)(\d)([0-9a-z])([01])([0-9a-z]+)$/.exec(t);
      return {w: m[1], r: +m[2], c: parseInt(m[3], 36), d: +m[4], path: [...m[5]].map(x => parseInt(x, 36))};
    });
    const rows = Math.floor(Math.max(...slots.flatMap(s => s.path)) / cols) + 1, grid = Array(cols * rows).fill(""), use = Array(cols * rows).fill(0);
    for (const s of slots) s.path.forEach((i, k) => { grid[i] = s.w[k]; use[i]++; });
    return {cols, rows, grid, use, slots, nb: near(cols, rows)};
  }

  // words in, level out. Same seed always gives the same level: limits are counts, never clock time.
  function build(words, seed, effort = 1) {
    const r = rng(seed), cw = crossword(words, r, 40 * effort); if (!cw) return null;
    const b = tiles(words, r, 30 * effort); if (!b) return null;
    return {level: encode(cw, b), gaps: b.gaps, tried: b.tried, crossings: cw.crossings};
  }
  function make(bank, stepNo, seed, effort = 1) {
    for (let k = 0; k < 120; k++) {
      const words = pick(bank, STEPS[stepNo], rng(seed + "/w" + k)); if (!words) return null;
      const out = build(words, seed + "/" + k, effort); if (out) return {...out, draws: k + 1};
    }
    return null;
  }
  // one a day, same for everyone: the pack rotates by date, Monday is gentle and Sunday is hard
  function daily(packs, y, m, d) {
    const day = Math.round(Date.UTC(y, m, d) / 864e5), wd = (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7;
    const pack = packs[day % packs.length], step = [3, 4, 5, 6, 7, 8, 10][wd];
    return {...make(pack.words, step, "daily-" + day), pack, step};
  }
  // a pasted code: returns the cleaned code if it is a sound, solvable level, otherwise null
  function read(text) {
    const str = String(text).replace(/[\s"'`,]/g, ""), parts = str.split(";");
    if (str.length > 400 || !/^[1-6]$/.test(parts[0]) || parts.length < 2 || parts.length > 13) return null;
    if (!parts.slice(1).every(t => /^[A-Z]{3,9}[0-8][0-9a][01][0-9a-z]{3,9}$/.test(t))) return null;
    const L = decode(str), W = L.cols, cw = new Map(), tile = [];
    if (L.rows > 6) return null;
    for (let n = 0; n < L.slots.length; n++) {
      const s = L.slots[n];
      if (s.path.length !== s.w.length || new Set(s.path).size !== s.w.length) return null;
      if (L.slots.some((o, m) => m < n && clashes(o.w, s.w))) return null;
      for (let k = 0; k < s.w.length; k++) {
        const y = s.r + s.d * k, x = s.c + (1 - s.d) * k, id = y + "," + x, i = s.path[k];
        if (y >= LIM.h || x >= LIM.w || (cw.has(id) && cw.get(id) !== s.w[k])) return null;
        if ((tile[i] && tile[i] !== s.w[k]) || (k && !L.nb[s.path[k - 1]].includes(i))) return null;
        cw.set(id, s.w[k]); tile[i] = s.w[k];
      }
    }
    return L.slots.every(s => traces(L.grid, L.nb, s.w).length === 1) ? str : null;
  }
  return {read, daily, rng, shuffle, clashes, STEPS, LIM, near, traces, decode, build, make, pick};
})();
if (typeof module !== "undefined") module.exports = OW;
