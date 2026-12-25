"""Reuzenmanta. Spanwijdte 6,4 zoals het oude codemodel; vleugelslag via buig."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W = sys.argv[1]; KLEI = 'klei' in sys.argv; from scipy.interpolate import PchipInterpolator as PI
VX = np.array([0, .7, 1.4, 2.1, 2.75, 3.2]); VC = np.array([-.06, -.03, -.10, -.30, -.66, -1.10]); VW = np.array([1.10, .98, .76, .50, .25, .05]); VT = np.array([.26, .19, .115, .065, .032, .012]); hart, koord, dik = PI(VX, VC), PI(VX, VW), PI(VX, VT)
B = Vorm(); X = np.linspace(0, 3.2, 14); B.buis(np.stack([X, .03 * np.sin(X * 1.2), hart(X)], 1), koord(X), dik(X), zij=(0, 0, 1), k=.05, n=30)
B.romp([[1.16, .40, .055, .09, .01], [.95, .50, .14, .17, .0], [.5, .52, .25, .24, 0], [-.1, .44, .30, .25, 0], [-.7, .26, .23, .17, .02], [-1.15, .09, .10, .08, .04], [-1.5, .045, .045, .045, .05]], .22, macht=2.4)
B.bol((0, -.02, 1.22), (.40, .070, .30), .05, op='-'); B.buis([(0, .055, 1.17), (.25, .05, 1.14), (.44, .0, 1.02)], .035, .03, k=.05); B.buis([(0, -.095, 1.13), (.25, -.09, 1.10), (.44, -.02, 1.0)], .035, .035, k=.05)      # brede bek vooraan
B.buis([(.44, -.01, .88), (.555, -.03, 1.16), (.555, -.08, 1.42), (.47, -.13, 1.62)], (.15, .14, .115, .055), (.06, .035, .026, .018), zij=(-.15, 1, .1), k=.07)      # hoornvinnen
B.bol((.565, .035, .93), (.10, .085, .13), .08); B.bol((.655, .035, .945), (.055, .05, .06), .012, op='-')
for i in range(5): z = .42 - i * .15; B.buis([(.20 + .02 * i, -.30, z + .02), (.38, -.26, z), (.54 - .03 * i, -.22, z - .05)], .011, .045, zij=(0, 0, 1), k=.018, op='-', n=12)      # kieuwen onder
B.buis([(0, .18, -.86), (0, .25, -1.02), (0, .29, -1.20)], (.17, .11, .035), (.024, .016, .01), zij=(0, 0, 1), k=.05); B.buis([(0, .05, -1.35), (0, .05, -2.1), (0, .035, -2.8), (0, .02, -3.35)], (.045, .033, .022, .009), k=.05)      # rugvin, staart
def rel(P, d):
    x, y, z = P.T; ax = np.abs(x); u = (z - hart(np.clip(ax, 0, 3.2))) / np.maximum(koord(np.clip(ax, 0, 3.2)), .05); v = stap(.7, 1.3, ax); w = ax + .35 * u; h = .0045 * wolk(P, 2.2) + .0018 * wolk(P, 10, 3)
    return h + v * .0035 * np.sin(w * 26 + .6 * ruis(P, .8)) * stap(3.1, 2.4, ax) - .006 * bult(np.abs(np.mod(ax * 1.0 - .25 * u, .42) - .21), .0, .02) * v * stap(3.0, 2.0, ax)
B.rel = rel; oog = Vorm(); oog.bol((.625, .035, .945), (.045, .042, .048), .005)
N0, NO = netten(W, 'manta', lambda: [net(B, .022 if KLEI else .0125), net(oog, .007)])
if KLEI: klei([N0, NO], W + '/klei.png', [((0, 0, .6), (2.0, 1.2, 3.8), 40), ((0, 0, -.6), (3.5, 5, 4.6), 50), ((0, 0, -.2), (2.5, -4.5, 4), 50), ((0, 0, -.8), (3, 3, -6), 46)], (780, 560)); sys.exit()
def buig(q): x, y, z = q.T; st = np.clip((-1 - z) / 2.6, 0, 1) ** 1.2 * (np.abs(x) < .12); return np.stack([st, np.clip(np.abs(x) / 3.2, 0, 1) ** 1.3, 0 * x], 1)
def lap(C, N): x, y, z = C.T; h = (z > .9) & (x > .38); return np.where(h, np.where(N[:, 0] > 0, 3, 4), np.where(N[:, 1] > 0, 0, 1))
def verf(D):
    P, N = D.P, D.N; x, y, z = P.T; rm = D.nr == 0; n1, n2, n3 = wolk(P, 1.3), wolk(P, 5, 5), wolk(P, 18, 9); rug = stap(-.12, .12, N[:, 1] + .08 * n2) * (np.where((z > .95) & (np.abs(y) < .1) & (x < .42), 0, 1))
    D.zet(rm, 0xe6e9e4, .5); D.mix(0xb9c3c4, stap(.1, .8, n1) * .6); a = x / 3.2; D.mix(0x27323c, stap(.62, .95, a + .12 * n1) * .9); D.mix(0x2c3841, stap(-.55, -.95, (z - hart(np.clip(x, 0, 3.2))) / np.maximum(koord(np.clip(x, 0, 3.2)), .05) + .12 * n1) * (x > .4) * .75)
    r_ = np.random.default_rng(12); vl = 0
    for i in range(34): q = V(r_.uniform(.02, .9) * (1 if i % 3 else .4), -.2, r_.uniform(-.8, .15)); e = np.hypot(x - q[0], z - q[2]) / r_.uniform(.02, .075); vl = np.maximum(vl, stap(1.15, .85, e + .35 * n2))
    D.mix(0x222c34, vl * (1 - rug) * .9)
    # rug: nachtblauw met witte schouders
    D.mix(0x141d28, rug * rm); D.mix(0x2f4354, rug * rm * stap(-.4, .7, n1 + .3 * n2) * .65); s = stap(.42, .22, np.abs(z - .42 - .30 * (x - .5)) + .07 * n2) * stap(.30, .55, x) * stap(1.75, 1.15, x + .12 * n1); D.mix(0xdfe5e2, rug * s * .9); D.mix(0xc9d2d2, rug * stap(.90, .99, a) * .8); D.mix(0x7d8f99, rug * stap(-.75, -.98, (z - hart(np.clip(x, 0, 3.2))) / np.maximum(koord(np.clip(x, 0, 3.2)), .05)) * (x > .5) * .5)
    D.mix(0x05070a, rm * stap(1.0, .86, np.sqrt((x / .42) ** 2 + ((y + .02) / .075) ** 2)) * (z > .86) * (z < 1.16)); h = rm * (z > 1.0) * (x > .40); D.mix(0x1c2630, h * .8); D.mix(0xdde2df, h * stap(.1, -.3, N[:, 0]) * .7); kr = 0
    for i in range(30): r_ = np.random.default_rng(60 + i); q = V(r_.uniform(.1, 2.6), 0, r_.uniform(-.8, .8)); d = nz(r_.normal(0, 1, 3) * V(1, 0, 1)); e = (P - q) * V(1, 0, 1); t = e @ d; kr = np.maximum(kr, np.exp(-(np.linalg.norm(e - t[:, None] * d, axis=1) / .007) ** 2) * stap(.35, .1, np.abs(t)) * r_.random())
    D.mix(0x93a5ad, kr * rug * .7); D.maal(1 - .5 * D.hol); D.mix(0x7d94a4, D.rand * rug * .3); D.maal(.92 + .08 * n3); D.G = np.clip(D.G + .1 * n2 + .05 * rug, .1, .85); D.mix(0x0c1014, rm * bult(np.linalg.norm(P - V(.64, .035, .945), axis=1), .055, .014)); oo = D.nr == 1; D.zet(oo, 0x3b4a4c, .97); D.mix(0x020203, oo * stap(.026, .021, np.hypot(y - .035, (z - .948) * .8)))
afmaken('manta', [Deel('romp', N0, 4400, lap, half=True, buig=buig), Deel('oog', NO, 90, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=2.2)], verf, kooi=.03, ao=.5)
