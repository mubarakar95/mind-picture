// Which key was someone looking at? Works from the brain signals alone.
// Every key flickers at its own speed, and the signal at the back of the head follows the one being looked at.
// Method: filter-bank canonical correlation (Chen et al. 2015). Nothing in it was trained on these people.
export const RATE = 250, SENSORS = 9, SAMPLES = 910, START = 160, KEYS = 40, ROUNDS = 6;
export const speedOf = (key) => 8 + (key % 8) + 0.2 * Math.floor(key / 8);
const WEIGHTS = [1, 2, 3, 4, 5].map((m) => m ** -1.25 + 0.25), WAVES = 10, PAD = 27;

/** One recording as numbers: 9 sensors one after the other. */
export const recording = (all, key, round) => all.subarray((round * KEYS + key) * SENSORS * SAMPLES, (round * KEYS + key + 1) * SENSORS * SAMPLES);

function sweep(x, { sos, zi }) {
  for (let s = 0; s < sos.length; s++) {
    const [b0, b1, b2, , a1, a2] = sos[s];
    let u = zi[s][0] * sweep.first, v = zi[s][1] * sweep.first;
    for (let i = 0; i < x.length; i++) { const w = x[i], y = b0 * w + u; u = b1 * w - a1 * y + v; v = b2 * w - a2 * y; x[i] = y; }
  }
}
/** Keep one band of speeds, forwards then backwards so nothing shifts in time. Uses only the samples it is given. */
export function band(x, filter) {
  const n = x.length, y = new Float64Array(n + 2 * PAD);
  for (let i = 0; i < PAD; i++) { y[i] = 2 * x[0] - x[PAD - i]; y[n + PAD + i] = 2 * x[n - 1] - x[n - 2 - i]; }
  y.set(x, PAD);
  for (let turn = 0; turn < 2; turn++) { sweep.first = y[0]; sweep(y, filter); y.reverse(); }
  return y.subarray(PAD, PAD + n);
}

function flatten(rows, n) {           // make the rows independent and equally long (Gram-Schmidt, twice for accuracy)
  for (const r of rows) { let m = 0; for (let i = 0; i < n; i++) m += r[i]; m /= n; for (let i = 0; i < n; i++) r[i] -= m; }
  rows.forEach((r, k) => {
    for (let again = 0; again < 2; again++) for (let j = 0; j < k; j++) { const q = rows[j]; let d = 0; for (let i = 0; i < n; i++) d += q[i] * r[i]; for (let i = 0; i < n; i++) r[i] -= d * q[i]; }
    let l = 0; for (let i = 0; i < n; i++) l += r[i] * r[i]; l = Math.sqrt(l) || 1; for (let i = 0; i < n; i++) r[i] /= l;
  });
  return rows;
}
const waves = new Map();
function wavesFor(key, n) {
  const id = key * 10000 + n; if (waves.has(id)) return waves.get(id);
  const rows = []; for (let h = 1; h <= 5; h++) for (const f of [Math.sin, Math.cos]) rows.push(Float64Array.from({ length: n }, (_, i) => f(2 * Math.PI * h * speedOf(key) * i / RATE)));
  waves.set(id, flatten(rows, n)); return rows;
}
function match(x, q, n) {             // the largest agreement between the signals and one key's waves, squared
  const c = new Float64Array(SENSORS * WAVES), g = new Float64Array(SENSORS * SENSORS);
  for (let a = 0; a < SENSORS; a++) for (let b = 0; b < WAVES; b++) { const p = x[a], w = q[b]; let s = 0; for (let i = 0; i < n; i++) s += p[i] * w[i]; c[a * WAVES + b] = s; }
  for (let a = 0; a < SENSORS; a++) for (let b = 0; b <= a; b++) { let s = 0; for (let k = 0; k < WAVES; k++) s += c[a * WAVES + k] * c[b * WAVES + k]; g[a * SENSORS + b] = g[b * SENSORS + a] = s; }
  let v = new Float64Array(SENSORS).fill(1).map((_, i) => 1 + i * 0.01), top = 0;
  for (let t = 0; t < 60; t++) { const u = new Float64Array(SENSORS); let l = 0; for (let a = 0; a < SENSORS; a++) { let s = 0; for (let b = 0; b < SENSORS; b++) s += g[a * SENSORS + b] * v[b]; u[a] = s; l += s * s; } l = Math.sqrt(l); if (!l) return 0; for (let a = 0; a < SENSORS; a++) v[a] = u[a] / l; if (Math.abs(l - top) < 1e-9 * l) return l; top = l; }
  return top;
}
/** How well each key fits after `seconds` of looking. Only signal up to that moment is used. */
export function scores(rec, seconds, filters, keys) {
  const n = Math.round(seconds * RATE), out = new Float64Array(KEYS).fill(-Infinity), list = keys ?? Array.from({ length: KEYS }, (_, k) => k);
  for (const k of list) out[k] = 0;
  filters.forEach((filter, m) => {
    const x = []; for (let c = 0; c < SENSORS; c++) x.push(band(rec.subarray(c * SAMPLES, c * SAMPLES + START + n), filter).slice(START, START + n));
    flatten(x, n); for (const k of list) out[k] += WEIGHTS[m] * match(x, wavesFor(k, n), n);
  });
  return out;
}
/** Scores into chances. SURE was set on person 1 only. */
export const SURE = { 1: 13.5, 2: 20, 3: 19 };
export function chances(s, sure) { const top = Math.max(...s), e = Array.from(s, (v) => Math.exp(sure * (v - top))), t = e.reduce((a, b) => a + b); return e.map((v) => v / t); }
export const best = (s) => s.reduce((b, v, i) => (v > s[b] ? i : b), 0);
