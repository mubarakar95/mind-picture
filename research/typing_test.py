"""Which of 40 flickering keys was someone looking at? No training on anyone.
Method: filter-bank canonical correlation (Chen et al. 2015), with its published settings, nothing tuned here."""
import json, sys, time
import numpy as np
from scipy.io import loadmat
from scipy.signal import cheby1, sosfiltfilt

RATE, START = 250, int((0.5 + 0.14) * 250)                      # half a second of rest, then the eye's delay
BACK = np.array([48, 54, 55, 56, 57, 58, 61, 62, 63]) - 1        # the nine sensors at the back of the head
FREQS = np.array([8 + i % 8 + 0.2 * (i // 8) for i in range(40)])
WEIGHTS = np.array([m ** -1.25 + 0.25 for m in range(1, 6)])
BANDS = [cheby1(4, 0.5, [8 * m - 1, 90], "bandpass", fs=RATE, output="sos") for m in range(1, 6)]

def scores(trials, seconds):
    """trials: (n, sensors, time), returns (n, 40)"""
    n = int(seconds * RATE); t = np.arange(n) / RATE
    refs = np.stack([np.linalg.qr(np.stack([f(2 * np.pi * h * hz * t) for h in range(1, 6) for f in (np.sin, np.cos)], 1) - 0)[0] for hz in FREQS])
    total = 0
    for w, band in zip(WEIGHTS, BANDS):
        x = sosfiltfilt(band, trials, axis=-1)[..., START:START + n]; x = x - x.mean(-1, keepdims=True)
        q = np.linalg.qr(x.transpose(0, 2, 1))[0]
        total = total + w * np.linalg.svd(np.einsum("ntc,fth->nfch", q, refs, optimize=True), compute_uv=False)[..., 0] ** 2
    return total

def bits(p, n=40): return 0 if p <= 1 / n else np.log2(n) + (p * np.log2(p) if p else 0) + ((1 - p) * np.log2((1 - p) / (n - 1)) if p < 1 else 0)

if __name__ == "__main__":
    out, rng = {}, np.random.default_rng(0)
    for who in sys.argv[1:]:
        d = loadmat(f"data/typing/S{who}.mat")["data"][BACK]; assert d.shape == (9, 1500, 40, 6), d.shape
        trials = d.transpose(3, 2, 0, 1).reshape(240, 9, 1500).astype(float); truth = np.tile(np.arange(40), 6); row = {}
        for s in (1, 2, 3, 4, 5):
            g = scores(trials, s).argmax(1); row[s] = float((g == truth).mean())
            if s == 3: np.savez(f"data/typing/guess{who}.npz", guess=g); shuffled = float(np.mean([(g == rng.permutation(truth)).mean() for _ in range(200)]))
        out[who] = {"right": row, "wrong keys (luck)": shuffled}; print(who, {k: f"{v:.0%}" for k, v in row.items()}, "luck", f"{shuffled:.1%}", flush=True)
    m = {s: np.mean([o["right"][s] for o in out.values()]) for s in (1, 2, 3, 4, 5)}
    for s, p in m.items(): print(f"{s} s of looking: {p:.1%} right, {60 / (s + 0.5):.0f} keys a minute, {bits(p) * 60 / (s + 0.5):.0f} bits a minute")
    json.dump(out, open("results/typing_reference.json", "w"), indent=1)
