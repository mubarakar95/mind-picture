// Does word help repair slips? Settings are chosen on person 1, then tested on the other people.
import { readFileSync, writeFileSync } from "node:fs"; import { best, chances } from "../app/decoder.js"; import { finish, helped, knows, LETTERS, COUNT } from "../app/words.js"; import { KEYSET } from "../app/keys.js";
const TEXT = ["open my mail please", "can you turn the light off", "i am cold", "please call my sister tonight", "what time is the meeting tomorrow", "thank you for the lovely flowers", "i would like some water", "tell grandpa i will visit on sunday", "the music is too loud", "where did you put my glasses", "i want to watch the football", "my back hurts again"];
const load = (w) => JSON.parse(readFileSync(`results/scores${w}.json`)).out;
function fit(s, sec) { let b = [Infinity]; for (let k = 1; k <= 40; k += 0.5) { let l = 0; s[sec].forEach((v, i) => (l -= Math.log(chances(v, k)[i % 40] + 1e-12))); if (l < b[0]) b = [l, k]; } return b[1]; }
const one = load(1), sure = Object.fromEntries([1, 2, 3].map((s) => [s, fit(one, s)])); console.log("sureness from person 1", sure, "words", COUNT);
function run(who, sec, trust) {
  const s = load(who)[sec], used = Array(40).fill(0); let n = 0, raw = 0, help = 0, w = 0, rawW = 0, helpW = 0; const show = [];
  for (const t of TEXT) {
    const marks = [], got = [...t].map((c) => { const k = KEYSET.indexOf(c), v = s[(used[k]++ % 6) * 40 + k], p = chances(v, sure[sec]), m = {}; LETTERS.forEach((l) => (m[l] = p[KEYSET.indexOf(l)])); marks.push(m); return KEYSET[best(v)].length > 1 ? "#" : KEYSET[best(v)]; }).join(""), fix = helped(marks, trust);
    [...t].forEach((c, i) => { n++; raw += got[i] === c; help += fix[i] === c; }); t.split(" ").forEach((x, i, a) => { const at = a.slice(0, i).join(" ").length + (i ? 1 : 0); w++; rawW += got.substr(at, x.length) === x; helpW += fix.substr(at, x.length) === x; }); show.push([got, fix]);
  }
  return { raw: raw / n, help: help / n, rawW: rawW / w, helpW: helpW / w, show };
}
let top = [0]; for (const trust of [0.3, 0.5, 0.8, 1, 1.3]) { const v = run(1, 1, trust).help + run(1, 2, trust).help; console.log("person 1, trust", trust, v.toFixed(4)); if (v > top[0]) top = [v, trust]; }
const out = { sure, trust: top[1], words: COUNT, unknown: [...new Set(TEXT.join(" ").split(" "))].filter((w) => !knows(w)), people: {} };
for (const who of [8, 15, 22, 29]) for (const sec of [1, 2, 3]) { const { show, ...r } = run(who, sec, top[1]); (out.people[who] ??= {})[sec] = r; if (sec === 2 && who !== 22) show.slice(0, 5).forEach((x) => console.log(who, x.join("  =>  "))); }
for (const sec of [1, 2, 3]) { const a = (k) => (Object.values(out.people).reduce((t, p) => t + p[sec][k], 0) / 4 * 100).toFixed(1); console.log(`${sec} s: letters ${a("raw")}% -> ${a("help")}%, whole words ${a("rawW")}% -> ${a("helpW")}%`); }
let saved = 0, all = 0; for (const t of TEXT) for (const w of t.split(" ")) { all += w.length + 1; let i = 1; while (i < w.length && !finish(w.slice(0, i)).includes(w)) i++; saved += i < w.length ? w.length - i : 0; } console.log("key presses saved by finishing words", (saved / all * 100).toFixed(0) + "%", "not in list:", out.unknown); out.saved = saved / all;
writeFileSync("results/words.json", JSON.stringify(out, null, 1));
