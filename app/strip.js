// The strip of recording paper across the page.
import { band, RATE, SAMPLES, SENSORS } from "./decoder.js";
const FROM = 125, GAP = 34, INK = "#0d3138", RED = "#c93a1e", GRID = "#dbe8e5";
export function makeStrip(canvas) {
  const g = canvas.getContext("2d"), parts = []; let w = 0, h = 0, still = null;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); draw(); };
  function grid(shift) {
    g.clearRect(0, 0, w, h); g.strokeStyle = GRID; g.lineWidth = 1; g.beginPath();
    for (let x = -(shift % 25); x < w; x += 25) { g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, h); }
    for (let y = 14; y < h; y += 25) { g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); }
    g.stroke();
  }
  function draw() {
    if (!w) return;
    if (still) return drawStill();
    const total = parts.reduce((s, p) => s + p.shown + GAP, 0) - GAP, pen = w * 0.86, small = w < 700, px = small ? 1 : 1.7; grid(total * px);
    let at = pen - total * px; const lane = h / (SENSORS + 0.6), top = lane * 0.3;
    for (const p of parts) {
      const wide = p.shown * px;
      if (at + wide > -60) {
        g.strokeStyle = INK; g.lineWidth = 1.15; g.lineJoin = "round"; g.beginPath();
        for (let c = 0; c < SENSORS; c++) { const y0 = top + lane * (c + 0.5), t = p.traces[c]; for (let i = 0; i < p.shown; i++) { const x = at + i * px, y = y0 - Math.max(-2.2, Math.min(2.2, t[i])) * lane * 0.4; i ? g.lineTo(x, y) : g.moveTo(x, y); } }
        g.stroke();
        if (p.stamp) { const s = small ? 26 : 34, x = at + wide - s, y = h / 2 - s / 2; g.font = `750 ${p.stamp.length > 1 ? s * 0.42 : s * 0.72}px Atkinson, sans-serif`; const need = Math.max(s, g.measureText(p.stamp).width + 14); g.fillStyle = p.ok ? INK : RED; g.fillRect(x + s - need, y, need, s); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.stamp, x + s - need / 2, y + s / 2 + 1); }
      }
      at += wide + GAP * px;
    }
    if (parts.length) { g.fillStyle = RED; g.fillRect(Math.round(pen), 0, 2, h); }
  }
  function drawStill() {
    grid(0); const { from, to, mix, rows, n } = still, left = w < 700 ? 16 : 32, wide = w - left * 2; g.strokeStyle = INK; g.lineWidth = 1.1; g.lineJoin = "round"; g.beginPath();
    for (let c = 0; c < rows; c++) { const y0 = h * 0.06 + (h * 0.88 * (c + 0.5)) / rows; for (let i = 0; i < n; i++) { const v = (from ? from[c * n + i] * (1 - mix) : 0) + to[c * n + i] * (from ? mix : 1), x = left + (wide * i) / (n - 1), y = y0 - Math.max(-3, Math.min(3, v)) * h * 0.032; i ? g.lineTo(x, y) : g.moveTo(x, y); } }
    g.stroke();
  }
  new ResizeObserver(size).observe(canvas); document.fonts?.ready.then(draw);
  return {
    /** Start a new recording on the paper. */
    begin(rec, seconds, filter) {
      still = null; const n = 160 + Math.round(seconds * RATE) - FROM, traces = [];
      for (let c = 0; c < SENSORS; c++) { const y = band(rec.subarray(c * SAMPLES, (c + 1) * SAMPLES), filter).subarray(FROM, FROM + n); let s = 0; for (const v of y) s += v * v; s = Math.sqrt(s / n) || 1; traces.push(Float32Array.from(y, (v) => v / s)); }
      const p = { traces, shown: 0, stamp: "", ok: true }; parts.push(p); if (parts.length > 14) parts.shift();
      return { upTo(share) { p.shown = Math.round(n * Math.min(1, share)); draw(); }, stamp(text, ok) { p.stamp = text; p.ok = ok; draw(); }, drop() { parts.splice(parts.indexOf(p), 1); draw(); } };
    },
    /** One averaged response, morphing from the last one. */
    still(values, rows, n, mix) { const s = Math.sqrt(values.reduce((a, v) => a + v * v, 0) / values.length) || 1; if (still?.key !== values) still = { key: values, from: still?.to, to: Float32Array.from(values, (v) => v / s), rows, n, mix: 0 }; still.mix = mix; draw(); },
    live() { still = null; draw(); }, clear() { parts.length = 0; still = null; draw(); },
  };
}
