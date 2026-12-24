// Score every recording with the browser's own decoder. node tools/measure.mjs 1 15 ...
import { readFileSync, writeFileSync } from "node:fs"; import { best, recording, scores } from "../app/decoder.js";
const filters = JSON.parse(readFileSync("app/data/filters.json"));
for (const who of process.argv.slice(2)) {
  const b = readFileSync(`app/data/typist${who}.bin`), all = new Int16Array(b.buffer, b.byteOffset, b.length / 2), out = { 1: [], 2: [], 3: [] }, move = {}, t0 = Date.now();
  for (let r = 0; r < 6; r++) for (let k = 0; k < 40; k++) for (const s of [1, 2, 3]) out[s].push([...scores(recording(all, k, r), s, filters)].map((v) => +v.toFixed(5)));
  const right = {}; for (const s of [1, 2, 3]) { right[s] = out[s].filter((v, i) => best(v) === i % 40).length / 240; const eight = out[s].filter((_, i) => i % 40 < 8); move[s] = eight.filter((v, i) => best(v.slice(0, 8)) === i % 8).length / 48; }
  writeFileSync(`results/scores${who}.json`, JSON.stringify({ right, move, out })); console.log(who, "40 keys", right, "8 commands", move, `${((Date.now() - t0) / 720).toFixed(0)} ms a decision`);
}
