import { best, chances, KEYS, recording, ROUNDS, scores, SURE } from "./decoder.js";
import { finish, helped, LETTERS } from "./words.js";
import { KEYSET } from "./keys.js";
import { makeStrip } from "./strip.js";
import { COMMANDS, route, start, step, view } from "./computer.js";

const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)"), pct = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
const file = async (name) => { const r = await fetch(`data/${name}`); if (!r.ok) throw new Error(name); return r; }, status = (t) => ($("status").textContent = t);
const strip = makeStrip($("strip")), set = { who: 15, secs: 2, pace: 1 }, used = new Uint8Array(KEYS), people = new Map();
const PEOPLE = { 1: "has done this before", 8: "has done this before", 15: "first time", 22: "first time", 29: "first time" };
let filters, results, signals, line = [], busy = false, turn = 0, tab = "type";

// ---------- keys that rise as the signal matches them ----------
function makeKeys(box, defs, press) {
  const els = defs.map(([label, name], i) => { const b = document.createElement("button"), s = document.createElement("span"); b.type = "button"; b.className = "key"; s.textContent = label; if (label.length > 2) s.className = "long"; b.setAttribute("aria-label", name); b.append(s); b.onclick = () => press(i); box.append(b); return b; });
  return {
    want(i) { els.forEach((e, k) => { e.className = k === i ? "key want" : "key"; e.style.setProperty("--h", 0); }); },
    rise(s, share) { const v = [...s].slice(0, els.length), top = Math.max(...v), low = Math.min(...v); els.forEach((e, k) => e.style.setProperty("--h", (((v[k] - low) / (top - low || 1)) ** 4 * (0.3 + 0.7 * share)).toFixed(3))); },
    pick(i, ok) { els[i].classList.add(ok ? "right" : "wrong"); },
    clear() { els.forEach((e) => { e.className = "key"; e.style.setProperty("--h", 0); }); },
  };
}
const NAMES = { " ": ["space", "Space"], delete: ["delete", "Delete the last letter"], "clear word": ["delete word", "Delete the last word"], speak: ["speak", "Say it aloud"], word1: ["word 1", "First suggested word"], word2: ["word 2", "Second suggested word"], word3: ["word 3", "Third suggested word"], ".": [".", "Full stop"], ",": [",", "Comma"], "?": ["?", "Question mark"], "!": ["!", "Exclamation mark"], "'": ["'", "Apostrophe"], "-": ["-", "Hyphen"], ":": [":", "Colon"] };
const board = makeKeys($("keys"), KEYSET.map((k) => NAMES[k] ?? [k.toUpperCase(), k.toUpperCase()]), (i) => wish(() => typeKey(i)));
const eight = makeKeys($("commands"), COMMANDS.map((c) => [c, c]), (i) => wish(() => command(i)));

// ---------- one look: play a real recording and read it ----------
const frame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 120); });       // keeps going in a hidden tab
async function look(target, keys, pad) {
  const mine = turn, { secs, pace } = set, rec = recording(signals, target, used[target]++ % ROUNDS), total = secs + 0.14, on = strip.begin(rec, secs, filters[0]), t0 = performance.now(); let seen = 0.4;
  pad.want(target); status("Reading the signal…");
  for (;;) {
    await frame(); if (mine !== turn) { on.drop(); return null; }
    const t = Math.min(total, ((performance.now() - t0) / 1000) * pace); if (!calm.matches || t >= total) on.upTo(t / total);
    if (t >= total) break;
    if (t - 0.14 >= seen + 0.2) { seen = t - 0.14; pad.rise(scores(rec, seen, filters, keys), seen / secs); }
  }
  const s = scores(rec, secs, filters, keys); pad.rise(s, 1); const p = chances(s, SURE[secs]), pick = best(s); return { pick, p, sure: p[pick], on, wait: () => new Promise((r) => setTimeout(r, 420 / pace)) };
}
async function wish(job) { if (!signals || line.length > 60) return; line.push(job); if (busy) return; busy = true; while (line.length) await line.shift()(); busy = false; }
/** Drop whatever is playing or waiting. */
function halt() { turn++; line = []; auto = false; labels(); board.clear(); eight.clear(); }
let auto = false;
const labels = () => { $("auto").textContent = auto === "type" ? "Stop" : "Type a sentence for me"; $("autoMove").textContent = auto === "move" ? "Stop" : "Do it for me"; };

// ---------- typing ----------
let now = { fixed: "", marks: [], raw: [] }, past = [];
const message = () => now.fixed + (now.marks.length ? helped(now.marks) ?? "" : "");
const nice = (t) => t.replace(/\bi\b/g, "I").replace(/(^|[.!?] )([a-z])/g, (m, a, b) => a + b.toUpperCase());
const part = (t) => /[a-z']*$/.exec(t)[0];
function paintType() {
  const t = message(); $("text").textContent = nice(t); $("text").classList.toggle("live", !!t); $("raw").replaceChildren(...now.raw.map(({ c, ok }) => { const e = document.createElement(c.length > 1 ? "b" : ok ? "span" : "i"); e.style.display = "inline"; e.textContent = c === " " && !ok ? "␣" : c; return e; }));
  $("words").replaceChildren(...finish(part(t)).map((w, i) => { const b = document.createElement("button"), n = document.createElement("small"); b.type = "button"; n.textContent = `word ${i + 1}`; b.append(n, w); b.onclick = () => wish(() => typeKey(KEYSET.indexOf(`word${i + 1}`))); return b; }));
}
const say = (t) => { if (!("speechSynthesis" in window) || !t) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "en"; speechSynthesis.speak(u); };
async function typeKey(want) {
  const r = await look(want, undefined, board); if (!r) return; let { pick } = r;
  if (KEYSET[pick].length > 1 && r.p[pick] < 0.8) pick = LETTERS.map((c) => KEYSET.indexOf(c)).reduce((b, k) => (r.p[k] > r.p[b] ? k : b));       // keys that act need to be surer than letters
  const got = KEYSET[pick], ok = pick === want, label = (k) => (NAMES[k] ?? [k.toUpperCase()])[0], before = message(), keep = () => past.push({ fixed: now.fixed, marks: [...now.marks], raw: [...now.raw] });
  board.pick(pick, ok); r.on.stamp(label(got), ok);
  let note = ok ? `Read ${label(got)}, ${pct(r.p[pick])} sure.` : `Read ${label(got)}, but it was ${label(KEYSET[want])}.`;
  if (got.length === 1) { keep(); now.marks.push(Object.fromEntries(LETTERS.map((c) => [c, r.p[KEYSET.indexOf(c)]]))); now.raw.push({ c: got, ok }); }
  else if (got.startsWith("word")) { const w = finish(part(before))[+got[4] - 1]; if (w) { keep(); const p = part(before); now = { fixed: `${before.slice(0, before.length - p.length)}${w} `, marks: [], raw: [...now.raw, { c: `${w} `, ok }] }; } else note = "There was no suggested word to pick."; }
  else if (got === "delete") { if (past.length) now = past.pop(); }
  else if (got === "clear word") { const goal = before.trimEnd().replace(/\S+$/, "").trimEnd(); while (past.length && message().trimEnd().length > goal.length) now = past.pop(); }
  else say(nice(before));
  if (!ok && got.length === 1 && KEYSET[want].length === 1 && message() !== before + got) note += " Word help is repairing it.";
  status(note); paintType(); await r.wait();
}
const LINES = ["open my mail please", "please call my sister tonight", "i would like some water"]; let nextLine = 0;
$("auto").onclick = () => {
  if (auto) return halt(), status("Stopped.");
  halt(); wipe(); auto = "type"; labels(); quick(); const text = LINES[nextLine++ % LINES.length]; for (const c of text) wish(() => typeKey(KEYSET.indexOf(c)));
  wish(async () => { auto = false; labels(); const wrong = now.raw.filter((x) => !x.ok).length, same = message() === text; board.clear(); status(`Meant: "${nice(text)}". The signals misread ${wrong} of ${text.length} keys${wrong ? (same ? ", and word help repaired them all." : ", and word help did not repair them all.") : "."}`); });
};
function quick() { set.pace = 4; document.querySelector("[name=pace][value='4']").checked = true; }
function wipe() { now = { fixed: "", marks: [], raw: [] }; past = []; used.fill(0); strip.clear(); paintType(); }
$("wipe").onclick = () => { halt(); wipe(); status(READY.type); };
addEventListener("keydown", (e) => {
  if (tab !== "type" || e.metaKey || e.ctrlKey || e.altKey || e.repeat || /^(SELECT|INPUT)$/.test(e.target.tagName)) return;
  const k = e.key === "Backspace" ? "delete" : e.key.toLowerCase(), i = KEYSET.indexOf(k); if (i < 0 || (k === " " && e.target.tagName === "BUTTON") || (k.length > 1 && k !== "delete")) return;
  e.preventDefault(); wish(() => typeKey(i));
});

// ---------- using a computer ----------
let pc = start();
function paintPc() {
  const v = view(pc), box = $("screen"), h = document.createElement("h2"); h.textContent = v.title; const parts = [h];
  if (v.text) { const p = document.createElement("p"); p.textContent = v.text; parts.push(p); }
  if (v.items.length) { const u = document.createElement("ul"); v.items.forEach(([a, b], i) => { const l = document.createElement("li"), s = document.createElement("small"); l.append(a); s.textContent = b; l.append(s); if (i === pc.on) { l.className = "on"; l.setAttribute("aria-current", "true"); } u.append(l); }); parts.push(u); }
  if (v.foot) { const p = document.createElement("p"); p.textContent = v.foot; parts.push(p); } box.replaceChildren(...parts);
}
const EIGHT = COMMANDS.map((_, i) => i);
async function command(want) {
  const r = await look(want, EIGHT, eight); if (!r) return; const got = COMMANDS[r.pick], ok = r.pick === want;
  if (r.sure < 0.7) { r.on.stamp("?", true); status(`Not sure enough to act: ${got}, ${pct(r.sure)}. Look again.`); eight.clear(); await r.wait(); return; }
  eight.pick(r.pick, ok); r.on.stamp(got, ok); pc = step(pc, got); if (got === "Read aloud") { const v = view(pc); say([v.title, v.text, v.items[pc.on]?.[0]].filter(Boolean).join(". ")); }
  paintPc(); status(ok ? `Read ${got}, ${pct(r.sure)} sure.` : `Read ${got}, but it was ${COMMANDS[want]}.`); await r.wait();
}
$("autoMove").onclick = () => {
  if (auto) return halt(), status("Stopped.");
  halt(); auto = "move"; labels(); quick(); if (pc.at === "sent") { pc = start(); paintPc(); } let left = 30; const mine = turn;
  const on = async () => { const c = route(pc); if (mine !== turn) return; if (!c || !left--) { auto = false; labels(); eight.clear(); status(c ? "Stopped after 30 looks." : `Done: the reply is sent, in ${30 - left} looks.`); return; } await command(COMMANDS.indexOf(c)); if (mine === turn) line.push(on); };
  wish(on);
};
$("again").onclick = () => { halt(); used.fill(0); strip.clear(); pc = start(); paintPc(); status(READY.move); };

// ---------- guessing the picture ----------
let pics, wall = [], seenNow = 0;
const photos = new URLSearchParams(location.search).has("photos"); if (!photos) document.body.classList.add("names");       // the study's photos are for academic use only, so names are shown unless you add your own copy
const spot = (e, i) => { if (!photos) { e.textContent = pics.names[i]; return; } e.style.backgroundImage = "url(private/photos.jpg)"; e.style.backgroundPosition = `${((i % 20) / 19) * 100}% ${(Math.floor(i / 20) / 9) * 100}%`; };
async function loadPics() {
  if (pics) return pics; const [info, m, s] = await Promise.all([file("pictures.json").then((r) => r.json()), file("pictures_model.bin").then((r) => r.arrayBuffer()), file("pictures_signals.bin").then((r) => r.arrayBuffer())]);
  pics = { ...info, model: new Float32Array(m), sig: new Int16Array(s), counts: Object.keys(info.viewings).map(Number) };
  wall = info.names.map((n, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "photo"; b.setAttribute("aria-label", n); b.title = n; spot(b, i); b.onclick = () => guess(i); return b; }); $("wall").replaceChildren(...wall);
  $("views").replaceChildren(...pics.counts.map((c, k) => { const b = document.createElement("button"); b.type = "button"; b.textContent = c === 1 ? "Seen once" : `${c} times`; b.onclick = () => { turn++; showGuess(seenNow, k, true); }; return b; })); return pics;
}
/** The guess: signals times one table. Nothing here knows which picture was shown. */
function readPicture(i, k) { const n = 17 * pics.samples, at = (k * 200 + i) * n, x = pics.sig.subarray(at, at + n), scale = pics.viewings[pics.counts[k]].scale, out = Float64Array.from(pics.bias); for (let j = 0; j < n; j++) { const v = x[j] * scale, row = j * 200; for (let p = 0; p < 200; p++) out[p] += v * pics.model[row + p]; } return { out, x }; }
async function showGuess(i, k, last) {
  const mine = turn, { out, x } = readPicture(i, k), order = [...out.keys()].sort((a, b) => out[b] - out[a]), place = order.indexOf(i) + 1, lo = out[order[199]], hi = out[order[0]], fact = pics.viewings[pics.counts[k]];
  seenNow = i; wall.forEach((b, j) => { const fit = ((out[j] - lo) / (hi - lo)) ** 5; if (photos) b.style.opacity = (0.1 + 0.9 * fit).toFixed(2); else { b.style.background = `color-mix(in srgb, var(--ink) ${Math.round(fit * 100)}%, var(--paper))`; b.style.color = fit > 0.6 ? "#fff" : "var(--ink)"; } b.classList.toggle("on", j === i); }); spot($("seen"), i); spot($("top"), order[0]);
  const cap = (e, a, n) => { const b = document.createElement("b"); b.textContent = a; e.replaceChildren(b, n); }; cap($("seenName"), "What they saw", photos ? pics.names[i] : ""); cap($("topName"), place === 1 ? "Best guess: right" : "Best guess: wrong", photos ? pics.names[order[0]] : "");
  $("five").replaceChildren(...order.slice(0, 5).map((j) => { const l = document.createElement("li"); l.className = j === i ? "photo hit" : "photo"; l.setAttribute("role", "img"); l.setAttribute("aria-label", pics.names[j] + (j === i ? ", the right one" : "")); spot(l, j); return l; }));
  [...$("views").children].forEach((b, j) => b.setAttribute("aria-pressed", j === k)); const c = pics.counts[k]; status(`After ${c === 1 ? "one viewing" : `${c} viewings`}: the right picture is number ${place} of 200.`); if (last) $("status").textContent += ` On average it is first ${pct(fact.right)} of the time.`;
  const t0 = performance.now(); let m = calm.matches ? 1 : 0; for (;;) { strip.still(x, 17, pics.samples, m); if (m >= 1) break; await frame(); if (mine !== turn) return; m = Math.min(1, (performance.now() - t0) / 450); }
}
async function guess(i) { halt(); const mine = turn; for (let k = 0; k < 4; k++) { await showGuess(i, k, k === 3); if (mine !== turn) return; if (k < 3) await new Promise((r) => setTimeout(r, 1000)); if (mine !== turn) return; } }
let shuffled = []; $("pick").onclick = () => { if (!pics) return; if (!shuffled.length) shuffled = [...Array(200).keys()].map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]); guess(shuffled.pop()); };

// ---------- the page ----------
const READY = { type: "Press any key. A real brain recording will answer.", move: "Press a command. A real brain recording will answer.", picture: "Choose a picture. The AI will guess it from the signals." };
async function show(name) {
  halt(); tab = name; for (const t of ["type", "move", "picture"]) $(`stage-${t}`).hidden = t !== name; document.querySelectorAll("nav a").forEach((a) => (a.hash === `#${name}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"))); $("set").hidden = name === "picture"; options();
  if (name !== "picture") strip.live(); status(READY[name]);
  if (name === "picture") { try { await loadPics(); if (tab === "picture") guess(0); } catch { status("The picture data did not load. Reload the page to try again."); } }
}
function options() { if (!results) return; const eightNow = tab === "move"; $("who").replaceChildren(...Object.keys(PEOPLE).map((w) => { const r = results.people[w]; return new Option(`Person ${w}, ${PEOPLE[w]}: ${pct((eightNow ? r.act[set.secs].ok : r.right[set.secs]))} right`, w, false, +w === set.who); })); }
async function person(w) { if (!people.has(w)) people.set(w, file(`typist${w}.bin`).then((r) => r.arrayBuffer()).then((b) => new Int16Array(b)).catch((e) => { people.delete(w); throw e; })); return people.get(w); }
$("who").onchange = async (e) => { halt(); const w = +e.target.value; status("Loading this person's recordings…"); try { const s = await person(w); if (+$("who").value !== w) return; signals = s; set.who = w; used.fill(0); status(READY[tab]); } catch { options(); status("Those recordings did not load. Try again."); } };
document.querySelectorAll("[name=secs]").forEach((r) => (r.onchange = () => { halt(); set.secs = +r.value; options(); status(READY[tab]); })); document.querySelectorAll("[name=pace]").forEach((r) => (r.onchange = () => (set.pace = +r.value)));
const go = () => { const h = location.hash.slice(1); if (["type", "move", "picture"].includes(h)) { show(h); scrollTo(0, 0); } }; addEventListener("hashchange", go);

$("text").dataset.empty = "Look at a letter"; paintType(); paintPc(); labels();
try {
  [filters, results, signals] = await Promise.all([file("filters.json").then((r) => r.json()), file("results.json").then((r) => r.json()), person(15)]);
  $("table").replaceChildren(...[1, 2, 3].map((s) => { const r = results.sums[s], tr = document.createElement("tr"), th = document.createElement("th"); th.scope = "row"; th.textContent = s === 1 ? "1 second" : `${s} seconds`; tr.append(th, ...[pct(r.keys), pct(r.ok)].map((v) => { const d = document.createElement("td"); d.textContent = v; return d; })); return tr; }));
  const t = results.sums[2]; $("wordfact").textContent = `Commands only act when the AI is at least 70% sure. At 2 seconds it did the wrong thing ${pct(t.bad)} of the time and asked for another look ${pct(t.ask)} of the time. Word help raised right letters from ${pct(t.raw)} to ${pct(t.help)} at 2 seconds, on 12 everyday sentences written for this test, for the four people it was not set up on. Unusual words would do worse.`;
  $("picfact").textContent = "Pictures: after 80 viewings the AI puts the right one first 30% of the time, and in its top five 64% of the time. After one viewing, about 5%. A blind guess is right 0.5% of the time.";
  strip.begin(recording(signals, 0, 5), 2, filters[0]).upTo(1); const h = location.hash.slice(1); await show(["type", "move", "picture"].includes(h) ? h : "type"); document.body.dataset.ready = "1";
} catch { status("The recordings did not load. Reload the page to try again."); }
