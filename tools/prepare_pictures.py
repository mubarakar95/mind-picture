"""Turn the picture model into one table the browser can use, and pack the test signals at 1, 5, 20 and 80 viewings."""
import json, sys
import numpy as np
sys.path.insert(0, "research"); from picture_test import brain, feats, norm, rank, ridge, whiten
from safe import npy
src = open("research/picture_second.py").read(); exec(src[src.index("def contrast"):src.index("best = (-1,)")])
F, Ft = feats("ViT-H-14_features_train.pt"), feats("ViT-H-14_features_test.pt"); raw, times, names = brain("things-eeg2_sub-01_preprocessed_eeg_training.npy")
W = whiten(raw, None); mf = F.mean(0); F -= mf; ft = norm(Ft - mf); use = (times >= 0) & (times < 0.8); X = np.einsum("ncs,cd->nds", raw.mean(1), W)[..., use].reshape(len(raw), -1).astype(np.float32); del raw
mx, sx = X.mean(0), X.std(0); X = (X - mx) / sx; b0 = ridge(X, F, 0.3).astype(np.float32); b0 /= np.linalg.norm(X[:500] @ b0, axis=1).mean(); B = contrast(X, F, b0, 250, 3e-4, 15)
G = (B @ ft.T) / sx[:, None]; bias = -mx @ G; T = brain("things-eeg2_sub-01_preprocessed_eeg_test.npy")[0][..., use]
M = np.einsum("cd,dsj->csj", W, G.reshape(17, int(use.sum()), 200)); M.reshape(-1, 200).astype("<f4").tofile("app/data/pictures_model.bin")
rng, top = np.random.default_rng(5), np.abs(T.mean(1)).max(); acc, order = {}, rng.permutation(80); packs = []
def score(t): return t.reshape(200, -1) @ M.reshape(-1, 200) + bias
for n in (1, 5, 20, 80):
    r = np.concatenate([rank(score(T[:, rng.permutation(80)[:n]].mean(1))) for _ in range(1 if n == 80 else 10)]); t = T[:, order[:n]].mean(1); k = np.abs(t).max() / 32000; packs.append(np.round(t / k).astype("<i2")); shown = rank(score(packs[-1] * k))
    acc[n] = {"right": float((r == 0).mean()), "five": float((r < 5).mean()), "scale": float(k), "shown_right": float((shown == 0).mean())}; print(n, acc[n])
np.stack(packs).tofile("app/data/pictures_signals.bin"); meta = npy("data/pictures/image_metadata.npy")
json.dump({"names": [c.split("_", 1)[1].rstrip("0123456789").replace("_", " ") for c in meta["test_img_concepts"]], "bias": bias.tolist(), "viewings": acc, "samples": int(use.sum()), "sensors": names}, open("app/data/pictures.json", "w")); print(int(use.sum()))
