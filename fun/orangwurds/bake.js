/* node bake.js  ->  levels.js : 12 levels per pack, no word repeated inside a pack */
const fs = require("fs"), OW = require("./gen.js"), {PACKS} = require("./banks.js");
const out = {}; const t0 = Date.now();
for (const p of PACKS) {
  const bad = p.words.filter((w, i) => !/^[A-Z]{3,9}$/.test(w) || p.words.indexOf(w) !== i);
  if (bad.length) throw Error(p.id + " bad words " + bad);
  let bank = p.words.slice(); out[p.id] = Array(12);
  for (const s of [0, 1, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]) { // two gentle openers, then hardest first while the long words last
    let best = null;
    for (let v = 0; v < 14; v++) {
      const g = OW.make(bank, s, `${p.id}-${s + 1}-v${v}`, 3); if (!g) continue;
      const L = OW.decode(g.level), tiles = L.grid.filter(Boolean).length, sum = L.slots.map(x => x.w).join("").length;
      const score = -g.gaps * 3 - tiles * .9 + sum * .55 - Math.abs(sum - OW.STEPS[s].sum) + g.crossings;
      if (!best || score > best.score) best = {...g, score};
    }
    if (!best) throw Error(`no level ${p.id} ${s + 1}`);
    out[p.id][s] = best.level;
    const used = OW.decode(best.level).slots.map(x => x.w); bank = bank.filter(w => !used.includes(w));
    best.used = used; console.log(p.id, s + 1, "gaps", best.gaps, "tiles", OW.decode(best.level).grid.filter(Boolean).length + "/" + used.join("").length, used.join(" "));
  }
}
fs.writeFileSync(__dirname + "/levels.js", "/* Baked by bake.js and passed by check.js. Do not edit by hand. */\nconst LEVELS = " + JSON.stringify(out, null, 1) + ";\nif (typeof module !== \"undefined\") module.exports = {LEVELS};\n");
console.log("baked in", (Date.now() - t0) / 1000, "s,", fs.statSync(__dirname + "/levels.js").size, "bytes");
