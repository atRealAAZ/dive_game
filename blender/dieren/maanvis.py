"""Maanvis: een zilveren schijf met twee zeilen. Maten zoals het oude codemodel."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W = sys.argv[1]; KLEI = 'klei' in sys.argv
B = Vorm(); B.romp([[1.27, .07, .09, .10, .0], [1.12, .175, .33, .31, 0], [.7, .295, .78, .76, 0], [.1, .305, .98, .98, 0], [-.5, .20, .92, .92, 0], [-.86, .085, .80, .80, 0], [-.98, .03, .74, .74, 0]], .04, macht=2.0)
B.buis([(0, .62, -1.02), (0, .0, -1.10), (0, -.62, -1.02)], .13, .028, zij=(0, 0, 1), k=.05, n=26)                    # de golvende achterrand
for s in (1, -1): B.buis([(0, s * .70, -.55), (0, s * 1.15, -.66), (0, s * 1.65, -.80), (0, s * 2.02, -.93), (0, s * 2.14, -1.0)], (.31, .26, .20, .12, .04), (.085, .055, .036, .022, .012), zij=(0, 0, 1), k=.12, n=24)
B.buis([(.285, -.02, .36), (.36, .0, .24), (.43, .0, .10), (.46, .0, .02)], (.10, .15, .14, .06), (.03, .02, .012, .009), zij=(0, 1, 0), k=.03)      # borstvinnetjes
B.bol((0, -.005, 1.29), (.075, .085, .06), .04); B.bol((0, -.01, 1.36), (.040, .032, .07), .02, op='-'); B.bol((.20, .14, .92), (.075, .085, .085), .05); B.bol((.262, .14, .925), (.052, .056, .056), .012, op='-'); B.buis([(.285, .06, .52), (.292, .0, .50), (.285, -.06, .52)], .012, .04, zij=(1, 0, 0), k=.02, op='-')
B.buis([(.12, .40, .98), (.24, .30, .84), (.30, .12, .70)], .04, .03, k=.10); B.bol((0, -.30, .98), (.12, .16, .18), .16)
def rel(P, d): x, y, z = P.T; f = stap(.95, 1.1, np.abs(y)); r = stap(-.88, -1.0, z); return .010 * wolk(P, 2.4) + .005 * wolk(P, 9, 3) + .0032 * wolk(P, 30, 7) + f * .007 * np.sin((z + np.abs(y) * .28) * 62) + r * (1 - f) * (.012 * np.sin(y * 26) * stap(-1.0, -1.2, z) + .005 * np.sin(y * 78)) + .006 * bult(np.mod(z * 2.6 + .3 * y * y, 1), .5, .06) * (1 - f) * stap(-.9, -.6, z) * stap(.6, .2, z)
B.rel = rel; oog = Vorm(); oog.bol((.226, .14, .925), (.050, .055, .055), .004)
N0, NO = netten(W, 'maanvis', lambda: [net(B, .016 if KLEI else .0098), net(oog, .006)])
if KLEI: klei([N0, NO], W + '/klei.png', [((0, 0, .6), (2.0, .4, 3.0), 38), ((0, 0, -.1), (6, .6, 1.4), 44), ((0, 0, 0), (1.2, .2, 6), 44), ((0, 0, -.2), (4, 2, -4), 48)], (780, 560)); sys.exit()
def buig(q): x, y, z = q.T; v = np.clip((np.abs(y) - .7) / 1.4, 0, 1) ** 1.2; return np.stack([v, 0 * x, 0 * x], 1)
def lap(C, N): x, y, z = C.T; return np.where(np.abs(y) > 1.0, np.where(y > 0, 1, 2), np.where((x > .31) & (np.abs(y) < .2), 3, 0))
def verf(D):
    P, N = D.P, D.N; x, y, z = P.T; ro, oo = D.nr == 0, D.nr == 1; n1, n2, n3 = wolk(P, 1.6), wolk(P, 5, 5), wolk(P, 24, 9); h = y + .25 * n1
    D.zet(ro, 0x9fb0bb, .66); D.mix(0x4b6072, stap(-.1, .9, h) * .85); D.mix(0xd6dfe0, stap(.1, -.7, h) * .55); c1, c2 = cellen(P + .12 * np.stack([n1, n2, n1], 1), 6.0); vl = stap(.52, .30, c1 + .20 * n2) * stap(-.35, .5, n1 + .3 * n2); D.mix(0xe9efee, ro * vl * .75); D.mix(0x35475a, ro * stap(.3, .9, wolk(P, 3.2, 40)) * .5)
    f = stap(.95, 1.12, np.abs(y)); D.mix(0x3a4c5e, ro * f * .75); D.mix(0x74899a, ro * f * D.rand * .8); r = ro * stap(-.92, -1.02, z) * (1 - f); D.mix(0x4d6073, r * .7); D.mix(0xc9b7ac, ro * stap(.16, .05, np.linalg.norm((P - V(0, 0, 1.30)) * V(1, 1, .8), axis=1)) * .7); D.mix(0x1a1216, ro * stap(.055, .03, np.linalg.norm((P - V(0, -.01, 1.35)) * V(1, 1.2, .8), axis=1)))
    D.mix(0xb8a49a, ro * stap(.55, .8, wolk(P, 4, 60)) * .35); D.maal(1 - .5 * D.hol, ro); D.mix(0xf2f6f6, ro * D.rand * .22); D.maal(.92 + .1 * n3, ro); D.G = np.where(ro, np.clip(.62 + .14 * n2, .3, .9), D.G); D.mix(0x232c36, ro * bult(np.linalg.norm(P - V(.25, .14, .925), axis=1), .062, .012)); q = np.hypot(y - .14, z - .925); D.zet(oo, 0xc8d2d6, .97); D.mix(0x5a6a74, oo * stap(.030, .045, q)); D.mix(0x020203, oo * stap(.026, .022, q))
afmaken('maanvis', [Deel('romp', N0, 3900, lap, half=True, buig=buig), Deel('oog', NO, 80, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=2.2)], verf, kooi=.025, ao=.4)
