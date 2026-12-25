"""Stap 1: het lichaam. Spiergroepen als afstandsveld, plus plooien en naden in het pak.
Zelfde assen als de game: +Z hoofd, +Y rug, +X links. Gebruik: python lichaam.py <werkmap>"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paneel import paneel
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes

H = 0.0034                                   # rooster in meters
LO, HI = np.array([0, -0.21, -1.30]), np.array([0.42, 0.21, 0.97])
N = np.ceil((HI - LO) / H).astype(int)
ax = [LO[i] + np.arange(N[i]) * H for i in range(3)]
D = np.full(N, 0.3, np.float32)
V = lambda *a: np.array(a, float)
nz = lambda v: v / np.linalg.norm(v)

def box(lo, hi, m):
    a = np.clip(np.floor((np.minimum(lo, hi) - m - LO) / H).astype(int), 0, N); b = np.clip(np.ceil((np.maximum(lo, hi) + m - LO) / H).astype(int) + 1, 0, N)
    s = tuple(slice(a[i], b[i]) for i in range(3)); return s, np.meshgrid(*[ax[i][s[i]].astype(np.float32) for i in range(3)], indexing='ij')
def join(s, d, k):
    a = D[s]; h = np.clip(0.5 + 0.5 * (d - a) / k, 0, 1); D[s] = d + (a - d) * h - k * h * (1 - h)
def ell(c, r, k=0.03, R=None):
    """Ellipsoide; R = assen als rijen."""
    c, r = V(*c), V(*r); m = r.max() if R is not None else r; s, (x, y, z) = box(c - m, c + m, 0.10); q = [x - c[0], y - c[1], z - c[2]]
    if R is not None: q = [R[i][0] * q[0] + R[i][1] * q[1] + R[i][2] * q[2] for i in range(3)]
    k0 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((q[i] / r[i] ** 2) ** 2 for i in range(3))) + 1e-6; join(s, k0 * (k0 - 1) / k1, k)
def mus(a, b, w, k=0.03, flat=1.0, side=(1, 0, 0)):
    """Spierbuik van a naar b, breedte w; flat < 1 maakt hem dunner dwars op `side`."""
    a, b = V(*a), V(*b); d = nz(b - a); u = nz(V(*side) - d * np.dot(side, d)); ell((a + b) / 2, (w, w * flat, np.linalg.norm(b - a) / 2), k, [u, np.cross(d, u), d])
def cap(a, b, r0, r1, k=0.03, sq=(1, 1)):
    a, b = V(*a), V(*b); m = max(r0, r1); s, (x, y, z) = box(np.minimum(a, b) - m, np.maximum(a, b) + m, 0.10); d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / d.dot(d), 0, 1)
    join(s, np.sqrt(((x - a[0] - d[0] * t) / sq[0]) ** 2 + ((y - a[1] - d[1] * t) / sq[1]) ** 2 + (z - a[2] - d[2] * t) ** 2) - (r0 + (r1 - r0) * t), k)

# ---- romp ----
ell((0, -0.005, 0.34), (0.158, 0.114, 0.235)); ell((0, -0.008, 0.13), (0.143, 0.101, 0.22), 0.06); ell((0, 0.002, -0.055), (0.150, 0.102, 0.125), 0.06)
ell((0.060, -0.066, 0.410), (0.092, 0.044, 0.085), 0.06)                                             # borst
ell((0.100, 0.038, 0.32), (0.066, 0.058, 0.165), 0.04)                                              # brede rugspier
ell((0.034, 0.072, 0.17), (0.040, 0.026, 0.19), 0.05)                                               # rugstrekkers
ell((0.088, 0.066, 0.44), (0.066, 0.036, 0.085), 0.035)                                             # schouderblad
cap((0.02, 0.035, 0.60), (0.15, 0.022, 0.525), 0.046, 0.044, 0.05)                                  # monnikskap
ell((0.070, 0.040, -0.120), (0.086, 0.066, 0.120), 0.06)                                           # bil
ell((0.03, -0.074, 0.13), (0.055, 0.030, 0.17), 0.05)                                              # buik
cap((0, 0.022, 0.52), (0, 0.028, 0.71), 0.073, 0.067, 0.05)                                         # nek
# ---- hoofd: het gezicht kijkt vooruit, een slag voorover ----
A = np.radians(15); HF, HU = V(0, -np.sin(A), np.cos(A)), V(0, np.cos(A), np.sin(A)); HC = V(0, 0.046, 0.765); hd = lambda x, f, u: HC + HF * f + HU * u + V(x, 0, 0); HR = [V(1, 0, 0), HF, HU]
ell(hd(0, -0.014, 0.020), (0.081, 0.102, 0.094), 0.03, HR); ell(hd(0, 0.040, -0.048), (0.058, 0.054, 0.066), 0.06, HR); ell(hd(0, 0.028, 0.010), (0.070, 0.074, 0.080), 0.04, HR); ell(hd(0, 0.060, -0.088), (0.030, 0.030, 0.026), 0.04, HR)
# ---- arm ----
SH, EL, WR = V(0.188, 0.010, 0.495), V(0.330, -0.040, 0.240), V(0.315, -0.062, -0.012)
ell((0.196, 0.008, 0.482), (0.060, 0.066, 0.082), 0.045)                                            # deltaspier
cap(SH, EL, 0.047, 0.037, 0.03); mus(SH + V(0.012, 0.022, -0.02), EL + V(-0.004, 0.018, 0.03), 0.040, 0.025); mus(SH + V(0.02, -0.026, -0.05), EL + V(-0.012, -0.018, 0.015), 0.037, 0.025)
cap(EL, WR, 0.040, 0.031, 0.03, (0.94, 1)); mus(EL + V(0.010, 0.004, 0.045), EL + (WR - EL) * 0.72 + V(0.004, 0, 0), 0.040, 0.03); mus(EL + V(-0.012, 0.004, 0.0), EL + (WR - EL) * 0.7 + V(-0.006, 0, 0), 0.034, 0.03)
# ---- hand (handschoen): palm naar het lijf, vingers ontspannen ----
PA = WR + V(-0.002, 0.0, -0.062); ell(PA, (0.021, 0.048, 0.057), 0.02); ell(PA + V(-0.008, -0.022, 0.012), (0.020, 0.025, 0.039), 0.018)
for i, (y, l, c) in enumerate([(-0.034, 1.02, 0.10), (-0.0118, 1.13, 0.16), (0.0108, 1.06, 0.24), (0.0325, 0.88, 0.34)]):
    p = PA + V(0.001, y, -0.036); a = c * 0.6
    for seg, r0, r1 in ((0.044, 0.0128, 0.0119), (0.029, 0.0119, 0.0110), (0.022, 0.0110, 0.0092)):
        q = p + V(-np.sin(a), (y - 0.0) * 0.35 * (1 if seg > 0.04 else 0.2), -np.cos(a)) * seg * l; cap(p, q, r0, r1, 0.006); p = q; a += c * 1.35
p = PA + V(-0.010, -0.030, 0.022)
for d, r0, r1 in ((V(-0.012, -0.024, -0.030), 0.0165, 0.0138), (V(-0.007, -0.012, -0.031), 0.0138, 0.0124), (V(-0.007, -0.002, -0.024), 0.0124, 0.0102)): q = p + d; cap(p, q, r0, r1, 0.008); p = q
# ---- been ----
HP, KN, AN = V(0.092, 0.0, -0.13), V(0.114, 0.0, -0.575), V(0.120, 0.004, -1.0)
cap(HP, KN, 0.080, 0.049, 0.045); mus((0.108, -0.034, -0.10), (0.114, -0.026, -0.545), 0.062, 0.035); mus((0.132, -0.016, -0.14), (0.136, -0.018, -0.53), 0.046, 0.03); mus((0.078, -0.022, -0.32), (0.088, -0.030, -0.56), 0.036, 0.025)
mus((0.088, 0.036, -0.12), (0.112, 0.030, -0.575), 0.058, 0.03); mus((0.060, 0.004, -0.10), (0.086, 0.006, -0.46), 0.050, 0.04)
ell((0.114, -0.034, -0.582), (0.036, 0.024, 0.044), 0.025)                                          # knieschijf
cap(KN, AN, 0.047, 0.031, 0.03); mus((0.096, 0.026, -0.575), (0.106, 0.020, -0.835), 0.041, 0.025); mus((0.133, 0.026, -0.585), (0.128, 0.018, -0.815), 0.039, 0.025); mus((0.122, -0.012, -0.60), (0.122, -0.010, -0.90), 0.037, 0.03)
cap((0.119, 0.026, -0.86), (0.120, 0.034, -1.02), 0.013, 0.017, 0.03)                               # achillespees
# ---- voet, gestrekt; de zool wijst naar de rug ----
ell((0.120, 0.024, -1.035), (0.033, 0.036, 0.040), 0.03); cap((0.120, -0.002, -1.03), (0.122, -0.006, -1.20), 0.038, 0.030, 0.03, (1, 0.86)); ell((0.123, 0.000, -1.205), (0.045, 0.023, 0.050), 0.025)

# ---- plooien en naden, alleen in een schil rond het oppervlak ----
rg = np.random.default_rng(5); LAT = [rg.random((48, 48, 48)).astype(np.float32) for _ in range(3)]
def noise(P, f, i=0): return map_coordinates(LAT[i], [P[:, j] * f + 7.3 * j for j in range(3)], order=1, mode='grid-wrap') * 2 - 1
# midden, straal (drie assen), looprichting van de golven, golflengte, hoogte
F = [((0.114, 0.050, -0.570), (0.07, 0.045, 0.060), (0, 0.15, 1), 0.021, 0.0042), ((0.114, -0.045, -0.640), (0.05, 0.04, 0.045), (0, 0, 1), 0.024, 0.0022),
     ((0.302, -0.072, 0.262), (0.05, 0.045, 0.050), (-0.45, 0.1, 0.9), 0.018, 0.0034), ((0.345, -0.005, 0.250), (0.05, 0.05, 0.045), (-0.3, 0, 1), 0.022, 0.0020),
     ((0.120, 0.012, -0.955), (0.06, 0.06, 0.050), (0, 0, 1), 0.017, 0.0026), ((0.318, -0.060, 0.045), (0.05, 0.05, 0.038), (0, 0, 1), 0.015, 0.0020),
     ((0.115, 0.020, 0.120), (0.07, 0.09, 0.085), (0.42, 0, 1), 0.027, 0.0034), ((0.030, 0.085, 0.070), (0.08, 0.05, 0.07), (0.15, 0, 1), 0.030, 0.0022),
     ((0.090, -0.070, -0.120), (0.07, 0.06, 0.05), (0.45, 0, -1), 0.028, 0.0030), ((0.090, 0.075, -0.232), (0.09, 0.05, 0.045), (0.25, 0, 1), 0.027, 0.0034),
     ((0.155, 0.045, 0.395), (0.055, 0.07, 0.075), (0.85, 0.2, 0.75), 0.025, 0.0036), ((0.150, -0.055, 0.430), (0.06, 0.05, 0.065), (-0.9, 0, 0.6), 0.024, 0.0032),
     ((0.040, 0.060, 0.580), (0.09, 0.06, 0.045), (0.25, 0.4, 1), 0.020, 0.0026), ((0.135, 0.0, -0.200), (0.05, 0.08, 0.06), (0.35, 0, 1), 0.030, 0.0020)]
idx = np.argwhere(np.abs(D) < 0.022); P = (LO + idx * H).astype(np.float32); h = np.zeros(len(P), np.float32); wob = noise(P, 14) * 0.6 + noise(P, 31, 1) * 0.25
for c, r, d, wl, am in F:
    q = P - np.array(c, np.float32); m = np.exp(-((q / np.array(r)) ** 2).sum(1)); d = nz(V(*d)); s = (q @ d) / wl + wob * 0.62; w = 1 - np.abs(np.sin(np.pi * s)); h += 1.45 * am * m * ((1 - w ** 2.2) - 0.55) * (0.65 + 0.5 * noise(P, 19, 2))
h += 0.0009 * noise(P, 9, 2) + 0.0005 * noise(P, 24, 1)
body = P[:, 2] < 0.60; hand = P[:, 2] < -0.02; hand &= P[:, 0] > 0.245
def line(f, w, a, mask=True): return a * np.exp(-(f / w) ** 2) * mask
x, y, z = P.T
arm_t = ((P - EL) @ nz(WR - EL)); onarm = (x > 0.235) & (z < 0.27)
leg = (z < -0.14) & (x < 0.22)
h += line(arm_t - 0.222, 0.0055, 0.0024, onarm) + line(arm_t - 0.236, 0.0030, -0.0014, onarm)          # manchet
h += line(z + 0.975, 0.0055, 0.0022, leg)                                                                # enkelrand
g = z + 0.30 * y - 0.612; h += line(g, 0.0060, 0.0034, (x < 0.14) & (z > 0.5)) + line(g + 0.013, 0.004, -0.0014, (x < 0.14) & (z > 0.5))   # kraag van de kap
h[hand] *= 0.25
# naden tussen de panelen en geribbelde kniestukken
Q = paneel(P)
for k in ('zij', 'bin', 'mouw'): f = np.nan_to_num(Q[k], nan=9.0); h += line(f, 0.0022, -0.0016) + line(np.abs(f) - 0.005, 0.0022, 0.0007)
kn = np.nan_to_num(Q['knie'], nan=-9.0); h += np.clip(kn * 9, 0, 1) * (0.0026 + 0.0012 * np.clip(np.cos(z * 2 * np.pi / 0.021 + (x - 0.114) ** 2 * 700) * 2.2, -1, 1))
glad = D.copy(); D[tuple(idx.T)] -= h
def net(D, blur):
    full = gaussian_filter(np.concatenate([D[:0:-1], D], 0), blur); v, f, _, _ = marching_cubes(full, 0.0, spacing=(H, H, H)); return (v + np.array([-(N[0] - 1) * H, LO[1], LO[2]])).astype(np.float32), f.astype(np.int32)
v, f = net(D, 0.55); gv, gf = net(glad, 1.2)
np.savez(sys.argv[1] + '/lichaam.npz', v=v, f=f, gv=gv, gf=gf); print('lichaam', len(v), 'punten')
