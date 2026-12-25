"""Hengelvis: bolle kop vol naalden, wrattige huid, en een lichtje aan een hengel. Maten zoals het oude codemodel."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W = sys.argv[1]; KLEI = 'klei' in sys.argv
B = Vorm(); B.bol((0, .06, .02), (.47, .52, .62), .1); B.bol((0, .03, -.48), (.29, .33, .46), .18); B.buis([(0, .01, -.75), (0, .0, -1.12)], (.13, .055), (.16, .10), zij=(1, 0, 0), k=.12)
B.bol((.20, .36, .36), (.17, .15, .20), .10); B.buis([(.14, .50, .30), (.27, .47, .42), (.37, .37, .40)], (.05, .06, .04), k=.07)                              # wenkbrauwen
MB = lambda a, y: V(np.sin(a) * .37, y, .26 + np.cos(a) * .44)
B.buis([MB(a, .10 - .05 * (1 - np.cos(a)) + .02) for a in np.linspace(0, 1.45, 10)], .075, .065, k=.09); B.buis([V(0, -.30, .30) + V(np.sin(a) * .39, .03 * (1 - np.cos(a)), np.cos(a) * .53) for a in np.linspace(0, 1.5, 10)], .085, .075, k=.10); B.bol((0, -.36, .34), (.36, .17, .40), .12)      # boven- en onderkaak
B.bol((0, -.10, .62), (.325, .165, .52), .06, op='-'); B.bol((0, -.24, .46), (.20, .055, .30), .05); B.bol((.31, .33, .40), (.075, .075, .075), .04); B.bol((.355, .345, .43), (.058, .058, .058), .012, op='-')
def vin(P, w, t, zij, stralen=0): B.buis(P, w, t, zij=zij, k=.05, n=20)
vin([(0, .0, -1.05), (0, .0, -1.28), (0, .0, -1.55)], (.10, .24, .36), (.045, .022, .012), (0, 1, 0)); vin([(0, .32, -.62), (0, .48, -.76), (0, .64, -.92)], (.16, .15, .10), (.03, .018, .010), nz(V(0, .5, 1))); vin([(0, -.26, -.66), (0, -.40, -.80), (0, -.54, -.94)], (.15, .14, .09), (.03, .018, .010), nz(V(0, -.5, 1))); vin([(.40, -.05, -.06), (.55, -.03, -.18), (.72, .0, -.34)], (.09, .15, .17), (.04, .022, .011), nz(V(.15, 1, .1)))
B.buis([(0, .48, .22), (0, .78, .36), (0, 1.0, .66), (0, .98, .98), (0, .76, 1.14)], (.045, .030, .024, .020, .024), k=.06, n=30); B.bol((0, .68, 1.165), (.058, .068, .058), .03)                    # hengel
rg = np.random.default_rng(5)
for i in range(46):
    a, b_ = rg.uniform(.05, 1.0) * np.pi, rg.uniform(-.7, 1.2); n = V(np.sin(a) * np.cos(b_), np.cos(a), -np.sin(b_) * np.sin(a) * .9); q = V(0, .05, -.05) + n * V(.47, .52, .62); r = rg.uniform(.012, .034)
    if q[2] > .3 and q[1] < .15: continue
    B.buis([q, q + nz(n) * r * 1.6], (r * 1.4, r * .3), k=.03, n=4)                              # wratten
def rel(P, d): x, y, z = P.T; v = stap(-1.12, -1.2, z) + stap(.5, .56, np.abs(x)) + stap(.52, .58, np.abs(y)) * (z < -.4); return .010 * wolk(P, 6) + .006 * wolk(P, 17, 3) + .0035 * wolk(P, 40, 7) + v * .006 * np.sin(np.where(np.abs(x) > .5, y * 1.2 + x * .1, np.arctan2(y, -z - .5)) * np.where(np.abs(x) > .5, 90, 60))
B.rel = lambda P, d: rel(P, d) * np.where(P[:, 1] > .60, .3, 1); oog = Vorm(); oog.bol((.330, .335, .415), (.058, .056, .058), .005); L = Vorm(False); L.bol((0, .605, 1.17), (.075, .09, .075), .01)
for i in range(5): L.buis([(0, .55, 1.17), ((i - 2) * .035, .47, 1.19 + .02 * (i % 2)), ((i - 2) * .06, .38 - .03 * (i % 3), 1.20)], (.012, .009, .004), k=.02)
T = Vorm(False); T.buis([(0, -.08, 0), (0, .4, .02), (0, 1, .10)], (.10, .07, .008), k=.01)
N0, NO, NL, NT = netten(W, 'hengelvis', lambda: [net(B, .0105 if KLEI else .0068), net(oog, .006), net(L, .006, True), net(T, .02, True, 20)])
TK = []; rt = np.random.default_rng(8)
for i in range(21):
    a = np.linspace(-1.35, 1.35, 21)[i]
    for bov in (1, 0):
        if not bov and i % 3 == 1: continue
        l = (.13 + .17 * rt.random() ** 1.5) * (1.25 if i % 4 == 1 else 1) * (.7 + .3 * np.cos(a)); p = MB(abs(a), .07 - .05 * (1 - np.cos(a))) if bov else V(np.sin(abs(a)) * .375, -.235 + .03 * (1 - np.cos(a)), .30 + np.cos(a) * .50); p = p * V(np.sign(a) or 1, 1, 1); d = nz(V(-.10 * np.sin(a), -1 if bov else 1, (-.12 if bov else -.05) * np.cos(a) + rt.uniform(-.08, .08))); u = nz(np.cross(d, V(np.sin(a), 0, np.cos(a)))); w_ = np.cross(u, d); M = np.stack([u * l * .9, d * l, w_ * l]).astype(np.float32); TK.append((lambda P, M=M, p=p: P @ M + p.astype(np.float32), np.linalg.det(M) < 0, None))
if KLEI: klei([N0, NO, NL] + [(f(NT[0]), NT[1]) for f, _, _ in TK], W + '/klei.png', [((0, .1, .3), (1.6, .3, 2.9), 36), ((0, .1, 0), (3.4, .7, .5), 42), ((0, .1, .3), (.1, .15, 3.4), 34), ((0, .1, -.2), (2.2, 1.6, -2.4), 40)], (780, 560)); sys.exit()
def buig(q): x, y, z = q.T; v = np.clip(-z / 1.1, 0, 1); lijn = (y > .55) & (z > .25); return np.stack([np.where(lijn, np.clip((z - .3) * .35, 0, 1), np.where(np.abs(x) > .5, .2, v)), 0 * x, 0 * x], 1)
def lap(C, N): x, y, z = C.T; mond = (y < .06) & (y > -.26) & (z > .10) & (x < .33); return np.where((y > .56) & (z > .2), 2, np.where(z < -1.12, 3, np.where(x > .5, np.where(N[:, 2] > 0, 5, 6), np.where(mond, 1, 0))))
def verf(D):
    P, N = D.P, D.N; x, y, z = P.T; ro, oo, la, ta = [D.nr == i for i in range(4)]; n1, n2, n3 = wolk(P, 3), wolk(P, 10, 5), wolk(P, 30, 9)
    D.zet(ro, 0x33292e, .50); D.mix(0x5c4a4a, stap(-.1, .8, n1 + .4 * n2) * .7 * ro); D.mix(0x1c1418, stap(.1, .9, -n1 + .4 * n2) * .7 * ro); D.mix(0x857068, ro * D.rand * .5); D.mix(0x7c6058, ro * stap(-.2, -.8, N[:, 1]) * .35)
    m = stap(1.12, .94, np.sqrt((x / .325) ** 2 + ((y + .10) / .165) ** 2 + ((z - .62) / .52) ** 2)) * (z < .95); D.mix(0x4a1018, ro * m * .95); D.mix(0x15050a, ro * m * stap(.45, .15, z) * .9); lip = ro * stap(.05, .0, np.abs(y + .27 + .03 * n1)) * (z > .1) * .0; D.mix(0x5a2a2c, lip)
    v = ro * ((z < -1.15) | (x > .52) | ((np.abs(y) > .5) & (z < -.5))); D.mix(0x2a1e26, v * .7); D.mix(0x8a6a66, v * D.rand * .5); D.maal(1 - .55 * D.hol, ro); D.maal(.88 + .14 * n3, ro); D.G = np.where(ro, np.clip(.46 + .15 * n2 + .3 * m, .2, .9), D.G)
    r = np.hypot(y - .335, z - .415); D.zet(oo, 0x8fb0a4, .98); D.mix(0x2c4038, oo * stap(.036, .048, r)); D.mix(0x020303, oo * stap(.026, .022, r)); D.mix(0x120b0e, ro * bult(np.linalg.norm(P - V(.35, .34, .42), axis=1), .066, .014)); D.zet(ta, 0xa8b4a0, .8); D.mix(0x8a9a80, ta * stap(.3, -.05, y) * .6)
    D.zet(la, 0xa8ffe2, .8); D.mix(0xe8fff6, la * stap(.05, .02, np.hypot(x, y - .6))); D.L = np.where(la, .34 - .2 * stap(.50, .40, y), 0).astype(np.float32); D.mix(0x7fe8cc, ro * stap(.11, .05, np.linalg.norm(P - V(0, .68, 1.165), axis=1)) * .5)
afmaken('hengelvis', [Deel('romp', N0, 4200, lap, half=True, buig=buig), Deel('oog', NO, 90, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=2.2), Deel('lamp', NL, 260, lambda C, N: (N[:, 0] > 0) * 1, buig=buig, gloed=.35), Deel('tand', NT, 22, lambda C, N: (N[:, 2] > 0) * 1, maat=.06, kopie=TK, buig=buig)], verf, kooi=.02, ao=.3)
