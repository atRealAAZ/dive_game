"""Wat eerdere duikers achterlieten: koperen helm, fles, vin en staf met lantaarn. Vervangt het codemodel in class Relic."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W = sys.argv[1]; KLEI = 'klei' in sys.argv; ring = lambda c, r, u, v, n=28: [np.asarray(c, np.float32) + r * (np.cos(a) * V(*u) + np.sin(a) * V(*v)) for a in np.linspace(0, 2 * np.pi, n)]
H = Vorm(); H.bol((0, .13, 0), (.325, .345, .325), .02); H.schijf((0, -.02, 0), (0, -.24, 0), .27, k=.05); H.buis(ring((0, -.155, 0), .29, (1, 0, 0), (0, 0, 1)), .040, k=.015, n=50); H.romp([[.36, .20, .03, .10, -.27], [.24, .36, .05, .12, -.25], [0, .43, .06, .14, -.24], [-.24, .36, .05, .12, -.25], [-.36, .20, .03, .10, -.27]], .05)
for i in range(7): a = (i + .5) / 7 * np.pi; q = V(np.sin(a) * .345, -.205, np.cos(a) * .315); H.bol(q, (.026, .022, .026), .010); H.buis([q, q + V(0, .045, 0)], .013, k=.004, n=3)                    # bouten
def raam(c, n, r, tralie):
    n = nz(V(*n)); u = nz(np.cross(n, V(0, 1, .001))); v = np.cross(u, n); c = V(*c); H.schijf(c - n * .11, c + n * .030, r + .034, k=.03); H.buis(ring(c + n * .03, r + .014, u, v), .026, k=.008, n=36); H.schijf(c - n * .012, c + n * .12, r - .010, k=.006, op='-', af=.004)
    for t in tralie: a, b = (u, v) if t[0] else (v, u); w = np.sqrt(max(0, 1 - t[1] ** 2)) * r; H.buis([c + n * .035 + b * t[1] * r - a * w, c + n * .062 + b * t[1] * r, c + n * .035 + b * t[1] * r + a * w], .0105, k=.008, n=12)
raam((0, .145, .305), (0, .02, 1), .145, []); raam((.300, .16, .03), (1, .05, .1), .095, [(0, -.4), (0, .4), (1, 0)]); raam((0, .435, .10), (0, 1, .42), .085, [(1, -.4), (1, .4)])
H.buis([(.17, .22, -.26), (.21, .25, -.36), (.23, .20, -.44)], .040, k=.02); H.schijf((.225, .225, -.415), (.236, .185, -.475), .058, k=.008); H.buis([(.24, -.02, .20), (.29, -.03, .27)], .032, k=.012); H.schijf((.283, -.03, .262), (.305, -.032, .290), .055, k=.006)      # luchtslang en kraan
rg = np.random.default_rng(11)
for i in range(26):
    a, b = rg.uniform(0, 1) * np.pi, rg.uniform(-.2, 1.25); n = V(np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)); q = V(0, .13, 0) + n * V(.325, .345, .325); r = rg.uniform(.010, .022)
    if np.linalg.norm(q - V(0, .145, .31)) < .22 or np.linalg.norm(q - V(.3, .16, .03)) < .15: continue
    H.buis([q - n * .005, q + n * r * 1.3], (r * 1.25, r * .7), k=.006, n=4); H.bol(q + n * r * 1.6, r * .42, .003, op='-')      # zeepokken
H.rel = lambda P, d: .0035 * wolk(P, 7) + .0014 * wolk(P, 30, 3) - .006 * bult(np.linalg.norm(P - V(.20, .33, .18), axis=1), 0, .06)
R = Vorm(False); R.buis([(-.55, .10, -.48), (-.50, .11, -.50), (.12, .14, -.72), (.20, .145, -.75), (.235, .147, -.763)], (.10, .13, .13, .10, .04), k=.02, n=40); R.buis([(.22, .147, -.757), (.31, .15, -.79)], .032, k=.01); R.buis([(.29, .10, -.785), (.29, .21, -.785)], (.024, .024), k=.008); R.schijf((.29, .195, -.785), (.29, .232, -.785), .042, k=.005)
for t in (.28, .68): c = V(-.55, .10, -.48) * (1 - t) + V(.20, .145, -.75) * t; n = nz(V(.75, .045, -.27)); u = nz(np.cross(n, V(0, 1, 0))); R.buis(ring(c, .132, u, np.cross(u, n)), .012, .024, zij=n, k=.004, n=40)
R.buis([(-.62, .035, .10), (-.74, .05, .34), (-.88, .07, .60), (-.98, .09, .86)], (.075, .12, .165, .19), (.045, .022, .016, .012), zij=nz(V(1, 0, .4)), k=.03, n=24); [R.buis([(-.62 + o * .5, .055, .14), (-.98 + o * 1.7, .10, .84)], (.018, .010), k=.01, n=16) for o in (-.09, 0, .09)]; R.buis([(-.70, .045, .12), (-.60, .10, .02), (-.52, .05, .12)], .045, .018, zij=(0, 0, 1), k=.02, n=14)      # vin
R.rel = lambda P, d: .003 * wolk(P, 8) + .0016 * wolk(P, 34, 3)
Q = Vorm(False); Q.buis([(0, -.2, 0), (.012, .4, .01), (.022, .9, .012), (.03, 1.36, .02), (.06, 1.47, .02), (.14, 1.515, .02), (.24, 1.49, .02), (.298, 1.40, .02)], (.030, .026, .027, .024, .021, .018, .016, .013), k=.01, n=60); [Q.buis(ring((.022 + .004 * i, .86 + .022 * i, .013), .028, (1, 0, 0), (0, .12, 1), 14), .010, k=.005, n=18) for i in range(7)]
c = V(.3, 0, .02)
for y, r, t in ((1.335, .105, .022), (1.375, .06, .026), (1.005, .115, .020), (.975, .085, .016)): Q.schijf(c + V(0, y - t, 0), c + V(0, y + t, 0), r, k=.012, af=.007)
Q.buis(ring(c + V(0, 1.405, 0), .026, (1, 0, 0), (0, 1, 0), 16), .008, k=.004, n=20); Q.buis(ring(c + V(0, 1.17, 0), .098, (1, 0, 0), (0, 0, 1)), .0085, k=.004, n=30)
for k in range(6): a = k * np.pi / 3; e = V(np.cos(a), 0, np.sin(a)); Q.buis([c + e * .095 + V(0, 1.0, 0), c + e * .102 + V(0, 1.17, 0), c + e * .088 + V(0, 1.33, 0)], .0095, k=.006, n=10)
Q.rel = lambda P, d: .0022 * wolk(P, (26, 7, 26)) + .001 * wolk(P, 40, 3)
NH, NR_, NQ = netten(W, 'duikhelm', lambda: [net(H, .0072 if KLEI else .0045), net(R, .009 if KLEI else .006), net(Q, .0062 if KLEI else .0042)])
def zet3(P, sp=1):      # helm scheef in het zand, zelfde stand als in het spel
    a, b, c_ = .15, .5, .22; X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]]); Z = np.array([[np.cos(c_), -np.sin(c_), 0], [np.sin(c_), np.cos(c_), 0], [0, 0, 1]]); return ((P * V(sp, 1, 1)) @ (X @ Y @ Z).T + V(.55, .3, .1)).astype(np.float32)
if KLEI: klei([(zet3(NH[0]), NH[1]), NR_, NQ], W + '/klei.png', [((.5, .35, .1), (1.6, .9, 1.7), 34), ((0, .5, 0), (2.2, 1.6, 3.2), 40), ((.3, 1.15, 0), (.9, 1.35, 1.3), 34), ((-.3, .1, -.1), (-1.6, 1.4, 1.2), 46)], (780, 560)); sys.exit()
def verf(D):
    P, N = D.P, D.N; x, y, z = P.T; h, r_, q = [D.nr == i for i in range(3)]; n1, n2, n3 = wolk(P, 4), wolk(P, 13, 5), wolk(P, 40, 9)
    D.zet(h, 0x9a5f34, .74); D.mix(0xc98a4c, h * stap(-.1, .7, n1) * .6); D.mix(0x4d2c1c, h * stap(.1, .8, -n1 + .4 * n2) * .7); messing = h * np.maximum.reduce([stap(.05, .03, np.abs(np.linalg.norm(P - V(0, .145, .31), axis=1) - .16)), stap(.03, .015, np.abs(y + .155)) * (np.hypot(x, z) > .29), stap(.05, .03, np.abs(np.linalg.norm(P - V(.31, .16, .03), axis=1) - .105)), stap(.10, .07, np.linalg.norm(P - V(.23, .2, -.44), axis=1))]); D.mix(0xc9a04a, messing * .75)
    gr = np.clip(D.hol * 1.3 + stap(.15, .75, n1 * .6 + n2 * .5) * .8 + stap(.55, .25, D.ao) * .7, 0, 1); D.mix(0x4f9a86, h * gr * .85); D.mix(0x9fd4bd, h * gr * stap(.2, .7, n3) * .5)                                # kopergroen
    gl = h * np.maximum.reduce([stap(.135, .128, np.hypot(x, y - .15)) * (z > .24) * (z < .318), stap(.088, .080, np.hypot(y - .165, z - .035)) * (x > .24) * (x < .305), stap(.080, .070, np.hypot(x, z - .10 - (y - .435) * .42)) * (y > .38) * (y < .455)]); D.zet(gl > .5, 0x0c161a, .97); D.mix(0x2e5a50, (gl > .5) * stap(.2, .8, n2) * .35)
    D.zet(r_, 0x6f7c7a, .55); vin_ = r_ & (z > -.05); D.mix(0x8d4a2a, r_ * ~vin_ * stap(.05, .6, n1 + .5 * n2) * .85); D.mix(0x3f2a20, r_ * ~vin_ * stap(.3, .8, n2) * .6); D.mix(0xb9a468, r_ * (x > .2) * .8); D.zet(vin_, 0x23282b, .5); D.mix(0x59625c, vin_ * stap(0, .8, n1) * .5); D.mix(0x748268, (r_ | q) * stap(.3, .9, N[:, 1] + .4 * n1) * .35); D.mix(0xcbbf9c, r_ * stap(.075, .02, y + .02 * n1) * .6)
    D.zet(q, 0x5d4a35, .35); D.mix(0x2e2218, q * stap(-.1, .7, wolk(P, (40, 5, 40), 2)) * .7); met = q & (x > .17); D.zet(met, 0x9a6a38, .75); D.mix(0x54967f, met * np.clip(D.hol * 1.2 + stap(.1, .7, n2) * .7, 0, 1) * .8); touw = q & (x < .1) & (y > .84) & (y < 1.02); D.mix(0xa8946c, touw * .85)
    D.maal(1 - .5 * D.hol); D.mix(0xf0d8a8, D.rand * (h | met) * .35 * (gl < .5)); D.mix(0xd8d2c0, h * D.rand * stap(.35, .7, wolk(P, 9, 70)) * .8); D.maal(.88 + .14 * n3); D.G = np.clip(D.G - .35 * gr * h * (gl < .5) + .06 * n2, .1, .98)
afmaken('duikhelm', [Deel('helm', NH, 3300, lambda C, N: np.where(C[:, 1] < -.16, 1, 0), half=True, kopie=[(zet3, False, None), (lambda P: zet3(P, -1), True, None)]), Deel('fles', NR_, 1700, lambda C, N: np.where(C[:, 2] > -.05, np.where(N[:, 1] > 0, 1, 2), 0)), Deel('staf', NQ, 2100, lambda C, N: np.where(C[:, 0] > .17, 2 + (C[:, 1] > 1.17), 1 * (N[:, 0] > 0)))], verf, kooi=.014, ao=.15)
