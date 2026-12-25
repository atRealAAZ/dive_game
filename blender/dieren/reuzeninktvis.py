"""Reuzeninktvis: acht armen met zuignappen, twee vangtentakels, een oog zo groot als een bord. Maten zoals het oude codemodel."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W = sys.argv[1]; KLEI = 'klei' in sys.argv; g = 1.9 if KLEI else 1
B = Vorm(); B.romp([[-.35, .74, .74, .74, 0], [-.75, .98, .97, .97, 0], [-1.6, 1.08, 1.06, 1.06, 0], [-3.0, 1.05, 1.02, 1.02, 0], [-4.8, .86, .84, .84, 0], [-6.2, .50, .48, .48, 0], [-7.2, .18, .17, .17, 0], [-7.7, .05, .05, .05, 0]], .10); B.romp([[-.40, .76, .75, .75, 0], [-.52, 1.04, 1.02, 1.02, 0], [-.66, .97, .96, .96, 0]], .05)      # mantel met kraag
B.romp([[1.55, .40, .42, .42, 0], [1.1, .60, .62, .62, 0], [.45, .74, .70, .70, 0], [-.2, .66, .62, .62, 0], [-.7, .6, .58, .58, 0]], .12)                        # kop
B.buis([(.15, .02, -5.75), (.75, .02, -5.95), (1.40, .01, -6.30), (1.95, .0, -6.75), (2.25, .0, -7.05)], (1.25, 1.18, .88, .45, .08), (.11, .085, .062, .045, .03), zij=(0, 0, 1), k=.14, n=26)      # staartvinnen
B.buis([(0, -.78, .05), (0, -.88, .55), (0, -.86, 1.0)], (.30, .25, .19), k=.12); B.buis([(0, -.88, .8), (0, -.85, 1.2)], .12, k=.04, op='-')               # trechter
B.bol((.66, .08, .35), (.26, .52, .54), .12); B.bol((.86, .08, .35), (.22, .40, .42), .05, op='-'); B.buis([(.80, .52, .05), (.90, .55, .38), (.80, .46, .72)], .07, .05, k=.12)
H = np.arange(8) / 8 * 2 * np.pi + .39
for a in H: c, s = np.cos(a), np.sin(a); B.buis([(c * .40, s * .40, .95), (c * .44, s * .44, 1.5)], .235, k=.14)
def rel(P, d): x, y, z = P.T; r = np.hypot(x, y); h = .010 * wolk(P, 1.6) + .006 * wolk(P, 6, 3); c1, c2 = cellen(P, 7.5); return h + .010 * stap(.35, .1, c1) * stap(-.2, .5, wolk(P, 1.2, 4)) + .008 * np.sin(z * 9 + 4 * ruis(P, .7)) * stap(-.6, -1.5, z) * .5 - .012 * bult(np.mod(np.arctan2(y, x) * 16 / np.pi, 1), .5, .16) * stap(-.7, -.95, z) * stap(-2.4, -1.2, z) * .6
B.rel = rel; oog = Vorm(); oog.bol((.70, .08, .35), (.215, .36, .37), .01)
# één arm langs de x-as: x = afstand, -y = zuignapkant. In het spel wordt hij acht keer gebogen neergezet.
A = Vorm(False); T_ = np.linspace(0, 1, 26); A.buis(np.stack([T_ * 7, 0 * T_, 0 * T_], 1), .235 * (1 - T_ * .90), .235 * (1 - T_ * .90), zij=(0, 0, 1), k=.03, n=60); nap = []
x = .55
while x < 6.7: w = .235 * (1 - x / 7 * .90); nap += [(x, w)]; x += w * .62
for x, w in nap:
    for s in (-1, 1): q = V(x + s * w * .15, -w * .86, s * w * .46); n = nz(V(0, -1, s * .28)); A.bol(q, w * .30, w * .08); A.bol(q + n * w * .18, w * .30, w * .05); A.bol(q + n * w * .40, w * .235, w * .04, op='-')
A.rel = lambda P, d: .006 * wolk(P, (3, 8, 8)) + .004 * np.sin(P[:, 0] * 34 + 3 * ruis(P, 3)) * stap(-.02, .06, P[:, 1])
# vangtentakel: lang en dun, met een knots
T = Vorm(False); T.buis([(0, 0, 0), (3, 0, 0), (7, 0, 0), (10.0, 0, 0)], (.10, .085, .075, .08), k=.03, n=60); T.buis([(9.7, 0, 0), (10.3, 0, 0), (10.9, 0, 0), (11.5, 0, 0)], (.09, .21, .19, .03), (.08, .115, .09, .03), zij=(0, 0, 1), k=.05, n=20)
for i in range(9): x = 10.05 + i * .145; w = .20 * np.sin(np.pi * (.12 + .8 * i / 9)) + .03; [T.bol((x, -.085, s * w * .5), w * .36, .02) for s in (-1, 1)]; [T.bol((x, -.085 - w * .26, s * w * .5), w * .24, .015, op='-') for s in (-1, 1)]
N0, NO, NA, NT = netten(W, 'reuzeninktvis', lambda: [net(B, .030 * g), net(oog, .03), net(A, .011 * g), net(T, .014 * g)])
if KLEI: klei([N0, NO, (NA[0] + V(-2, -1.6, 1), NA[1]), (NT[0] + V(-8, -2.4, 1), NT[1])], W + '/klei.png', [((.2, 0, .3), (4.5, .8, 3.2), 36), ((0, 0, -3), (9, 5, 4), 50), ((.4, -1.6, 1), (1.2, -4, 3.4), 40), ((2.6, -2.4, 1), (3.6, -4.8, 2.6), 36)], (780, 560)); sys.exit()
def langs(pad):
    """Buigt het rechte onderdeel langs een pad, met de zuignappen naar binnen."""
    from scipy.interpolate import CubicSpline as CS; pad = np.asarray(pad, np.float64); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pad, axis=0), axis=1))]; C = CS(L, pad); D_ = C.derivative(); mid = nz(V(pad[0][0], pad[0][1], 0).astype(np.float64))
    def f(q, lengte): t = np.clip(q[:, 0] / lengte, -.02, 1.02) * L[-1]; c, d = C(t), nz(D_(t)); u = nz(mid - (d @ mid)[:, None] * d); w = np.cross(d, u); return (c + q[:, 1:2] * u + q[:, 2:] * w).astype(np.float32)
    return f
AK, TK = [], []
for i, a in enumerate(H): c, s = np.cos(a), np.sin(a); L = 6 + (i % 2) * 1.2; k = 1 + .10 * np.sin(i * 2.4); f = langs([(c * .42, s * .42, 1.0), (c * .82 * k, s * .82 * k, 2.8), (c * 1.02 / k, s * 1.02 / k, 4.6), (c * .55, s * .55, 1.2 + L)]); AK.append((lambda P, f=f: f(P, 7.0), False, None))
for s in (-1, 1): f = langs([(s * .3, -.1, 1.1), (s * .62, -.32, 5), (s * .45, -.1, 11.2)]); TK.append((lambda P, f=f: f(P, 11.5), False, None))
def buig(q): x, y, z = q.T; v = np.clip((z - 1.2) / 7.5, 0, 1); lt = z > 8.6; v = np.where(lt, 1, v); st = np.clip(np.abs(x) / 2.2, 0, 1) * (z < -4.8) * stap(.3, .7, np.abs(x)); return np.stack([v * v * .9, st, v], 1)
def lap(C, N): x, y, z = C.T; vin = (z < -4.9) & (x > .62); return np.where(vin, np.where(N[:, 1] > 0, 1, 2), np.where(z > -.5, 3, 0))
def verf(D):
    P, N = D.P, D.N; x, y, z = P.T; ro, oo, ar, te = [D.nr == i for i in range(4)]; n1, n2, n3 = wolk(P, .9), wolk(P, 3.4, 5), wolk(P, 13, 9); c1, _ = cellen(P * np.where((ar | te)[:, None], 1.6, 1), 9)
    D.zet(~oo, 0x9c3a2e, .72); D.mix(0xd98a72, stap(-.1, .8, n1 + .4 * n2) * .65); D.mix(0x5f1a1c, stap(.1, .9, -n1 + .5 * n2) * .75); D.mix(0x4a1016, stap(.30, .12, c1) * stap(-.4, .5, n2) * .7 * ~oo)      # kleurcellen als spikkels
    D.mix(0x6b1c1e, ro * stap(.2, .95, N[:, 1]) * .45); D.mix(0xe9b9a2, ro * stap(-.35, -.9, N[:, 1]) * .5); D.mix(0xe2a08a, ro * (z < -5) * (x > .6) * .3)
    w = .235 * (1 - np.clip(x, 0, 7) / 7 * .90); nap_ = stap(-.62, -.86, y / w) * ar; D.mix(0xf0cdb8, nap_ * .85); D.mix(0x7a2a26, nap_ * D.hol * .8); D.mix(0xf2d2bf, te * stap(-.03, -.09, y) * (x > 9.9) * .8); D.mix(0xd99480, te * .35)
    D.mix(0xf0b8a0, D.rand * ~oo * .3); D.maal(1 - .5 * D.hol, ~oo); D.maal(.9 + .12 * n3, ~oo); D.G = np.clip(D.G + .1 * n2, .3, .9)
    q = np.linalg.norm((P - V(.82, .08, .35)) / V(1, 1, 1), axis=1); D.mix(0x2a0c0e, ro * bult(q, .40, .07) * .8); r = np.hypot(y - .08, z - .35); D.zet(oo, 0xd9b45c, .98); D.mix(0x8a5a24, oo * stap(.16, .32, r) * .8); D.mix(0xf0dca0, oo * np.sin(np.arctan2(y - .08, z - .35) * 31) * stap(.30, .18, r) * .35); D.mix(0x030204, oo * stap(.155, .143, r)); D.L[:] = oo * stap(.15, .18, r) * .30
afmaken('reuzeninktvis', [Deel('romp', N0, 3600, lap, half=True, buig=buig), Deel('oog', NO, 110, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=2.0), Deel('arm', NA, 1150, lambda C, N: (N[:, 1] > -.2) * 1 + 2 * np.digitize(C[:, 0], [2.2, 4.6]), maat=1.5, kopie=AK, buig=buig), Deel('tentakel', NT, 420, lambda C, N: (N[:, 1] > 0) * 1 + 2 * np.digitize(C[:, 0], [3.5, 7, 9.8]), kopie=TK, buig=buig)], verf, kooi=.05, ao=.6)
