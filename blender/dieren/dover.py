"""De Dover: kop, kaak, uitgemergeld lijf, zes armen, tanden en rafels. Botten zoals in src/creatures/dover.ts."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gereedschap import *
W, S = sys.argv[1], int(sys.argv[2]) if sys.argv[2:3] and sys.argv[2].isdigit() else 2048; GROF = 1.9 if 'klei' in sys.argv else 1.0
NS, SEG, UP1, UP2 = 9, 2.3, 5.4, 6.2; SHO = [(1.9, -.3, -3.2), (2.0, .9, -4.6), (1.6, -.9, -6.4)]; BJ, BS, BA = 1, 2, 2 + NS
EY = [(2.5, 1.0, 1.75, .45), (2.92, .72, .3, .36), (2.08, 1.98, .62, .30), (-2.5, 1.0, 1.75, .45), (-2.92, .72, .3, .36), (-2.08, 1.98, .62, .30), (.80, 1.98, 2.52, .40), (-.70, 2.10, 2.36, .48), (.10, 2.62, 1.72, .32)]
ER = lambda x, y, z: nz(V(x * .35, .22, 1.2)) if abs(x) < 1 else nz(V(x * .75, (y - .35) * .5, .75 + z * .45))                                       # waar een oog heen kijkt
rg = np.random.default_rng(13); spieg = lambda P: [(-x, y, z) for x, y, z in P]
def plooi(P, f, o=0): return 1 - np.abs(ruis(P, f, o))                                                     # scherpe ruggen, zachte dalen
boog = lambda a: V(np.sin(a) * 2.35, .16, .7 + np.cos(a) * 2.7)                                             # tandboog boven

# ---- kop ----
K = Vorm(False)
K.romp([[4.02, .85, .42, .12, .42], [3.3, 1.95, .95, .3, .40], [1.6, 2.62, 1.75, .45, .35], [-.6, 2.72, 2.2, .75, .3], [-2.4, 2.35, 2.2, 1.6, .15], [-3.6, 1.95, 2.0, 1.9, .0], [-4.4, 1.5, 1.6, 1.6, .0]], .1, macht=2.15)
K.bol((0, 1.35, -1.1), (1.75, 1.45, 2.0), .5); K.bol((.05, 1.52, 1.75), (1.55, .80, 1.35), .5); K.bol((0, 2.0, .9), (1.2, .62, 1.1), .5)                    # schedeldak en voorhoofd
for s, w in ((1, 0), (-1, .07)):
    q = lambda *P: [(s * x, y + w, z) for x, y, z in P]
    K.buis(q((.85, 1.02, 3.42), (1.7, 1.42, 2.72), (2.62, 1.66, 1.75), (3.08, 1.36, .4), (2.75, 1.15, -1.1)), (.14, .30, .33, .27, .12), k=.22)      # wenkbrauwboog
    K.buis(q((.9, .42, 3.65), (2.0, .38, 2.75), (2.86, .22, 1.2), (3.12, .05, -.5), (2.65, -.25, -2.2)), (.16, .25, .30, .32, .2), k=.2)         # jukbeen
    K.buis(q((2.75, 1.2, -1.1), (2.95, .5, -1.5), (2.72, -.3, -2.3)), (.22, .26, .34), k=.25); K.bol((s * 2.62, -.18, -2.55), (.5, .6, .6), .25)      # slaap en kaakgewricht
    K.buis(q((1.5, 2.15, .6), (1.75, 2.2, -.9), (1.25, 1.9, -2.6)), (.1, .2, .1), k=.35)                    # slaapkam
    for x, z in ((.32, 3.92), (.62, 3.72)): K.buis(q((x, .62, z + .2), (x * 1.25, .98, z - .25)), (.05, .11), (.05, .05), k=.07, op='-')            # neusspleten
    K.bol((s * 2.42, .72, -1.0), (.55, .5, .75), .3, op='-')                                                # ingevallen wang
K.buis([(0, 2.3, 1.1), (0, 2.62, .8), (0, 2.95, .55)], (.3, .17, .12), k=.25)                                # voet van de draad
for i in range(7): z = -.4 - i * .55; K.buis([(0, 2.35 - max(0, i - 3) * .06, z), (.03 * (-1) ** i, 2.78 - i * .03, z - .28)], (.16, .05), (.11, .03), zij=(0, 0, 1), k=.13)    # kam op de schedel
A = np.linspace(-1.5, 1.5, 25); K.buis([boog(a) + V(0, .12, 0) for a in A], .27, .23, zij=(0, 1, 0), k=.12, n=70)              # tandvlees
K.bol((0, -.35, .75), (1.95, 1.02, 2.45), .12, op='-'); K.bol((0, -.75, -1.7), (1.75, 1.0, 2.3), .2, op='-')          # verhemelte en keel
for x, y, z, r in EY: n = ER(x, y, z); K.bol(V(x, y, z) - n * r * .7, r * 1.6, .5); K.bol(V(x, y, z) + n * r * .62, r * 1.34, .10, op='-')
for x, y, z, r in EY:                                                                                       # oogleden: dikke, gebarsten randen
    n = ER(x, y, z); u = nz(np.cross(n, V(0, 0, 1))); w = np.cross(n, u); T = [V(x, y, z) + n * r * .34 + (u * np.cos(a) * 1.12 + w * np.sin(a) * 1.3) * r for a in np.linspace(0, 2 * np.pi, 13)]; K.buis(T, r * .30, r * .27, k=.09, n=26); m = V(x, y, z) + n * r * .55 + V(0, r * .92, 0); b_ = V(np.sign(x) * r * 1.35 if abs(x) > .1 else r * 1.3, 0, -.1); K.buis([m - b_ - V(0, r * .62, 0), m - b_ * .4 - V(0, r * .05, 0), m + b_ * .5 + V(0, r * .12, 0), m + b_ * 1.1 - V(0, r * .35, 0)], (r * .22, r * .40, r * .42, r * .2), k=.12)      # zwaar bovenlid, naar binnen gezakt: boos
OP = np.array([(x, y, z) for x, y, z, _ in EY], np.float32); OR = np.array([r for *_, r in EY], np.float32)
def oog(P): return np.min([np.linalg.norm(P - p, axis=1) / r for p, r in zip(OP, OR)], 0)
def rk(P, d):
    x, y, z = P.T; bin_ = stap(.35, -.1, y) * stap(2.4, 1.9, np.hypot(x / 1.0, (z - .5) / 1.35)); buiten = 1 - bin_; o = oog(P); W1 = P + .18 * np.stack([ruis(P, 1.1), ruis(P, 1.1, 9), ruis(P, 1.1, 17)], 1)
    h = .06 * (plooi(W1, (1.1, 1.2, .5)) ** 3 - .35) + .026 * (plooi(W1, (2.6, 3.4, 1.1), 4) ** 4 - .25) + .016 * wolk(P, 5.5) + .010 * ruis(P, 14); h += .035 * np.sin(o * 9.5 + 1.3 * ruis(P, 1.4)) * stap(3.1, 1.6, o) * stap(1.15, 1.5, o)          # rimpels rond de ogen
    a = np.arctan2(x, z - .7); lip = bult(y, .33, .28) * stap(1.7, 2.1, np.hypot(x, (z - .7) * .87)); h += lip * (.07 * np.abs(np.sin(a * 13)) ** .6 - .06); c1, c2 = cellen(P, 2.6); h -= .018 * stap(.10, .0, c2 - c1) * stap(.1, .7, ruis(P, .55, 31)); wr = np.maximum(0, wolk(P, .9, 40) - .28); h += .5 * wr * np.clip(ruis(P, 7, 3) + .4, 0, 1) * .5
    return h * buiten + bin_ * (.045 * np.sin(z * 9 + 2.2 * np.abs(x) + 1.2 * ruis(P, 1.2)) + .015 * wolk(P, 6))
K.rel = rk
# ---- onderkaak ----
JW = lambda v: 2.85 * np.maximum(0, 1 - v ** 3) ** .55 * (.8 + .2 * stap(0, .4, v)); JD = lambda v: 1.15 * np.sin(np.pi * np.clip(.18 + v * .78, 0, 1)) + .1
JP = lambda sd, v, k=.95: V(sd * JW(v) * k, -.15 + .35 * v * v, -3 + 7.7 * v)
v = np.r_[np.linspace(0, .9, 11), .95, .985, .999]; J = Vorm(False); R = np.stack([-3 + 7.7 * v, np.maximum(JW(v), .12), np.full(len(v), .14), np.maximum(JD(v), .12), -.15 + .35 * v * v], 1); J.romp(R, .1, macht=2.1)
R2 = R.copy(); R2[:, 1] = np.maximum(.02, R[:, 1] - .42); R2[:, 3] = np.maximum(.02, R[:, 3] - .3); R2[:, 2] = 1.2; J.romp(R2, .12, op='-', macht=2.3)
for sd in (1, -1):
    J.buis([JP(sd, q, .97) + V(0, .02, 0) for q in np.linspace(.02, .998, 16)], .22, .2, k=.1, n=60)          # rand
    J.buis([(sd * 2.3, -.45, -2.9), (sd * 2.38, -.58, -1.2), (sd * 1.9, -.88, 1.2), (sd * .8, -.56, 3.3), (0, -.35, 4.2)], (.34, .32, .28, .24, .25), k=.3)    # kaakbeen
    J.bol((sd * 2.35, -.2, -2.75), (.5, .65, .65), .25)
J.bol((0, -.45, 4.45), (.6, .5, .42), .3); J.buis([(0, -.5, -2.9), (0, -.62, -1), (0, -.55, .9), (.12, -.28, 2.2), (.2, .02, 2.95)], (1.15, 1.15, .95, .6, .22), (.35, .36, .28, .18, .1), k=.12, n=24)        # kin en tong
for i in range(9): a, l = rg.uniform(-1, 1), rg.uniform(.5, 1.6); z = 3.9 - 2.4 * abs(a) - rg.uniform(0, .5); x = a * 1.8; y0 = -1.05 + .35 * abs(a); J.buis([(x, y0 + .2, z), (x * 1.05, y0 - l * .45, z - .12), (x * 1.0, y0 - l, z - .5 * l)], (.12, .06, .015), k=.12)    # vleesdraden
def rj(P, d):
    x, y, z = P.T; v = np.clip((z + 3) / 7.7, 0, 1); w = JW(v); yy = y - (-.15 + .35 * v * v); tong = stap(1.25, .9, np.abs(x)) * stap(-1.05, -.8, y) * stap(3.2, 2.9, z) * (np.abs(x) < w - .5); bin_ = np.maximum(tong, stap(.1, -.15, np.sqrt((x / np.maximum(w - .3, .05)) ** 2 + (np.minimum(yy, 0) / np.maximum(JD(v) - .2, .05)) ** 2) - .95)); W1 = P + .16 * np.stack([ruis(P, 1.2), ruis(P, 1.2, 9), ruis(P, 1.2, 17)], 1)
    h = .055 * (plooi(W1, (1.4, 1.7, .5), 3) ** 3 - .35) + .026 * (plooi(W1, (3.2, 3.6, 1.0), 6) ** 4 - .25) + .02 * wolk(P, 5.5) + .010 * ruis(P, 14); rand = bult(yy, .08, .22); h += rand * .06 * np.abs(np.sin(v * 46)) ** .6 * (1 - tong); c1, c2 = cellen(P, 4.2); return h * (1 - bin_) + bin_ * (.03 * wolk(P, 4) + tong * (.05 * stap(.45, .1, c1) - .06 * bult(x, .06 * np.sin(z * 2), .05)))
J.rel = rj
# ---- lijf ----
PR = np.array([[-2.6, 2.2, 2.1, 1.75, .1], [-3.6, 1.95, 2.0, 1.9, .05], [-4.8, 1.75, 1.85, 1.85, 0], [-7.5, 1.35, 1.6, 1.65, 0], [-9.6, 1.15, 1.4, 1.35, 0], [-11.6, .82, 1.15, .85, .05], [-13.5, .74, 1.0, .75, .05], [-16, .62, .85, .75, 0], [-19, .36, .52, .46, 0], [-22, .16, .3, .24, 0], [-24, .04, .14, .1, 0]], np.float32)
from scipy.interpolate import PchipInterpolator as PI
g = PI(PR[::-1, 0], PR[::-1, 1:], axis=0); L = Vorm(); L.romp(PR, .1, macht=2.0); prof = lambda z: g(np.clip(z, -24, -2.6)).T
for i in range(12):
    z = -4.15 - i * .68; w, u, o, c = g(z - .2); q = .13 - .004 * i; P = [(np.sin(a) * w * 1.03, c + np.cos(a) * (u if np.cos(a) > 0 else o) * 1.03, z + .28 * np.sin(a * 1.1) - .75 * stap(.9, 2.6, a) + .75 * stap(2.0, 2.9, a)) for a in np.linspace(.12, 2.62, 11)]; L.buis(P, np.linspace(q, q * .7, 11), k=.16, n=22)          # ribben
for i in range(34): z = -3.7 - i * .6; w, u, o, c = g(np.clip(z, -23.9, -2.6)); f = max(.12, 1 - i / 36); L.buis([(0, c + u - .1, z), (0, c + u + .34 * f, z - .3 * f)], (.17 * f, .05 * f), (.12 * f, .03), zij=(0, 0, 1), k=.13 * f); L.bol((.27 * f, c + u - .06 * f, z), (.12 * f, .09 * f, .16 * f), .12 * f)      # wervels
for x, y, z in SHO: L.bol((x - .28, y, z), (.62, .6, .7), .3); L.buis([(x - .2, y, z), (x * .72, y + .75, z - .6), (.35, 1.75 - .1 * abs(z + 3), z - 1.1)], (.36, .4, .16), (.22, .2, .12), zij=(0, 0, 1), k=.28); L.buis([(x - .2, y - .1, z), (x * .75, y - .8, z - .5), (.5, -1.5, z - .7)], (.34, .3, .12), (.2, .18, .1), zij=(0, 0, 1), k=.28)      # schouders
L.buis([(.55, -.62, -11.6), (.95, -.2, -12.3), (.85, .5, -13.0), (.3, .95, -13.6)], (.12, .3, .3, .12), (.12, .2, .2, .1), zij=(0, 0, 1), k=.2)               # heup: ooit had hij benen
for i in range(5): z = -2.95 - i * .33; L.buis([(2.0 - i * .02, .85, z), (2.12 - i * .05, .1, z - .16), (1.9 - i * .05, -.75, z + .05)], .035, .10, zij=(0, 0, 1), k=.05, op='-')       # kieuwspleten
def rl(P, d):
    x, y, z = P.T; W1 = P + .15 * np.stack([ruis(P, 1.1), ruis(P, 1.1, 9), ruis(P, 1.1, 17)], 1); k = stap(-22, -14, z); buik = stap(-.3, -1.2, y)
    h = .055 * (plooi(W1, (1.2, 1.4, 1.7), 2) ** 3 - .35) + .045 * (plooi(W1, (1.6, 1.0, 3.3), 5) ** 4 - .25) + .018 * wolk(P, 5) + .009 * ruis(P, 13); h += buik * .06 * np.sin(z * 7.5 + 2.4 * ruis(P, .7)) * bult(z, -10.8, 2.8); c1, c2 = cellen(P, 2.4, 3); h -= .015 * stap(.10, 0, c2 - c1) * stap(.1, .7, ruis(P, .5, 12)); return h * (.35 + .65 * k)
L.rel = rl
# ---- arm: gestrekt langs X, elleboog op UP1, pols op UP1 + UP2 ----
tot = UP1 + UP2; Ar = Vorm(False)
Ar.buis([(-.55, 0, 0), (.6, .02, 0), (2.6, .05, 0), (4.5, 0, 0), (UP1, 0, 0)], (.40, .34, .20, .20, .26), (.42, .36, .24, .2, .26), k=.1, n=26); Ar.bol((UP1, .08, 0), (.36, .34, .30), .14); Ar.bol((UP1 - .16, .26, 0), (.2, .17, .15), .12)      # bovenarm, elleboog
Ar.buis([(.1, .22, .05), (1.8, .30, .06), (3.9, .14, .02)], (.12, .16, .05), k=.16); Ar.buis([(.1, -.2, -.05), (1.6, -.24, -.05), (4.2, -.12, 0)], (.1, .15, .05), k=.16)                            # pezige spieren
Ar.buis([(UP1, .1, .10), (UP1 + 2.6, .12, .17), (tot - .1, .05, .13)], (.19, .115, .13), k=.09, n=16); Ar.buis([(UP1, -.02, -.10), (UP1 + 2.6, -.05, -.16), (tot - .1, -.02, -.12)], (.18, .11, .13), k=.09, n=16); Ar.buis([(UP1 + .1, .02, 0), (UP1 + 1.8, .05, 0), (UP1 + 4.4, 0, 0)], (.2, .2, .06), k=.14)       # twee botten in de onderarm
Ar.bol((tot, .02, 0), (.26, .17, .25), .1); Ar.buis([(tot, 0, 0), (tot + .5, .1, .02)], (.24, .36), (.14, .12), zij=(0, 0, 1), k=.1)              # pols, handpalm
for f in range(5):
    y, sp, l = (-.35 if f == 4 else 0), (f - 1.5) * .22, (1.5 if f == 4 else 2.3 + np.sin(f * 2.1) * .45); z = .3 if f == 4 else sp * 1.1; P = np.array([(tot - .1, y * .4, z * .7), (tot + l * .33, y + .22, z * 1.7), (tot + l * .7, y + .05, z * 2.2), (tot + l, y - .42, z * 2.4)], np.float32); g_ = PI([0, .33, .7, 1], P, axis=0); q = np.linspace(0, .9, 8); Ar.buis(g_(q), np.interp(q, [0, .33, .7, .9], [.13, .088, .07, .055]), k=.05, n=16)
    for t in (.33, .7): Ar.bol(g_(t), (.115, .115, .108) if t < .5 else (.092, .09, .088), .06)
    Ar.buis([g_(.86), g_(.95), g_(1.0), g_(1.0) + V(.10, -.24, 0)], (.062, .058, .036, .008), k=.012)       # klauw
    if f < 4: Ar.buis([(tot - .6, .16, z * .4), (tot + .2, .20, z), g_(.3) + V(0, .06, 0)], .03, k=.045)         # pees
def ra(P, d):
    x, y, z = P.T; W1 = P + .06 * np.stack([ruis(P, 2.5), ruis(P, 2.5, 9), ruis(P, 2.5, 17)], 1); h = .022 * (plooi(W1, (1.1, 5, 5)) ** 3 - .35) + .012 * (plooi(W1, (3.5, 6, 6), 4) ** 4 - .2) + .006 * wolk(P, 12); e = bult(x, UP1, .5) + bult(x, tot, .35); return h + e * .016 * np.sin(x * 34 + 3 * ruis(P, 2)) + .010 * stap(tot + .3, tot + .8, x) * np.sin(x * 40)
Ar.rel = ra
# ---- tanden, flarden, slijmdraden ----
TD = []
for b, r in ((.10, .095), (-.16, .085)): t = Vorm(False); t.buis([(0, -.10, 0), (0, .25, b * .1), (0, .62, b * .45), (0, 1.0, b * 1.5)], (r * 1.15, r, r * .62, .008), (r, r * .85, r * .5, .008), k=.01, n=16); t.rel = lambda P, d: .0035 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 9 + 2 * ruis(P, 3)) * stap(.9, .4, P[:, 1]) + .003 * wolk(P, (14, 5, 14)); TD.append(t)
def flard(s):
    r = np.random.default_rng(s); f = Vorm(False); f.buis([(0, -.1, .1), (.12, .25, -.9), (.22, .5, -2.0), (.3, .55, -3.3), (.34, .45, -4.4)], (.55, .6, .5, .34, .05), (.05, .035, .028, .02, .012), zij=(0, .55, .85), k=.03, n=20)
    for i in range(3): z0 = -1.6 - i * .5; f.buis([(.15, .3 - .3 * i, z0), (.2 + .1 * i, .1 - .3 * i, z0 - 1.2), (.25, -.05 - .25 * i, z0 - 2.4)], (.2, .13, .02), (.028, .02, .012), zij=(0, .9, .4), k=.04)
    for i in range(9): z = -.7 - r.random() * 3.2; f.bol((.2, .45 + (r.random() - .5) * .9, z), (.4, .07 + r.random() * .1, .12 + r.random() * .3), .03, op='-')
    f.buis([(0, -.1, .1), (.1, .3, -1.3), (.24, .62, -2.6), (.34, .5, -4.3)], (.075, .055, .035, .012), k=.05); f.rel = lambda P, d: .012 * np.sin(P[:, 2] * 5 - P[:, 1] * 9 + 2 * ruis(P, 1.5)) + .008 * wolk(P, 5); return f
sl = Vorm(False); sl.buis([(0, .5, 0), (0, .3, .02), (0, 0, .03), (0, -.3, .02), (0, -.5, 0)], (.30, .12, .06, .13, .32), (.07, .05, .045, .05, .07), zij=(0, 0, 1), k=.03, n=20); sl.rel = lambda P, d: .012 * wolk(P, (9, 3, 9))

VK, VJ, VL, VA, *VT, VF0, VF1, VS = netten(W, 'dover', lambda: [net(K, .026 * GROF), net(J, .026 * GROF), net(L, .03 * GROF), net(Ar, .017 * GROF)] + [net(t, .012, True, 30) for t in TD] + [net(flard(i), .017) for i in (3, 8)] + [net(sl, .015)]); VF = [VF0, VF1]
if 'klei' in sys.argv:
    t = lambda N, f: (f(N[0]).astype(np.float32), N[1]); arm = [t(VA, lambda v, x=x, y=y, z=z: v @ np.array([[.35, .25, -.9], [.6, .55, .4], [.7, -.8, 0]], np.float32).T * .9 + V(x, y, z)) for x, y, z in SHO[:1]]; hoek = lambda v: V(0, -.1, -2.6) + (v - V(0, -.1, -2.6)) @ np.array([[1, 0, 0], [0, .92, .39], [0, -.39, .92]], np.float32)
    klei([VK, t(VJ, hoek), VL, *([t(VA, lambda v: v * V(1, 1, 1) + V(*SHO[0]))] if 0 else [])], W + '/klei1.png', [((0, .1, .5), (7.5, 3.0, 9.5), 38), ((0, 0, .5), (1.5, 1.6, 13), 36), ((0, .2, 0), (13, 2.5, 1), 40), ((0, 0, -8), (17, 4, -6), 58)], (780, 560))
    klei([VA, *[(v + V(5, 2 + i, 0), f) for i, (v, f) in enumerate(VT)], *[(v + V(9 + 2 * i, 3.5, 2), f) for i, (v, f) in enumerate(VF)], (VS[0] + V(3, 2, 0), VS[1])], W + '/klei2.png', [((6, 1, 0), (6, 3, 14), 50), ((12.8, 0, 0), (14, 3, 4), 40), ((5.4, .8, 0), (5.4, 2, 6), 45), ((10, 3.5, 0), (13, 5, 5), 45)]); sys.exit()
vast = lambda b: (lambda q: (np.tile([b, 0, 0, 0], (len(q), 1)), np.tile([1., 0, 0, 0], (len(q), 1))))
def huid(q):
    z = q[:, 2]; x = np.clip((-3.2 - z) / SEG, 0, NS - 1.001); i = np.floor(x).astype(int); f = x - i; v = z > -3.2; k = np.stack([np.where(v, 0, BS + i), np.where(v, BS, BS + i + 1), 0 * i, 0 * i], 1); w = np.where(v, stap(-1.8, -3.2, z) * .5, f); return k, np.stack([1 - w, w, 0 * w, 0 * w], 1)
# de kop zelf draait mee met bot 0; het lijf begint onder de schedelrand
def nek(q): k, w = huid(q); z = q[:, 2]; return k, w
arm_k = []; b = BA
for k in range(3):
    f = 1 - k * .08; X, Y, Z = SHO[k]
    for s in (1, -1):
        def fn(P, s=s, f=f, X=X, Y=Y, Z=Z): return V(s, 1, 1) * (P * f + V(X, Y, Z))
        def bot(q, b=b, f=f, X=X): d = (np.abs(q[:, 0]) - X) / f; a = np.clip((d - UP1 + .4) / .8, 0, 1); h = stap(tot - .3, tot, d); return np.tile([b, b + 1, b + 2, 0], (len(q), 1)), np.stack([1 - a, a * (1 - h), a * h, 0 * a], 1)
        arm_k.append((fn, s < 0, bot)); b += 3
def tand(a, d, l, dik, bot):
    d = nz(V(*d)); u = nz(np.cross(d, V(0, 0, 1))); w = np.cross(u, d); M = np.stack([u * dik, d * l, w * dik]).astype(np.float32); return (lambda P: P @ M + a, np.linalg.det(M) < 0, vast(bot))
TK = [[], []]; r = rg.random
for i in range(32): a = -1.44 + 2.88 * i / 31 + (r() - .5) * .06; l = .5 + r() ** 2.2 * 1.75; TK[i % 2].append(tand(boog(a) + V(0, .02, 0), (np.sin(a) * (r() - .4) * .5, -1, (r() - .35) * .5), l, .62 + .42 * l, 0))
for i in range(30): sd = 1 if i % 2 else -1; q = .33 + .655 * i / 29; l = .5 + r() ** 1.9 * 1.9; TK[(i // 2) % 2].append(tand(JP(sd, q) + V(0, .05, 0), (sd * (r() - .2) * .4, 1, (r() - .3) * .6), l, .66 + .42 * l, BJ))
FK = [[], []]
for k in range(9):
    z = -4 - k * 2.0; e = .8 + .28 * np.sin(k * 2.3)
    for s in (1, -1):
        c = float(g(max(z, -23.9))[1])
        def fn(P, s=s, z=z, e=e, c=c, a=.25 + .35 * (k % 3)): x = P[:, 0] + .4 * a * np.maximum(-P[:, 2], 0); return np.stack([s * (x * e + .22), P[:, 1] * e + c * .86, P[:, 2] * e + z], 1).astype(np.float32)
        FK[k % 2].append((fn, s < 0, lambda q, z=z: (lambda a: (np.tile(a[0], (len(q), 1)), np.tile(a[1], (len(q), 1))))(huid(np.array([[0, 0, z]], np.float32)))))
SK = []
for s in (1, -1):
    for x, z, l, o in ((2.55, -1.75, .62, 0), (2.62, -1.1, .74, .02), (2.6, -.45, .8, -.02), (2.52, .2, .84, .03)):
        def fn(P, s=s, x=x, z=z, l=l, o=o): return np.stack([s * (x + P[:, 0] + .10 * (P[:, 1] + .5)), P[:, 1] * l - .02, P[:, 2] + z + o * P[:, 1] * 6], 1).astype(np.float32)
        SK.append((fn, s < 0, lambda q, l=l: (lambda t: (np.tile([BJ, 0, 0, 0], (len(q), 1)), np.stack([1 - t, t, 0 * t, 0 * t], 1)))(np.clip((q[:, 1] + .02) / l + .5, 0, 1))))
def lap_kop(C, N): x, y, z = C.T; bin_ = (y < .5) & (N[:, 1] < -.25) & (np.hypot(x, (z - .4) / 1.3) < 2.15) & (z > -4); return np.where(bin_, 9, np.where(z < -4.3, 8, (x > 0).astype(int) + 2 * (N[:, 1] < -.55)))
def lap_kaak(C, N): x, y, z = C.T; v = np.clip((z + 3) / 7.7, 0, 1); bin_ = (N[:, 1] > .05) & (np.abs(x) < JW(v) - .1); return np.where(bin_, 5, (x > 0).astype(int))
delen = [Deel('kop', VK, 7000, lap_kop, maat=1.25, bot=vast(0)), Deel('kaak', VJ, 4200, lap_kaak, bot=vast(BJ)), Deel('lijf', VL, 3400, lambda C, N: np.digitize(-C[:, 2], [7, 12, 17, 21]), half=True, bot=nek), Deel('arm', VA, 2300, lambda C, N: (N[:, 1] > 0) * 1 + 2 * np.digitize(C[:, 0], [3, 6, 9, 12]), maat=1.7, kopie=arm_k),
         *[Deel(f'tand{i}', VT[i], 46, lambda C, N: (N[:, 0] > 0) * 1, maat=2.2, kopie=TK[i]) for i in (0, 1)], *[Deel(f'flard{i}', VF[i], 130, lambda C, N: (N[:, 0] > 0) * 1 + 2 * np.digitize(-C[:, 2], [2.2]), maat=.8, kopie=FK[i], dun=True) for i in (0, 1)], Deel('slijm', VS, 90, lambda C, N: (N[:, 0] > 0) * 1, maat=1.2, kopie=SK, dun=True)]
if 'verf' not in sys.argv: begin(); lo, R, NR = bak(delen, W, S, kooi=.09, ao=1.2, stralen=24); uitvoer('dover', delen, lo, W); np.savez(W + '/dover-bak.npz', NR=NR, **R)
# ---- verf: verdronken en bleek om de kop, zwart lijf, nat rood in de bek, en onder de buikhuid alles wat hij heeft ingeslikt ----
b = np.load(W + '/dover-bak.npz'); D = Doek({k: b[k] for k in b.files if k != 'NR'}, b['NR'].copy()); P, N = D.P, D.N; x, y, z = P.T; ax = np.abs(x); nr = D.nr; kop, kaak, lijf, arm, tand, flar, slij = nr == 0, nr == 1, nr == 2, nr == 3, (nr == 4) | (nr == 5), (nr == 6) | (nr == 7), nr == 8
n1, n2, n3 = wolk(P, .8), wolk(P, 3, 5), wolk(P, 11, 9); D.zet(nr >= 0, 0x15161f, .5); D.mix(0x34313d, stap(-.3, .7, n1 + .4 * n2)); D.mix(0x231a2c, stap(.1, .7, wolk(P, 1.4, 20)) * .7)
o = np.where(kop, oog(P), 9.); vel = 0x8f8a84; voor = stap(-4.2, .6, z)
D.mix(vel, (kop | kaak) * voor * np.clip(.62 + .22 * D.rand - .45 * D.hol + .30 * n2 + .20 * N[:, 1], 0, 1) * np.where(kaak, stap(-1.5, -.2, y) * .9, 1)); D.mix(0xb8ae9c, kop * voor * stap(.35, .95, D.rand + .3 * n2) * .45)
D.mix(vel, lijf * np.clip(.12 + .6 * D.rand + .25 * n2 - .4 * D.hol, 0, 1) * .55); D.mix(0xa79c86, lijf * stap(.10, .42, y - (g(np.clip(z, -23.9, -2.6))[:, 1] + .02)) * .9)
t = stap(3, tot + 1.5, x); D.mix(vel, arm * np.clip(.10 + .55 * D.rand + .25 * n2 + .5 * t, 0, 1) * (.35 + .5 * t)); D.mix(0x5a2226, arm * (bult(x, tot + .75, .12) + bult(x, tot + 1.55, .14) + .5 * bult(x, UP1, .3)) * .45 * np.clip(.6 + n2, 0, 1)); D.mix(0x1a1412, arm * stap(tot + 1.95, tot + 2.2, x) * .85); D.G[arm & (x > tot + 2)] = .75
ad = plooi(P + .25 * np.stack([ruis(P, 1.6), ruis(P, 1.6, 9), ruis(P, 1.6, 17)], 1), (1.3, 1.5, .9), 3); ad2 = plooi(P + .12 * np.stack([ruis(P, 3), ruis(P, 3, 9), ruis(P, 3, 17)], 1), (3, 3.2, 2.2), 8); D.mix(0x4a1d3c, (kop | kaak | lijf | flar) * stap(.93, .985, ad) * .6); D.mix(0x3a2348, (kop | kaak | lijf | arm | flar) * stap(.95, .99, ad2) * .5)
# ogen: rauwe randen, zwarte kassen
D.mix(0x5e1a1c, stap(1.95, 1.35, o) * .75); D.mix(0x020204, stap(1.16, .98, o)); D.G = np.where(o < 1.6, .85, D.G); D.mix(0x0c0a10, kop * bult(o, 2.15, .3) * .45)
# bek: tandvlees, verhemelte, tong
q = np.hypot(x, (z - .7) * .87); lip = bult(y, .22, .22) * stap(1.75, 2.15, q) * (z > -1.6) * kop; bin_ = kop * stap(.75, .45, y) * stap(2.25, 2.0, np.hypot(x, (z - .5) / 1.3)) * (N[:, 1] < .3) * (z > -4); nat = np.maximum(lip * .8, bin_)
v = np.clip((z + 3) / 7.7, 0, 1); w = JW(v); yy = y - (-.15 + .35 * v * v); rnd = kaak * bult(yy, .06, .17); bk = kaak * stap(.1, -.12, np.sqrt((x / np.maximum(w - .28, .05)) ** 2 + (np.minimum(yy, 0) / np.maximum(JD(v) - .2, .05)) ** 2) - .95); tg = kaak * stap(1.3, 1.1, ax) * stap(-1.0, -.85, y) * (N[:, 1] > -.2) * (ax < w - .45) * (z < 3.1)
nat = np.maximum(nat, np.maximum(rnd * .8, bk)); D.mix(0x5c1a20, nat); D.mix(0x9a4a48, nat * stap(.2, .8, D.rand + .4 * n2) * .5); D.mix(0x120408, bin_ * stap(.8, -2.2, z)); D.mix(0x14060a, bk * stap(.5, -2.5, z) * .8); D.mix(0x7d3a42, tg * .85); D.mix(0x2a1018, tg * (stap(.1, .5, wolk(P, 2.4, 3)) * .8 + bult(x, 0, .05) * .5)); D.G = np.where(nat > .4, .86, D.G)
# tanden: ivoor met een bruine voet
D.zet(tand, 0xd9cfb2, .78); D.mix(0x6a4a30, tand * stap(.34, .0, y + .1 * n2)); D.mix(0x4a1418, tand * stap(.05, -.06, y)); D.mix(0xf4efe0, tand * stap(.6, 1, y) * .6); D.mix(0x7a6440, tand * stap(.55, .9, plooi(P, (16, 2, 16))) * .35)
D.zet(flar, 0x1b1822, .42); D.mix(0x4a3550, flar * stap(-.2, .7, n2)); D.mix(0x8a7a88, flar * stap(.2, .7, D.rand) * .5); D.mix(0x4a1d3c, flar * stap(.9, .98, ad2) * .8); D.zet(slij, 0x6a2428, .9); D.mix(0xa86660, slij * stap(-.2, .7, wolk(P, (12, 3, 12))))
D.maal(1 - .38 * D.hol, ~tand); D.maal(.86 + .28 * (n3 * .5 + .5)); D.G = np.clip(D.G + .14 * n2 + .12 * D.rand - .1 * D.hol, .1, 1)
# ingeslikt licht, diep onder de buikhuid tussen de ribben
rl_ = np.random.default_rng(21); KL = [0xffb35c, 0x7fe8ff, 0xff8fc0, 0x9dff9a, 0xc9a0ff, 0xffe06a]; Bz = lijf * stap(-3.6, -5, z) * stap(-13.5, -10.5, z) * stap(.75, -.3, y)
for i in range(130): zz = -4.3 - rl_.random() * 8.2; w_, u_, o_, c_ = g(zz); a = np.pi * (.52 + .48 * rl_.random() ** .8); c = V(np.sin(a) * w_, c_ + np.cos(a) * o_, zz); r = .045 + .09 * rl_.random() ** 2; d2 = ((P - c) ** 2).sum(1) / r ** 2; k = np.exp(-d2) * Bz; h = np.exp(-d2 / 9) * Bz; D.mix(KL[i % 6], np.clip(k * 1.5 + h * .35, 0, 1)); D.L = np.maximum(D.L, np.clip(k * .55 + h * .07, 0, .6))
D.bewaar('dover', q=80, diep=.55); zeg('klaar')
