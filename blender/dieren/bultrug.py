"""Bultrug: knobbels, keelplooien, zeepokken, lange borstvinnen. Maten en zwembeweging zoals in src/game/moments.ts."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W, S = sys.argv[1], int(sys.argv[2]) if sys.argv[2:3] and sys.argv[2].isdigit() else 1024; KLEI = 'klei' in sys.argv
R = [[6.75, .10, .05, .08, -.14], [6.6, .32, .14, .22, -.13], [6.2, .58, .26, .46, -.1], [5.3, .92, .5, .92, -.05], [3.9, 1.22, .86, 1.35, 0], [2.0, 1.46, 1.2, 1.55, 0], [0, 1.42, 1.32, 1.4, 0], [-2.2, 1.08, 1.12, 1.0, .05], [-4.2, .60, .74, .62, .15], [-5.8, .25, .44, .40, .2], [-6.9, .10, .18, .18, .22]]
from scipy.interpolate import PchipInterpolator as PI
R_ = np.array(R)[::-1]; g = PI(R_[:, 0], R_[:, 1:], axis=0); prof = lambda z: g(np.clip(z, -6.9, 6.75)).T
def bek(z): return -.12 + .05 * np.clip((z - 4.6) / 2, 0, 1) - .52 * stap(4.7, 3.7, z)                     # hoogte van de mondlijn
B = Vorm(); B.romp(R, .1, macht=2.15)
B.buis([(.25, -.42, 6.55), (.62, -.38, 5.9), (1.02, -.44, 4.9), (1.24, -.62, 3.9)], (.16, .3, .36, .2), (.2, .34, .42, .3), zij=(1, 0, 0), k=.3)      # onderkaak, breder dan de snuit
B.buis([(0, -.50, 6.2), (0, -.86, 5.2), (0, -1.12, 3.9), (0, -1.28, 2.0), (0, -1.2, .2)], (.42, .80, 1.0, .95, .6), (.24, .32, .40, .42, .2), k=.45)      # keelzak
B.buis([(0, .36, 5.6), (0, .60, 4.75), (0, .78, 4.0)], (.10, .22, .16), (.08, .13, .1), k=.2); B.buis([(.05, .75, 4.6), (.12, .83, 4.25)], .028, .05, k=.05, op='-')           # spuitgat
B.buis([(0, 1.12, -.6), (0, 1.32, -1.7), (0, 1.32, -2.35)], (.42, .28, .1), (.18, .28, .14), k=.35); B.buis([(0, 1.25, -1.75), (0, 1.62, -2.35), (0, 1.74, -2.72)], (.42, .28, .07), (.13, .07, .025), zij=(0, 0, 1), k=.16)     # rugvin
for i in range(9): z = -3.1 - i * .4; u = g(z); B.bol((0, u[3] + u[1] - .02, z), (.13, .085, .17), .12)      # knobbels op de staartwortel
B.buis([(0, .5, -5.0), (0, .55, -6.0), (0, .30, -6.8)], (.12, .10, .08), (.2, .22, .1), k=.2); B.buis([(0, -.32, -5.0), (0, -.22, -6.0), (0, .12, -6.8)], (.12, .1, .08), (.2, .2, .1), k=.2)      # kielen
# borstvin: lang, met knobbels langs de voorrand
FP = np.array([(1.05, -.72, 2.35), (1.9, -.92, 2.12), (3.0, -1.18, 1.55), (4.1, -1.42, .75), (4.95, -1.62, -.05)], np.float32); FW = np.array([.55, .56, .50, .38, .10]); fz = nz(V(-.42, .08, 1)); B.buis(FP, FW, (.24, .19, .13, .08, .03), zij=fz, k=.35, n=30, macht=2.0)
fg = PI([0, .24, .52, .80, 1], FP, axis=0); fw = PI([0, .24, .52, .80, 1], FW)
for i, t in enumerate(np.linspace(.16, .985, 11)): c = fg(t) + fz * fw(t) * .93; r = .125 * (1.05 - .45 * t); B.bol(c, (r * 1.25, r, r * 1.1), .10)
# staartvin
SP = np.array([(0, .22, -6.75), (.75, .24, -7.05), (1.6, .26, -7.45), (2.45, .30, -8.05)], np.float32); B.buis(SP, (.52, .60, .46, .06), (.15, .10, .06, .02), zij=nz(V(.34, 0, 1)), k=.16, n=26); B.buis([(0, .22, -7.95), (0, .22, -7.2)], (.10, .035), .4, k=.09, op='-')
B.bol((1.20, -.02, 4.05), (.16, .15, .22), .12); B.bol((1.36, -.03, 4.08), (.09, .075, .10), .03, op='-')       # oogkas
KN = []
for i in range(9): KN += [(.0 if i % 1 else .0, 6.25 - i * .34)]
for r_, (n, x0, x1) in enumerate([(9, .02, .04), (9, .26, .40), (8, .46, .80)]):
    for i in range(n): z = 6.35 - i * .29 - .1 * r_; x = x0 + (x1 - x0) * i / n; w, u, o, c = g(z); y = c + u * max(.05, 1 - (x / w) ** 2.15) ** (1 / 2.15); B.bol((x, y, z), (.085, .07, .085), .06)
for i in range(9): z = 6.2 - i * .28; w = g(z)[0]; B.bol((w * .98 + .12 + .1 * np.sin(i), -.46 - .012 * i, z), (.08, .075, .08), .06)
rgp = np.random.default_rng(4); POK = []                                                                      # zeepokken: kin, kaak, vinpunten, rugvin
def pok(c, n, sp, r0=.045):
    for _ in range(n): POK.append((*(np.array(c) + rgp.normal(0, 1, 3) * sp), r0 * (.6 + .8 * rgp.random())))
pok((.15, -.62, 6.45), 16, (.16, .12, .16)); pok((.95, -.72, 5.4), 12, (.16, .16, .25)); pok((0, .32, 6.1), 6, (.2, .05, .2)); pok(fg(.93), 14, (.25, .07, .14)); pok(fg(.6) + fz * .45, 7, (.25, .06, .08)); pok((0, 1.6, -2.3), 7, (.03, .15, .18)); pok((1.9, .27, -7.5), 8, (.35, .05, .12)); pok((.5, -1.3, 4.3), 9, (.3, .2, .5)); POK = np.array(POK, np.float32)
def pokken(P):
    d = np.full(len(P), 9., np.float32); q = P.copy(); q[:, 0] = np.abs(q[:, 0])
    for p in POK: d = np.minimum(d, np.linalg.norm(q - p[:3], axis=1) / p[3])
    return d
def rel(P, d):
    x, y, z = P.T; ax = np.abs(x); w, u, o, c = prof(z); a = np.arctan2(ax / np.maximum(w, .1), -(y - c) / np.maximum(o, .1)); vin = stap(1.35, 1.7, ax) * (z > -1) * (y < -.5); staart = stap(-6.6, -7.0, z); romp = (1 - vin) * (1 - staart)
    voor = stap(-1.2, .4, z) * stap(6.6, 6.1, z) * romp; m = voor * stap(1.42, 1.22, a) * (y < bek(z) - .12); golf = .5 + .5 * np.cos(a * 33 + .5 * ruis(P, .5)); h = m * (.055 * golf ** .7 - .045)       # keelplooien
    h -= .055 * bult(y - bek(z), 0, .030) * romp * stap(3.65, 3.9, z) * (ax > .15); h += .022 * bult(y - bek(z) + .075, 0, .045) * romp * stap(3.65, 3.9, z)
    h += .010 * wolk(P, (1.8, 1.8, .9)) + .005 * wolk(P, 6, 3) + .008 * vin * np.sin((P - FP[0]) @ fz * 14) * stap(.2, -.4, (P - FP[0]) @ fz); h += .012 * plooi(P, (2, 3, 1.1)) ** 5 * romp * stap(3.2, 2.6, np.abs(z - 2.5) + 1.6) * (y < -.4)
    p = pokken(P); return h + .03 * np.where(p < 1.3, stap(1.3, .75, p) - .75 * stap(.5, .25, p), 0)
plooi = lambda P, f, o=0: 1 - np.abs(ruis(P, f, o)); B.rel = rel
oog = Vorm(); oog.bol((1.335, -.025, 4.08), (.075, .068, .08), .01)
N0, NO = netten(W, 'bultrug', lambda: [net(B, .034 if KLEI else .024), net(oog, .01)])
if KLEI: klei([N0, NO], W + '/klei.png', [((0, 0, 4.6), (6, 1.4, 11), 34), ((0, -.3, 0), (14, 1, 5), 56), ((0, -.6, 3), (7, -7, 8), 48), ((0, .3, -5), (5, 5.5, -13), 40)], (780, 560)); sys.exit()
def buig(q): x = np.abs(q[:, 0]); z = q[:, 2]; b = np.clip((1 - z) / 8, 0, 1) ** 1.7; v = np.clip((x - 1.25) / 4.2, 0, 1) ** 1.35 * 1.45 * (z > -1) * (z < 3.4); return np.stack([0 * b, b + v, 0 * b], 1)
def lap(C, N): x, y, z = C.T; w = prof(z)[0]; v = (x > 1.42) & (z > -1) & (y < -.5); s = (z < -6.75); return np.where(v, np.where(N[:, 1] > 0, 1, 2), np.where(s, np.where(N[:, 1] > 0, 3, 4), 0))
delen = [Deel('romp', N0, 4600, lap, half=True, buig=buig), Deel('oog', NO, 90, lambda C, N: 0 * C[:, 0], half=True, buig=buig, maat=1.5)]
if 'verf' not in sys.argv: begin(); lo, R0, NR = bak(delen, W, S, kooi=.06, ao=.9, stralen=24); uitvoer('bultrug', delen, lo, W); np.savez(W + '/bultrug-bak.npz', NR=NR, **R0)
b = np.load(W + '/bultrug-bak.npz'); D = Doek({k: b[k] for k in b.files if k != 'NR'}, b['NR'].copy()); P, N = D.P, D.N; x, y, z = P.T; w, u, o, c = prof(z); rm = D.nr == 0
n1, n2, n3 = wolk(P, (.9, .9, .5)), wolk(P, (3.2, 3.2, 1.6), 5), wolk(P, 9, 9); vin = rm * stap(1.4, 1.7, x) * (z > -1) * (y < -.5); st = rm * stap(-6.5, -6.9, z); D.zet(rm, 0x24343f, .62); D.mix(0x44596a, stap(-.4, .8, n1 + .4 * n2) * .7); D.mix(0x121b22, stap(.2, .9, wolk(P, (1.6, 1.6, .7), 31)) * .6)
h = (y - c) / np.maximum(o, .1) + .30 * n1 + .16 * n2; buik = stap(-.52, -.80, h) * (1 - vin) * (1 - st) * rm; D.mix(0xcfd6d6, buik * .92); onder = stap(.1, -.25, N[:, 1] + .25 * n2); D.mix(0xd6dcda, np.maximum(vin, st) * onder * .92); D.mix(0xc8d0d0, vin * (1 - onder) * stap(.05, .5, n1 + .7 * n2) * .75)
a = np.arctan2(x / np.maximum(w, .1), -(y - c) / np.maximum(o, .1)); m = rm * stap(-1.0, .4, z) * stap(6.6, 6.2, z) * stap(1.42, 1.22, a) * (y < bek(z) - .1) * (1 - vin); D.mix(0x6d4a4c, m * stap(.35, .05, .5 + .5 * np.cos(a * 33 + .5 * ruis(P, .5))) * .75); D.mix(0x0c1216, rm * bult(y - bek(z), 0, .035) * stap(3.6, 3.9, z) * (x > .1) * (1 - vin) * .9)
kr = 0                                                                                                        # krassen en ronde littekens
for i in range(46): r_ = np.random.default_rng(100 + i); q = V(r_.uniform(.1, 1.5), r_.uniform(-1.3, 1.4), r_.uniform(-6, 6)); d = nz(r_.normal(0, 1, 3) * V(.6, .8, 1.4)); e = P - q; t = e @ d; l = r_.uniform(.25, 1.1); kr = np.maximum(kr, np.exp(-((np.linalg.norm(e - t[:, None] * d, axis=1) + .03 * ruis(P, 2)) / .012) ** 2) * stap(l, l * .6, np.abs(t)) * (.4 + .6 * r_.random()))
for i in range(60): r_ = np.random.default_rng(500 + i); z0 = r_.uniform(-6, 6); w0, u0, o0, c0 = g(z0); a0 = r_.uniform(.2, 3); q = V(np.sin(a0) * w0, c0 - np.cos(a0) * (o0 if a0 < 1.57 else u0), z0); e = np.linalg.norm(P - q, axis=1); r1 = r_.uniform(.03, .08); kr = np.maximum(kr, np.exp(-((e - r1) / .012) ** 2) * .7)
D.mix(0xaebcc2, kr * rm * .75); p = pokken(P); D.mix(0xd8d2bd, stap(1.35, 1.0, p) * .95); D.mix(0x3a3a34, stap(.45, .2, p)); D.G = np.where(p < 1.3, .25, D.G); D.mix(0x6a7f8c, rm * D.rand * .5); D.maal(1 - .4 * D.hol); D.maal(.88 + .12 * n3); D.G = np.clip(D.G + .12 * n2, .1, .9)
zr = np.sqrt((y / 1.3) ** 2 + 0 * y); D.mix(0x0a0d10, rm * bult(np.linalg.norm((P - V(1.34, -.02, 4.08)) / V(.12, .1, .13), axis=1), .9, .35) * .8); oo = D.nr == 1; D.zet(oo, 0x3a2a1e, .95); D.mix(0x050507, oo * stap(.045, .035, np.hypot(y + .025, (z - 4.10) * .8))); D.mix(0xcfd8da, oo * stap(.055, .075, np.abs(z - 4.08)) * .6)
D.bewaar('bultrug', q=82)
