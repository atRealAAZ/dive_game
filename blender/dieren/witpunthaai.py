"""Oceanische witpunthaai. Maten en zwembeweging zoals het oude codemodel (src/creatures/models.ts)."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W, S = sys.argv[1], int(sys.argv[2]) if sys.argv[2:3] and sys.argv[2].isdigit() else 1024; KLEI = 'klei' in sys.argv
from scipy.interpolate import PchipInterpolator as PI
R = np.array([[2.14, .09, .05, .045, .045], [2.06, .175, .09, .08, .042], [1.8, .275, .185, .16, .03], [1.3, .36, .32, .26, .01], [.7, .40, .425, .355, 0], [.1, .385, .43, .37, 0], [-.6, .30, .335, .285, 0], [-1.3, .165, .195, .17, .01], [-1.8, .082, .105, .095, .02], [-2.15, .06, .085, .075, .03]]); g = PI(R[::-1, 0], R[::-1, 1:], axis=0); prof = lambda z: g(np.clip(z, -2.15, 2.22)).T
B = Vorm(); B.romp(R, .03, macht=2.1); B.bol((0, .047, 2.05), (.165, .088, .145), .05); B.buis([(.05, -.08, -1.65), (.115, .03, -1.95), (.05, .03, -2.2)], (.05, .06, .03), (.03, .03, .02), zij=(1, 0, 0), k=.05)      # kiel aan de staartwortel
vin = lambda P, w, t, zij, k=.05, n=22: B.buis(P, w, t, zij=zij, k=k, n=n)
vin([(0, .34, .20), (0, .66, .12), (0, .96, -.06), (0, 1.13, -.24), (0, 1.19, -.36)], (.42, .34, .235, .14, .03), (.055, .042, .028, .016, .010), nz(V(0, .12, 1)), .10)                # rugvin: groot en rond
vin([(0, .13, -1.52), (0, .22, -1.62), (0, .29, -1.76)], (.12, .085, .03), (.018, .013, .008), (0, 0, 1)); vin([(0, -.11, -1.55), (0, -.21, -1.66), (0, -.28, -1.80)], (.12, .085, .03), (.018, .013, .008), (0, 0, 1))
vin([(0, .06, -2.08), (0, .33, -2.38), (0, .68, -2.72), (0, 1.06, -3.08)], (.15, .175, .13, .03), (.045, .03, .018, .008), nz(V(0, .75, .66)), .05, 26); vin([(0, .0, -2.10), (0, -.27, -2.32), (0, -.55, -2.62)], (.13, .125, .035), (.04, .024, .009), nz(V(0, -.6, .8)), .05); B.bol((0, .98, -3.12), (.012, .06, .055), .03)      # staart
vin([(.27, -.13, .66), (.72, -.22, .52), (1.24, -.34, .20), (1.60, -.42, -.14), (1.72, -.445, -.30)], (.31, .27, .185, .10, .025), (.062, .042, .024, .013, .009), nz(V(-.32, .02, 1)), .08, 26); vin([(.10, -.19, -.98), (.27, -.27, -1.12), (.42, -.32, -1.32)], (.17, .125, .05), (.03, .02, .01), nz(V(-.2, 0, 1)), .04)
MU = lambda a: V(np.sin(a) * .225, -.135 + .045 * np.cos(a), 1.42 + np.cos(a) * .30)                          # bek: hoefijzer onder de snuit
B.buis([MU(a) for a in np.linspace(-.2, 1.75, 16)], .026, .085, zij=[(np.sin(a), 0, np.cos(a)) for a in np.linspace(-.2, 1.75, 16)], k=.02, op='-', n=26); B.buis([MU(a) + V(.012, .035, .03) for a in np.linspace(0, 1.7, 10)], .03, k=.05)
for i in range(5): z = .96 - i * .078; w, u, o, c = g(z); B.buis([(w * .92, .17 - .01 * i, z + .02), (w * 1.02, .03, z - .015), (w * .93, -.15, z + .012)], .010, .032, zij=(0, 0, 1), k=.014, op='-', n=12)      # kieuwen
B.bol((.255, .075, 1.72), (.055, .052, .06), .04); B.bol((.305, .075, 1.725), (.036, .036, .04), .012, op='-'); B.buis([(.115, -.075, 2.02), (.16, -.06, 1.97)], .012, .022, k=.015, op='-')     # oog, neusgat
def rel(P, d): x, y, z = P.T; return .0035 * wolk(P, 5) + .0016 * wolk(P, (14, 14, 8), 3) + .0022 * np.sin(z * 60 + 3 * np.abs(y)) * stap(.42, .6, np.abs(x)) * stap(-.1, -.5, z)
B.rel = rel; oog = Vorm(); oog.bol((.278, .075, 1.725), (.038, .036, .038), .005)
T = Vorm(False); T.buis([(0, -.1, 0), (0, .5, 0), (0, 1, .08)], (.40, .27, .02), (.12, .09, .02), zij=(1, 0, 0), k=.01)
N0, NO, NT = netten(W, 'witpunthaai', lambda: [net(B, .014 if KLEI else .0085), net(oog, .006), net(T, .05, n=20)])
if KLEI: klei([N0, NO], W + '/klei.png', [((0, 0, 1.4), (2.2, .1, 3.4), 34), ((0, .1, -.3), (5.6, .8, 2.2), 52), ((0, -.1, 1.2), (1.4, -2.4, 3.6), 32), ((0, .2, -1), (2.6, 2.4, -4.4), 50)], (780, 560)); sys.exit()
def buig(q): return np.stack([np.clip((.6 - q[:, 2]) / 3.4, 0, 1) ** 1.3, 0 * q[:, 0], 0 * q[:, 0]], 1)
def lap(C, N): x, y, z = C.T; w, u, o, c = prof(z); v = (x > w + .03) & (y < 0) & (z > -1.5); return np.where(v, np.where(N[:, 1] > 0, 1, 2), 0)
TK = []; rt = np.random.default_rng(3)
for i in range(22):
    a = -1.35 + 2.7 * (i // 2) / 10 + .06 * (i % 2); bov = i % 2 == 0; m = MU(abs(a)) * V(np.sign(a) or 1, 1, 1) + V(0, .018 if bov else -.022, 0); l = (.052 if bov else .040) * (1 - .3 * abs(a) / 1.4); d = nz(V(0, -1 if bov else 1, .12)); u = V(np.cos(a), 0, -np.sin(a)); w_ = np.cross(u, d); M = np.stack([u * l * .85, d * l, w_ * l]).astype(np.float32); TK.append((lambda P, M=M, m=m: P @ M + m, np.linalg.det(M) < 0, None))
delen = [Deel('romp', N0, 4300, lap, half=True, buig=buig), Deel('oog', NO, 100, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=2.2), Deel('tand', NT, 14, lambda C, N: (N[:, 2] > 0) * 1, maat=.03, kopie=TK, buig=buig)]
if 'verf' not in sys.argv: begin(); lo, R0, NR = bak(delen, W, S, kooi=.02, ao=.35, stralen=24); uitvoer('witpunthaai', delen, lo, W); np.savez(W + '/witpunthaai-bak.npz', NR=NR, **R0)
b = np.load(W + '/witpunthaai-bak.npz'); D = Doek({k: b[k] for k in b.files if k != 'NR'}, b['NR'].copy()); P, N = D.P, D.N; x, y, z = P.T; w, u, o, c = prof(z); rm = D.nr == 0
n1, n2, n3 = wolk(P, 2.2), wolk(P, 8, 5), wolk(P, 26, 9); D.zet(rm, 0x76715f, .55); D.mix(0x5c6468, stap(-.5, .7, n1) * .8); D.mix(0x3f4648, stap(.35, .95, (y - c) / np.maximum(u, .05) + .25 * n1) * .7)
vb = (x > w + .03) & (y < .02) & (z > -1.5); h = (y - c) / np.maximum(o, .05) + .16 * n1 + .08 * n2; D.mix(0xe4e3da, rm * ~vb * stap(-.12, -.36, h) * (z > -2.1)); D.mix(0xdcdcd2, rm * vb * stap(.15, -.2, N[:, 1]))
wit = lambda t, a: stap(a, a + .12, t + .10 * n1 + .07 * n2); wp = np.maximum.reduce([wit((y - .34) / .83, .70) * (np.abs(z) < .8) * (y > .5), wit(x / 1.66, .74) * (z > -.7), wit((y - .06) / 1.02, .72) * (z < -2.2), wit(-(y) / .55, .72) * (z < -2.2)]); D.mix(0xeeece2, rm * wp * .95); D.mix(0x5a5a50, rm * wp * stap(.35, .75, wolk(P, 18, 2)) * .5)
D.mix(0x8d8a78, rm * D.rand * .4); D.maal(1 - .55 * D.hol); m = np.min([np.linalg.norm((P - MU(a)) / V(1, 1.3, 1), axis=1) for a in np.linspace(0, 1.75, 24)], 0); D.mix(0x2a0f12, rm * stap(.050, .030, m)); kr = 0
for i in range(26): r_ = np.random.default_rng(i); q = V(r_.uniform(.1, .4), r_.uniform(-.2, .4), r_.uniform(-1.4, 1.9)); d = nz(r_.normal(0, 1, 3) * V(.5, 1, 1)); e = P - q; t = e @ d; kr = np.maximum(kr, np.exp(-(np.linalg.norm(e - t[:, None] * d, axis=1) / .0045) ** 2) * stap(.16, .05, np.abs(t)) * (.3 + .7 * r_.random()))
D.mix(0xb9b8aa, kr * rm * .7); D.maal(.9 + .1 * n3); D.G = np.clip(D.G + .1 * n2, .1, .9); oo = D.nr == 1; r = np.hypot(y - .075, z - 1.725); D.zet(oo, 0xb9b48c, .97); D.mix(0x6a6a48, oo * stap(.022, .028, r)); D.mix(0x030304, oo * stap(.0165, .0145, np.hypot((y - .075) * .75, (z - 1.725) * 1.25))); D.mix(0x14100e, rm * bult(np.linalg.norm(P - V(.295, .075, 1.725), axis=1), .046, .012)); tt = D.nr == 2; D.zet(tt, 0xf2efe4, .85); D.bewaar('witpunthaai', q=84)
