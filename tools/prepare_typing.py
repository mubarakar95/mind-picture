"""Pack the typing recordings for the browser: 240 recordings a person (6 rounds of 40 keys), 9 sensors, 3.64 s, 250 a second."""
import json, os, sys
import numpy as np
from scipy.io import loadmat
from scipy.signal import sosfilt_zi
sys.path.insert(0, "research"); from typing_test import BACK, BANDS
KEEP = 910
for who in sys.argv[1:]:
    d = loadmat(f"data/typing/S{who}.mat")["data"][BACK].transpose(3, 2, 0, 1).reshape(240, 9, 1500)[..., :KEEP].astype(float)
    d -= d.mean(-1, keepdims=True); np.round(d / np.abs(d).max(-1, keepdims=True) * 32000).astype("<i2").tofile(f"app/data/typist{who}.bin")
    print(who, os.path.getsize(f"app/data/typist{who}.bin"))
json.dump([{"sos": b.tolist(), "zi": sosfilt_zi(b).tolist()} for b in BANDS], open("app/data/filters.json", "w"))
