"""Meshy OBJ (+texture) -> compact car JSON for Darb.
Long axis is aligned to z, the car stands on y=0, wheels are split out so they can spin."""
import numpy as np, json, base64
from PIL import Image

def _parse(path):
    V, T, F = [], [], []
    for l in open(path, encoding='utf-8', errors='ignore'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            idx = []
            for p in l.split()[1:]:
                q = p.split('/'); idx.append((int(q[0]) - 1, int(q[1]) - 1 if len(q) > 1 and q[1] else 0))
            for i in range(1, len(idx) - 1): F.append((idx[0], idx[i], idx[i + 1]))
    return np.array(V), np.array(T if T else [[0, 0]]), F

def convert(obj_path, tex_path, out_json, out_jpg, length=4.6, flip=False):
    V, T, F = _parse(obj_path)
    ext = V.max(0) - V.min(0)
    if ext[0] > ext[2]: V = V[:, [2, 1, 0]] * np.array([-1, 1, 1])          # long axis -> z
    V = V - np.array([(V[:, 0].max() + V[:, 0].min()) / 2, V[:, 1].min(), (V[:, 2].max() + V[:, 2].min()) / 2])
    S = length / (V[:, 2].max() - V[:, 2].min()); V = V * S
    P = np.stack([-V[:, 0], V[:, 1], -V[:, 2]], 1)                         # model front +z -> game front -z
    if flip: P = P * np.array([-1, 1, -1])
    W, H, L = P[:, 0].max() * 2, P[:, 1].max(), P[:, 2].max() * 2
    r = .21 * H; wy = r; wx = .8 * W / 2
    low = P[P[:, 1] < .06 * H]
    wz = []
    for sgn in (-1, 1):
        g = low[low[:, 2] * sgn > L * .15]
        wz.append(float(np.median(g[:, 2])) if len(g) else sgn * L * .3)
    wheels = [(sx * wx, wy, z) for z in wz for sx in (-1, 1)]
    groups = {i: [] for i in range(5)}
    for f in F:
        c = P[[a for a, _ in f]].mean(0); g = 0
        for i, (x, y, z) in enumerate(wheels):
            if abs(c[0]) > .55 * W / 2 and c[0] * x > 0 and (c[1] - y) ** 2 + (c[2] - z) ** 2 < (r * 1.03) ** 2: g = i + 1
        groups[g].append(f)
    def pack(faces, off):
        key = {}; pos = []; uv = []; ind = []
        for f in faces:
            for a, t in f:
                k = (a, t)
                if k not in key: key[k] = len(pos); pos.append(P[a] - off); uv.append(T[min(t, len(T) - 1)])
                ind.append(key[k])
        pos = np.array(pos, np.float32).reshape(-1, 3); uv = np.array(uv, np.float32).reshape(-1, 2)
        ind = np.array(ind, np.uint32 if len(pos) > 65535 else np.uint16)
        b = lambda a: base64.b64encode(a.tobytes()).decode()
        return {'p': b(pos), 'uv': b(uv), 'i': b(ind), 'i32': int(ind.dtype == np.uint32)}
    spin = all(len(groups[i]) > 50 for i in range(1, 5))
    if not spin:
        for i in range(1, 5): groups[0] += groups[i]; groups[i] = []
    out = {'len': round(float(L), 3), 'wr': round(float(r), 3), 'dims': [round(float(W), 3), round(float(H), 3), round(float(L), 3)], 'parts': [pack(groups[0], np.zeros(3))]}
    out['wheels'] = [dict(pack(groups[i + 1], np.array(w)), c=[round(float(x), 3) for x in w]) for i, w in enumerate(wheels)] if spin else []
    json.dump(out, open(out_json, 'w'), separators=(',', ':'))
    Image.open(tex_path).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(out_jpg, quality=86)
    return out['dims'], spin
