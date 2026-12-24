"""Second attempt, made after the first scored 21%. All choices use practice pictures (10 sets of 200); the real test is run once at the end."""
import json
import numpy as np
from picture_test import D, brain, feats, norm, rank, ridge, whiten

F, Ft = feats("ViT-H-14_features_train.pt"), feats("ViT-H-14_features_test.pt"); raw, times, _ = brain("things-eeg2_sub-01_preprocessed_eeg_training.npy")
W = whiten(raw, None); use = (times >= 0) & (times < 0.8); X = np.einsum("ncs,cd->nds", raw.mean(1), W)[..., use].reshape(len(raw), -1).astype(np.float32); del raw
mx, sx, mf = X.mean(0), X.std(0), F.mean(0); X = (X - mx) / sx; F = F - mf; ft = Ft - mf
place = np.arange(len(X)); concept = place // 10; held = np.random.default_rng(1).choice(1654, 200, replace=False); out = np.isin(concept, held); fit = ~out; sets = [np.flatnonzero(out & (place % 10 == k)) for k in range(10)]
cs = lambda s, k=10: 2 * s - np.sort(s, 1)[:, -k:].mean(1, keepdims=True) - np.sort(s, 0)[-k:].mean(0, keepdims=True)       # don't let a few pictures win every time
def score(sim): r = np.concatenate([rank(sim(v)) for v in sets]); return float((r == 0).mean()), float((r < 5).mean())

def contrast(x, f, start, steps, lr, heat, size=1024, seed=0):
    """Pull each brain signal towards its own picture and away from the others (straight-line model, Adam)."""
    B = start.copy(); m = v = 0; r = np.random.default_rng(seed); g = f / np.linalg.norm(f, axis=1, keepdims=True); mean = np.zeros_like(B); n = 0
    for t in range(1, steps + 1):
        i = r.choice(len(x), size, replace=False); p = x[i] @ B; l = np.linalg.norm(p, axis=1, keepdims=True); u = p / l; s = u @ g[i].T * heat
        a = np.exp(s - s.max(1, keepdims=True)); a /= a.sum(1, keepdims=True); b = np.exp(s - s.max(0)); b /= b.sum(0); e = (a + b) / 2 - np.eye(size, dtype=np.float32)
        d = heat * (e @ g[i]) / size; d = (d - u * (u * d).sum(1, keepdims=True)) / l; G = x[i].T @ d + 1e-4 * B
        m = 0.9 * m + 0.1 * G; v = 0.999 * v + 0.001 * G * G; B = B - lr * (m / (1 - 0.9 ** t)) / (np.sqrt(v / (1 - 0.999 ** t)) + 1e-8)
        if t > steps // 2: mean += B; n += 1
    return (mean / n).astype(np.float32)

best = (-1,)
def tryit(name, B, power, remember):
    global best
    for hub in (False, True):
        f = lambda v: (cs if hub else (lambda s: s))(norm(X[v] @ B) @ norm(F[v] @ P[power]).T); a, b = score(f); print(f"  practice: {name}, even-out {hub}: right {a:.1%}, top five {b:.1%}", flush=True)
        if a + b > best[0]: best = (a + b, name, power, hub, remember)
val, vec = np.linalg.eigh(np.cov(F[fit].T)); val = np.maximum(val, val.max() * 1e-4); P = {p: ((vec * val ** (-p / 2)) @ vec.T).astype(np.float32) for p in (0, 0.5, 1)}
for power in (0, 0.5, 1):
    for a in (0.01, 0.03, 0.1, 0.3): tryit(f"straight line {a}, spread {power}", ridge(X[fit], F[fit] @ P[power], a), power, ("ridge", a))
for power in (0, 0.5):
    for heat, lr in ((15, 1e-4), (15, 3e-4), (30, 1e-4)):
        f = (F[fit] @ P[power]).astype(np.float32); b0 = ridge(X[fit], f, 0.3).astype(np.float32); b0 /= np.linalg.norm(X[fit][:500] @ b0, axis=1).mean(); tryit(f"pull together {heat} {lr}, spread {power}", contrast(X[fit], f, b0, 250, lr, heat), power, ("pull", heat, lr))
_, name, power, hub, how = best; print("chosen on practice pictures:", name, "even-out", hub)
f = (F @ P[power]).astype(np.float32)
if how[0] == "ridge": B = ridge(X, f, how[1])
else: b0 = ridge(X, f, 0.3).astype(np.float32); b0 /= np.linalg.norm(X[:500] @ b0, axis=1).mean(); B = contrast(X, f, b0, 250, how[2], how[1])
T = brain("things-eeg2_sub-01_preprocessed_eeg_test.npy")[0]; T = np.einsum("nrcs,cd->nrds", T, W)[..., use].reshape(200, 80, -1); rng = np.random.default_rng(2); res = {}
def sims(t): s = norm(((t - mx) / sx).astype(np.float32) @ B) @ norm(ft @ P[power]).T; return cs(s) if hub else s
for n in (1, 5, 10, 20, 40, 80):
    r = np.concatenate([rank(sims(T[:, rng.permutation(80)[:n]].mean(1))) for _ in range(1 if n == 80 else 10)]); res[n] = [float((r == 0).mean()), float((r < 5).mean())]; print(f"{n:>2} viewings: right {res[n][0]:.1%}, in the top five {res[n][1]:.1%}")
s = sims(T.mean(1)); np.save(D + "similarity2.npy", s); luck = np.mean([(rank(s[rng.permutation(200)]) == 0).mean() for _ in range(300)]); print(f"luck {luck:.2%}", "PASSED" if res[80][0] > 0.3 else "NOT PASSED")
json.dump({"attempt": 2, "viewings": res, "luck": float(luck), "chosen": [name, hub]}, open("results/pictures_second_try.json", "w"), indent=1)
