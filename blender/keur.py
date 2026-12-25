"""Keurt de modellen in blender/uit: gaten, omgeklapte vlakken en binnenstebuiten. Gebruik: python blender/keur.py [naam …]"""
import sys, glob, os, numpy as np
U = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uit')
for f in [f'{U}/{n}.bin' for n in sys.argv[1:]] or sorted(glob.glob(U + '/*.bin')):
    r = open(f, 'rb').read(); n, m, fl = np.frombuffer(r, np.uint32, 3); s = np.frombuffer(r, np.float32, 1, 12)[0]; P = np.frombuffer(r, np.int16, n * 3, 16).reshape(-1, 3) / 32767 * s; I = np.frombuffer(r, np.uint16, m, 16 + int(n) * 10).reshape(-1, 3).astype(int); N = np.frombuffer(r, np.int8, n * 3, 16 + int(n) * 10 + int(m) * 2).reshape(-1, 3) / 127
    k = np.unique(np.round(P / s * 32767).astype(int), axis=0, return_inverse=True)[1].reshape(-1); T = k[I]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); q = k.max() + 1; d, c = np.unique(E[:, 0] * q + E[:, 1], return_counts=True); om = np.isin(d, (d % q) * q + d // q)
    g = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); a = np.linalg.norm(g, axis=1) / 2; h = (g * N[I].mean(1)).sum(1) < 0; vol = np.einsum('ij,ij->', P[I[:, 0]], np.cross(P[I[:, 1]], P[I[:, 2]])) / 6
    print(f'{os.path.basename(f)[:-4]:14} {m // 3:6} vlakken  open randen {(~om).mean():6.2%}  dubbele {(c > 1).mean():6.2%}  tegen de normaal in {a[h].sum() / a.sum():6.2%} van het oppervlak  inhoud {vol:.2f}')
