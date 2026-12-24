"""Is the picture score real? Same chosen settings as the second attempt."""
import json, re, sys
import numpy as np
from picture_test import brain, feats, norm, rank, ridge, whiten
src = open("research/picture_second.py").read(); exec(src[src.index("cs = lambda"):src.index("def score")]); exec(src[src.index("def contrast"):src.index("best = (-1,)")])
F, Ft = feats("ViT-H-14_features_train.pt"), feats("ViT-H-14_features_test.pt"); raw, times, _ = brain("things-eeg2_sub-01_preprocessed_eeg_training.npy"); T = brain("things-eeg2_sub-01_preprocessed_eeg_test.npy")[0].mean(1)
W = whiten(raw, None); mf = F.mean(0); F = F - mf; ft = Ft - mf; raw = raw.mean(1); luck = np.random.default_rng(3); res = {}
def run(name, use, mix=False):
    X = np.einsum("ncs,cd->nds", raw, W)[..., use].reshape(len(raw), -1).astype(np.float32); mx, sx = X.mean(0), X.std(0); X = (X - mx) / sx; f = F[luck.permutation(len(F))] if mix else F
    b0 = ridge(X, f, 0.3).astype(np.float32); b0 /= np.linalg.norm(X[:500] @ b0, axis=1).mean(); B = contrast(X, f, b0, 250, 3e-4, 15)
    t = (np.einsum("ncs,cd->nds", T, W)[..., use].reshape(200, -1) - mx) / sx; s = norm(t.astype(np.float32) @ B) @ norm(ft).T
    for how, q in (("one at a time", s), ("all together", cs(s))): r = rank(q); res[f"{name}, {how}"] = [float((r == 0).mean()), float((r < 5).mean())]; print(f"{name}, {how}: right {(r == 0).mean():.1%}, top five {(r < 5).mean():.1%}", flush=True)
    if name == "normal": np.save("data/pictures/live.npy", s)
run("normal", (times >= 0) & (times < 0.8)); run("before the picture appears", times < 0); run("trained on mixed-up pictures", (times >= 0) & (times < 0.8), True)
json.dump(res, open("results/pictures_controls.json", "w"), indent=1)
