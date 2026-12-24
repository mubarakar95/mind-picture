"""Open the downloaded files without letting them run any code."""
import io, pickle, zipfile
import numpy as np

class Safe(pickle.Unpickler):
    def find_class(self, module, name):
        if (module.split(".")[0], name) in {("numpy", "_reconstruct"), ("numpy", "ndarray"), ("numpy", "dtype"), ("numpy", "scalar"), ("numpy", "_frombuffer")}:
            import numpy as _n
            if name in ("ndarray", "dtype"): return getattr(_n, name)
            import numpy._core.multiarray as ma, numpy._core.numeric as nu
            return getattr(ma, name, None) or getattr(nu, name)
        if (module, name) in {("collections", "OrderedDict"), ("_codecs", "encode")}: return getattr(__import__(module), name)
        if (module, name) == ("torch._utils", "_rebuild_tensor_v2"): return lambda store, offset, size, *_: store[offset:offset + int(np.prod(size))].reshape(size)
        if module == "torch" and name.endswith("Storage"): return name
        raise pickle.UnpicklingError(f"not allowed: {module}.{name}")

def npy(path):
    """A .npy file that holds a dictionary."""
    with open(path, "rb") as f:
        version = np.lib.format.read_magic(f); getattr(np.lib.format, f"read_array_header_{version[0]}_0")(f)
        out = Safe(f, encoding="latin1").load()
    return out.item() if isinstance(out, np.ndarray) else out

def pt(path):
    """A PyTorch file, without PyTorch."""
    z = zipfile.ZipFile(path); root = z.namelist()[0].split("/")[0]; kinds = {"FloatStorage": "<f4", "HalfStorage": "<f2", "DoubleStorage": "<f8", "LongStorage": "<i8"}
    u = Safe(io.BytesIO(z.read(f"{root}/data.pkl")))
    u.persistent_load = lambda p: np.frombuffer(z.read(f"{root}/data/{p[2]}"), kinds[p[1]])
    return u.load()
