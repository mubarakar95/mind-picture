// Collect every measured number the page shows.
import { readFileSync, writeFileSync } from "node:fs"; import { best, chances, SURE } from "../app/decoder.js";
const words = JSON.parse(readFileSync("results/words.json")), people = {}, WHO = [1, 8, 15, 22, 29], mean = (a) => a.reduce((x, y) => x + y) / a.length, sums = {};
for (const w of WHO) { const { right, move, out } = JSON.parse(readFileSync(`results/scores${w}.json`)); people[w] = { right, move, act: {} };
  for (const s of [1, 2, 3]) { let ok = 0, bad = 0, ask = 0; out[s].forEach((v, i) => { if (i % 40 > 7) return; const e = v.slice(0, 8), p = chances(e, SURE[s]), b = best(p); if (p[b] < 0.7) ask++; else b === i % 40 ? ok++ : bad++; }); people[w].act[s] = { ok: ok / 48, bad: bad / 48, ask: ask / 48 }; } }
for (const s of [1, 2, 3]) sums[s] = { keys: mean(WHO.map((w) => people[w].right[s])), ok: mean(WHO.map((w) => people[w].act[s].ok)), bad: mean(WHO.map((w) => people[w].act[s].bad)), ask: mean(WHO.map((w) => people[w].act[s].ask)), raw: mean([8, 15, 22, 29].map((w) => words.people[w][s].raw)), help: mean([8, 15, 22, 29].map((w) => words.people[w][s].help)) };
console.log(sums); writeFileSync("app/data/results.json", JSON.stringify({ people, sums, saved: words.saved }));
