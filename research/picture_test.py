"""Which of 200 never-seen pictures was one person looking at? Every choice is made on held-out training pictures, then tested once."""
import json
import numpy as np
from safe import npy, pt

D = "data/pictures/"; PASS = 0.30
def feats(name):
    x = pt(D + name); x = x if isinstance(x, np.ndarray) else x["img_features"]; x = x.reshape(len(x), -1).astype(np.float32); return x / np.linalg.norm(x, axis=1, keepdims=True)
def brain(name):
    d = npy(D + name); return d["preprocessed_eeg_data"], np.array(d["times"]), list(d["ch_names"])
def whiten(x, keep):
    """Make the noise equal across sensors, using differences between repeats only."""
    a = (x - x.mean(1, keepdims=True)).transpose(0, 1, 3, 2).reshape(-1, x.shape[2])[::7]; c = np.cov(a.T); c = 0.95 * c + 0.05 * np.trace(c) / len(c) * np.eye(len(c))
    v, u = np.linalg.eigh(c); return (u / np.sqrt(v)) @ u.T
def ridge(x, y, a):
    k = x.T @ x; k[np.diag_indices_from(k)] += a * np.trace(k) / len(k); return np.linalg.solve(k, x.T @ y)
def rank(sim): return (sim > sim[np.arange(len(sim)), np.arange(len(sim))][:, None]).sum(1)
def norm(x): x = x - x.mean(1, keepdims=True); return x / np.linalg.norm(x, axis=1, keepdims=True)

if __name__ == "__main__":
    F, Ft = feats("ViT-H-14_features_train.pt"), feats("ViT-H-14_features_test.pt"); raw, times, _ = brain("things-eeg2_sub-01_preprocessed_eeg_training.npy"); print(F.shape, Ft.shape, raw.shape)
    W = whiten(raw, None); use = (times >= 0) & (times < 0.8); X = np.einsum("ncs,cd->nds", raw.mean(1), W)[..., use].reshape(len(raw), -1).astype(np.float32); del raw
    mx, sx, mf = X.mean(0), X.std(0), F.mean(0); X = (X - mx) / sx; F = F - mf
    concept = np.arange(len(X)) // 10; rng = np.random.default_rng(1); held = rng.choice(concept.max() + 1, 200, replace=False); val = np.flatnonzero(np.isin(concept, held) & (np.arange(len(X)) % 10 == 0)); fit = ~np.isin(concept, held)
    best = (-1,)
    for way in ("brain to picture", "picture to brain", "both"):
        for a in (0.1, 1, 10, 100):
            p = norm(X[val] @ ridge(X[fit], F[fit], a)) @ norm(F[val]).T if way != "picture to brain" else 0; q = norm(X[val]) @ norm(F[val] @ ridge(F[fit], X[fit], a)).T if way != "brain to picture" else 0
            z = lambda m: (m - m.mean()) / m.std() if not np.isscalar(m) else 0
            s = float((rank(z(p) + z(q)) < 5).mean()); print(f"  practice: {way}, {a}: top five {s:.1%}")
            if s > best[0]: best = (s, way, a)
    _, way, a = best; print("chosen on practice pictures:", way, a)
    T, _, _ = brain("things-eeg2_sub-01_preprocessed_eeg_test.npy"); T = np.einsum("nrcs,cd->nrds", T, W)[..., use].reshape(200, 80, -1); B, C = ridge(X, F, a), ridge(F, X, a); ft = Ft - mf; res = {}
    def sims(t):
        t = (t - mx) / sx; z = lambda m: (m - m.mean()) / m.std(); p = norm(t @ B) @ norm(ft).T; q = norm(t) @ norm(ft @ C).T
        return z(p) + z(q) if way == "both" else p if way == "brain to picture" else q
    for n in (1, 5, 10, 20, 40, 80):
        r = np.concatenate([rank(sims(T[:, rng.permutation(80)[:n]].mean(1))) for _ in range(1 if n == 80 else 10)]); res[n] = [float((r == 0).mean()), float((r < 5).mean())]; print(f"{n:>2} viewings: right {res[n][0]:.1%}, in the top five {res[n][1]:.1%}")
    s = sims(T.mean(1)); np.save("data/pictures/similarity.npy", s); luck = np.mean([(rank(s[rng.permutation(200)]) == 0).mean() for _ in range(300)]); print(f"luck {luck:.2%}; pass mark {PASS:.0%}:", "PASSED" if res[80][0] > PASS else "NOT PASSED")
    json.dump({"viewings": res, "luck": float(luck), "chosen": [way, a]}, open("results/pictures_first_try.json", "w"), indent=1)
