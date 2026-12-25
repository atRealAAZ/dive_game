"""Stap 2 (Blender): uitrusting bouwen, lichte versie maken, details bakken, skelet en gewichten, uitvoer.
Elk onderdeel wordt twee keer gemaakt: fijn (om te bakken) en licht (voor de game). Gebruik: python bouw.py <werkmap> [grootte]"""
import sys, os, json, numpy as np, bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
W, SIZE = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2048
V = lambda *a: np.array(a, float); nz = lambda v: v / (np.linalg.norm(v) + 1e-12)
MATS = ['pak', 'fles', 'rubber', 'staal', 'stof', 'band', 'slang', 'glas', 'warm', 'vin', 'lampglas', 'kunststof', 'siliconen', 'scherm', 'voetstuk']; MI = {n: i for i, n in enumerate(MATS)}
B = [('hips', -1, (0, 0, -.08)), ('spine', 0, (0, 0, .14)), ('chest', 1, (0, .01, .38)), ('head', 2, (0, .03, .63)), ('armL', 2, (.19, .01, .5)), ('foreL', 4, (.33, -.04, .24)), ('armR', 2, (-.19, .01, .5)), ('foreR', 6, (-.33, -.04, .24)),
     ('thighL', 0, (.1, 0, -.14)), ('shinL', 8, (.115, .005, -.58)), ('footL', 9, (.12, 0, -1.0)), ('finL', 10, (.125, 0, -1.32)), ('tipL', 11, (.13, 0, -1.58)), ('thighR', 0, (-.1, 0, -.14)), ('shinR', 13, (-.115, .005, -.58)), ('footR', 14, (-.12, 0, -1.0)),
     ('finR', 15, (-.125, 0, -1.32)), ('tipR', 16, (-.13, 0, -1.58)), ('handL', 5, (.315, -.062, -.012)), ('handR', 7, (-.315, -.062, -.012))]
ID = {b[0]: i for i, b in enumerate(B)}
parts = []                                                       # naam, materiaal, gewicht, gloed, (fijn), (licht)
d = np.load(W + '/lichaam.npz'); bvh = BVHTree.FromPolygons(d['gv'].tolist(), d['gf'].tolist())
def near(p): l, n, *_ = bvh.find_nearest(Vector(p)); return V(*l), V(*n)

# ---- bouwstenen ----
def loft(R, caps=True, uv=None):
    """Ringen [n][m][3] naar vlakken met een eigen, uitgerolde textuurindeling."""
    R = np.asarray(R, float); n, m = R.shape[:2]; v = R.reshape(-1, 3).tolist(); f, t = [], []; step = np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1); L = np.concatenate([[0], np.cumsum(step)]); C = np.linalg.norm(R - np.roll(R, -1, 1), axis=2).sum(1).max()
    for i in range(n - 1):
        for j in range(m): k = (j + 1) % m; f.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j)); t.append([(j / m * C, L[i]), ((j + 1) / m * C, L[i]), ((j + 1) / m * C, L[i + 1]), (j / m * C, L[i + 1])])
    if caps:
        for i, o in ((0, -1), (n - 1, 1)):
            c = R[i].mean(0); r = np.linalg.norm(R[i] - c, axis=1).mean()
            if r < 1e-4: continue
            q = len(v); v.append(c.tolist()); ex = nz(R[i][0] - c); nn = nz(np.cross(ex, R[i][m // 4] - c)); ey = np.cross(nn, ex); pl = lambda p: (float((p - c) @ ex) + (3 + o) * .2, float((p - c) @ ey) - .3)
            for j in range(m): a, b = i * m + j, i * m + (j + 1) % m; tri = (q, b, a) if o < 0 else (q, a, b); f.append(tri); t.append([pl(np.array(v[s])) for s in tri])
    return v, f, t
def frame(ax, up=(0, 1, 0)): ax = nz(V(*ax)); u = V(*up) - ax * np.dot(up, ax); u = nz(u) if np.linalg.norm(u) > .01 else nz(np.cross(ax, V(1, 0, 0))); return np.cross(u, ax), u, ax
def rond(P, it):
    for _ in range(it): P = np.concatenate([P[:1], np.stack([P[:-1] * .82 + P[1:] * .18, P[:-1] * .18 + P[1:] * .82], 1).reshape(-1, P.shape[1]), P[-1:]])
    return P
def lathe(c, ax, prof, seg=20, up=(0, 1, 0), sq=(1, 1), n=2.0, kerf=None):
    """Draaivorm: prof = [(straal, hoogte)]; n > 2 maakt de doorsnede vierkanter; kerf = (aantal, diepte) voor grip."""
    c = V(*c); X, Y, Z = frame(ax, up)
    def mk(hi):
        p = rond(np.array(prof, float), 2) if hi else np.array(prof, float); s = seg * (4 if hi else 1); a = np.arange(s) / s * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); e = 2 / n; k = np.stack([np.sign(ca) * np.abs(ca) ** e * sq[0], np.sign(sa) * np.abs(sa) ** e * sq[1]], 1); g = 1 - kerf[1] * (.5 + .5 * np.sign(np.sin(a * kerf[0]))) if hi and kerf else 1
        return loft([c + Z * h + max(r, 6e-4) * (np.outer(k[:, 0] * g, X) + np.outer(k[:, 1] * g, Y)) for r, h in p])
    return mk
def spline(P, n):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for t in np.linspace(0, len(P) - 1, n): i = min(int(t), len(P) - 2); u = t - i; a, b, c, e = Q[i:i + 4]; o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u ** 3))
    return np.array(o)
def tube(P, r, n=16, seg=8, sq=(1, 1), up=(0, 1, 0), closed=False, rib=0):
    def mk(hi):
        N = n * (5 if hi else 1); p = spline(P, N); T = np.gradient(p, axis=0); u = V(*up); R = []; s = seg * (3 if hi else 1); a = np.arange(s) / s * 2 * np.pi; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        for i in range(N): X, Y, Z = frame(T[i], u); u = Y; rr = r(i / (N - 1)) if callable(r) else r; rr *= 1 + (rib * np.sign(np.sin(L[i] * 2 * np.pi / .012)) if hi and rib else 0); R.append(p[i] + rr * (np.outer(np.cos(a) * sq[0], X) + np.outer(np.sin(a) * sq[1], Y)))
        return loft(R)
    return mk
def strap(P, w, t, n=24, off=0.0, ring=False):
    """Band die de vorm van het lichaam volgt."""
    def mk(hi):
        N = n * (4 if hi else 1); pr = np.array([(-1, -.6), (-1, .7), (-.86, 1), (0, 1.0), (.86, 1), (1, .7), (1, -.6), (0, -.8)]); pr = np.vstack([rond(pr[:7], 1), pr[7:]]) if hi else pr; p = spline(P, N); p = np.array([near(q)[0] for q in p]); p = p if not hi else p; T = np.gradient(p, axis=0); R = []
        for i in range(N):
            _, nn = near(p[i]); S = nz(np.cross(nn, T[i])); row = []
            for x, h in pr: q, m = near(p[i] + S * x * w); row.append(q + nz(m + nn * .6) * (off + h * t))
            R.append(row)
        return loft(np.array(R)[:, ::-1])
    return mk
def add(n, m, mk, w, glow=0.0, k=1.0): parts.append(dict(n=n, m=m, w=w, g=glow, hi=mk(True), lo=mk(False), k=k))
def spiegel(mk):
    def g(hi): v, f, t = mk(hi); return [(-x, y, z) for x, y, z in v], [tuple(q[::-1]) for q in f], [q[::-1] for q in t]
    return g
def twee(n, m, mk, w, **k): add(n + 'L', m, mk, w, **k); add(n + 'R', m, spiegel(mk), w if not isinstance(w, str) else w[:-1] + 'R' if w in ID and w[-1] == 'L' else w, **k)

# ---- flessen, vest en harnas ----
TX, TY = .068, .188
twee('fles', 'fles', lathe((TX, TY, 0), (0, 0, 1), [(.0, .012), (.045, .010), (.0605, .022), (.0605, .395), (.056, .425), (.040, .450), (.020, .462), (.019, .474), (.0, .474)], 24), 'chest')
twee('schoen', 'rubber', lathe((TX, TY, 0), (0, 0, 1), [(.0, .0), (.056, .0), (.0655, .010), (.0655, .062), (.0635, .066), (.0600, .066)], 24, kerf=(18, .025)), 'chest')
twee('kraan', 'staal', lathe((TX, TY, 0), (0, 0, 1), [(.0, .468), (.0155, .468), (.0155, .500), (.012, .512), (.0, .513)], 12), 'chest')
twee('knop', 'rubber', lathe((TX, TY, .492), (1, .25, 0), [(.0, .012), (.007, .012), (.008, .030), (.017, .032), (.0175, .056), (.012, .060), (.0, .060)], 14, kerf=(8, .16)), 'chest')
twee('trap1', 'staal', lathe((TX, TY - .006, .497), (0, 1, 0), [(.0, .010), (.017, .010), (.021, .014), (.021, .032), (.015, .040), (.015, .052), (.0, .053)], 14), 'chest')
add('brug', 'staal', tube([(-TX, TY, .490), (TX, TY, .490)], .0085, 3, 10), 'chest'); add('brugknop', 'rubber', lathe((0, TY, .490), (0, 1, 0), [(.0, .0), (.007, .0), (.007, .014), (.016, .016), (.016, .034), (.0, .036)], 12, kerf=(8, .16)), 'chest')
def stadion(z, r, h, t):
    def mk(hi):
        s = 48 if hi else 12; a = np.linspace(-np.pi / 2, np.pi / 2, s); e = np.concatenate([np.stack([TX + np.cos(a), np.sin(a)], 1), np.stack([-TX - np.cos(a), -np.sin(a)], 1)]); c = np.concatenate([np.stack([np.full(s, TX), np.zeros(s)], 1), np.stack([np.full(s, -TX), np.zeros(s)], 1)]); d_ = e - c; R = []
        for rr, zz in [(r - .002, -h), (r + t, -h), (r + t, h), (r - .002, h)] if not hi else [(r - .002, -h), (r + t * .6, -h), (r + t, -h * .85), (r + t * .85, 0), (r + t, h * .85), (r + t * .6, h), (r - .002, h)]: q = c + d_ * rr; R.append(np.stack([q[:, 0], TY + q[:, 1], np.full(len(q), z + zz)], 1))
        return loft(R, caps=False)
    return mk
for i, z in enumerate((.135, .325)): add(f'spanband{i}', 'staal', stadion(z, .0605, .013, .0026), 'chest'); add(f'gesp{i}', 'staal', lathe((0, TY + .055, z), (0, 1, 0), [(.0, .0), (.021, .0), (.021, .010), (.017, .013), (.0, .013)], 12, sq=(1, .62), n=5, up=(0, 0, 1)), 'chest')
add('tussenstuk', 'kunststof', lathe((0, .155, .04), (0, 0, 1), [(.0, .0), (.052, .0), (.060, .02), (.060, .37), (.045, .41), (.0, .41)], 16, sq=(1, .42), n=4), 'chest')
wing = [(-.098, .128, .035), (-.128, .130, .12), (-.140, .134, .24), (-.132, .137, .36), (-.092, .140, .455), (0, .142, .492), (.092, .140, .455), (.132, .137, .36), (.140, .134, .24), (.128, .130, .12), (.098, .128, .035)]
def vleugel(hi):
    n, s = (260, 48) if hi else (44, 12); p = spline(wing, n); T = np.gradient(p, axis=0); a = np.arange(s) / s * 2 * np.pi; R = []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); rg = np.random.default_rng(3); ph = np.interp(L, np.linspace(0, L[-1], 30), rg.random(30) * 2)
    for i in range(n):
        u = i / (n - 1); e = np.sqrt(max(0, 1 - abs(u * 2 - 1) ** 14)) * .97 + .03; X, Y, Z = frame(T[i], (0, 1, 0)); w = 1 + (.045 * np.cos(L[i] * 2 * np.pi / .038 + ph[i] * 3) * (1 - np.abs(np.sin(a)) ** 3) + .02 * np.cos(L[i] * 260 + 5 * np.sin(a * 2)) if hi else 0); pip = .05 * np.exp(-((np.cos(a) + 1) / .02) ** 2) * hi + .05 * np.exp(-((np.cos(a) - 1) / .02) ** 2) * hi
        R.append(p[i] + e * (np.outer(np.cos(a) * .046 * (w + pip), X) + np.outer(np.sin(a) * .024 * w, Y)))
    return loft(R)
add('vleugel', 'stof', vleugel, lambda P: [('chest', 'spine', np.clip((.22 - p[2]) / .3, 0, .55)) for p in P])
twee('schouderband', 'band', strap([(.085, .12, .30), (.090, .11, .42), (.096, .085, .535), (.104, .030, .600), (.106, -.06, .540), (.104, -.12, .44), (.108, -.12, .32), (.122, -.11, .20), (.132, -.09, .085)], .021, .0042, 34, .002), 'near')
taille = [(0, .13, .045), (.10, .11, .045), (.16, .03, .045), (.13, -.08, .045), (.05, -.13, .045), (0, -.13, .045), (-.05, -.13, .045), (-.13, -.08, .045), (-.16, .03, .045), (-.10, .11, .045), (0, .13, .045)]
add('riem', 'band', strap(taille, .024, .0046, 44, .0015), 'near')
def op(p, h=0): l, n = near(p); return l + n * h, n
c, n = op((0, -.2, .045), .004); add('gordelgesp', 'staal', lathe(c, n, [(.0, -.004), (.030, -.004), (.030, .006), (.025, .0095), (.0, .0095)], 12, sq=(1, .9), n=6, up=(0, 0, 1)), 'near')
for i, (x, y) in enumerate(((.112, -.085), (.150, -.02))): c, n = op((x, y, .045), .003); twee(f'lood{i}', 'rubber', lathe(c, n, [(.0, -.004), (.029, -.004), (.030, .016), (.024, .022), (.0, .022)], 12, sq=(.72, 1.15), n=5, up=(0, 0, 1)), 'near')
c, n = op((.105, -.2, .40), .005); twee('dring', 'staal', lambda hi, c=c, n=n: (lambda q: tube(q, .0026, 14, 6, up=n)(hi))([c + n * .004 + nz(np.cross(n, V(0, 0, 1))) * .019 * np.cos(a) + V(0, 0, 1) * .019 * np.sin(a) for a in np.linspace(0, 2 * np.pi, 13)]), 'near')
# ---- hoofd: masker, automaat, lamp ----
A = np.radians(15); HF, HU, HC = V(0, -np.sin(A), np.cos(A)), V(0, np.cos(A), np.sin(A)), V(0, .046, .765); hd = lambda x, f, u: HC + HF * f + HU * u + V(x, 0, 0)
def mring(s, f, k=1.0, grip=False, n=64):
    a = np.arange(n) / n * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); x = .070 * s * np.sign(ca) * np.abs(ca) ** .72; u = np.where(sa > 0, .036, .046) * s * np.sign(sa) * np.abs(sa) ** .8; u += np.where(sa < 0, .017 * (1 - np.exp(-(x / .026) ** 2)), 0) * k; bol = f - 3.6 * x ** 2
    P = np.array([hd(x[i], bol[i], u[i] + .014) for i in range(n)])
    if grip: P = np.array([near(p)[0] - near(p)[1] * .002 for p in P])
    return P
def masker(rs, plat=False):
    def mk(hi):
        n = 128 if hi else 32; q = np.array(rs, float); q = rond(q, 2) if hi else q; v, f, t = loft([mring(s, f, grip=False, n=n) for s, f in q]); return v, f, [[(v[i][0], float((np.array(v[i]) - HC) @ HU)) for i in p] for p in f] if plat else t
    return mk
def rok(hi): n = 128 if hi else 32; a, b = mring(1.0, .075, grip=True, n=n), mring(.99, .110, n=n); return loft([a * (1 - t) + b * t + np.outer(np.full(n, np.sin(np.pi * t) * .003), HF) for t in np.linspace(0, 1, 9 if hi else 4)], caps=False)
add('rok', 'siliconen', rok, 'head'); add('montuur', 'kunststof', masker([(.96, .100), (1.045, .101), (1.055, .112), (1.0, .121), (.90, .121), (.89, .116)]), 'head'); add('lens', 'glas', masker([(.90, .112), (.90, .1175), (.60, .1185), (.30, .119), (.012, .119)], True), 'head', glow=.10)
add('maskerband', 'siliconen', lambda hi: (lambda P: strap(P, .0115, .0028, 30, .001)(hi))([hd(.074, .055, .016), hd(.088, .02, .018), hd(.088, -.05, .022), hd(.05, -.11, .024), hd(0, -.13, .024), hd(-.05, -.11, .024), hd(-.088, -.05, .022), hd(-.088, .02, .018), hd(-.074, .055, .016)]), 'head')
twee('scharnier', 'warm', lathe(hd(.074, .078, .016), (.9, 0, .45), [(.0, -.006), (.012, -.006), (.012, .004), (.009, .007), (.0, .007)], 10, n=4), 'head')
RM = hd(0, .118, -.062); add('automaat', 'kunststof', lathe(RM - HF * .012, HF, [(.0, -.030), (.022, -.030), (.030, -.012), (.0355, .002), (.0355, .014), (.031, .021), (.027, .0225), (.026, .0195), (.0, .0215)], 24), 'head'); add('automaatring', 'warm', lathe(RM - HF * .012, HF, [(.0355, .003), (.0372, .004), (.0372, .010), (.0355, .011)], 24), 'head')
add('uitlaat', 'rubber', lathe(RM - HF * .010 - HU * .030, (1, 0, 0), [(.0, -.047), (.012, -.047), (.0135, -.030), (.0145, 0), (.0135, .030), (.012, .047), (.0, .047)], 10, sq=(1, .8)), 'head'); add('mondstuk', 'siliconen', tube([RM - HF * .030, RM - HF * .062], .017, 3, 10, (1, .7)), 'head')
LP = V(.103, .122, .735)
add('lamp', 'kunststof', lathe(LP, (0, 0, 1), [(.0, .0), (.016, .0), (.019, .008), (.019, .090), (.026, .105), (.029, .112), (.029, .140), (.0255, .141), (.0245, .134)], 18, kerf=(12, .05)), 'head'); add('lampring', 'warm', lathe(LP, (0, 0, 1), [(.0285, .114), (.0310, .116), (.0310, .124), (.0285, .126)], 18), 'head'); add('lampglas', 'lampglas', lathe(LP, (0, 0, 1), [(.0255, .132), (.0245, .136), (.014, .139), (.0, .140)], 18), 'head', glow=1.6)
add('lampvoet', 'kunststof', tube([(.062, .094, .775), (.084, .108, .775), (.098, .118, .775)], .010, 4, 8, (1.5, .7), (0, 0, 1)), 'head')
# ---- slangen ----
sl = lambda P: [('chest', 'head', t) for t in np.clip((np.array(P)[:, 2] - .54) / .16, 0, 1)]
add('slangR', 'slang', tube([(-TX - .018, TY + .02, .500), (-.125, .185, .535), (-.170, .120, .590), (-.178, .035, .665), (-.140, -.010, .760), RM + V(-.075, .004, -.008), RM + V(-.034, 0, -.012)], .0068, 34, 8, rib=.05), sl)
add('slangL', 'slang', tube([(TX + .016, TY + .02, .505), (.120, .190, .540), (.150, .110, .585), (.140, .020, .600), (.128, -.075, .560), (.122, -.128, .470), (.118, -.138, .380)], .0062, 32, 8, rib=.05), 'chest')
add('inflator', 'kunststof', lathe((.118, -.140, .385), (0, -.05, -1), [(.0, -.01), (.011, -.01), (.013, .0), (.013, .050), (.009, .056), (.0, .056)], 10), 'chest')
add('slangM', 'slang', tube([(TX + .012, TY + .03, .488), (.135, .200, .455), (.176, .160, .36), (.186, .080, .24), (.178, .020, .13), (.176, -.010, .060)], .0055, 26, 8, rib=.05), lambda P: [('spine', 'chest', t) for t in np.clip((np.array(P)[:, 2] - .08) / .25, 0, 1)])
add('meter', 'rubber', lathe((.180, -.018, .034), (1, -.15, 0), [(.0, -.008), (.022, -.008), (.024, .004), (.021, .012), (.0, .012)], 14, sq=(1, 1.35), up=(0, 0, 1)), 'spine')
# ---- pols, kuit ----
WR, EL = V(.315, -.062, -.012), V(.330, -.040, .240); ar = lambda t: EL + (WR - EL) * t
c, n = op(ar(.70) + V(.10, .05, 0), .0); add('computerband', 'band', lambda hi: (lambda P: strap(P, .012, .0026, 18, .001)(hi))([ar(.70) + V(np.cos(a), np.sin(a), 0) * .08 for a in np.linspace(0, 2 * np.pi, 13)]), 'foreL'); add('computer', 'kunststof', lathe(c, n, [(.0, -.003), (.026, -.003), (.027, .008), (.023, .0135), (.0215, .012), (.0, .012)], 16, up=(0, 0, 1), n=3.2), 'foreL'); add('schermpje', 'scherm', lathe(c, n, [(.0215, .0118), (.0205, .0126), (.0, .0128)], 16, up=(0, 0, 1), n=3.2), 'foreL', glow=.5)
KB = [(-.114 + np.cos(a) * .1, .01 + np.sin(a) * .1) for a in np.linspace(0, 2 * np.pi, 13)]
for i, z in enumerate((-.715, -.815)): add(f'mesband{i}', 'band', strap([(x, y, z) for x, y in KB], .009, .0024, 18, .001), 'shinR')
c, n = op((-.30, -.02, -.765), .004); add('schede', 'kunststof', lathe(c + n * .006 + V(0, 0, .065), (0, 0, -1), [(.0, .0), (.016, .0), (.017, .010), (.015, .100), (.009, .135), (.0, .137)], 10, up=n, sq=(1, .5)), 'shinR'); add('heft', 'warm', lathe(c + n * .007 + V(0, 0, .063), (0, 0, 1), [(.0, .0), (.016, .0), (.010, .008), (.011, .060), (.013, .070), (.0, .072)], 10, up=n, sq=(1, .6), kerf=(6, .06)), 'shinR')
# ---- vinnen: voetstuk van rubber, lang blad met balken en kanalen ----
def blad(hi):
    n, m = (150, 72) if hi else (18, 9); R = []; C = lambda z: .1205 + (-1.0 - z) * .010
    for t in (np.linspace(0, 1, n) if hi else np.append(np.linspace(0, .982, n - 1), 1)):
        z = -1.150 - .665 * t; w = .047 + (.112 - .047) * np.sin(np.clip(t * 1.25, 0, 1) * np.pi / 2) ** 1.1; u = np.linspace(-1, 1, m) if hi else np.array([-1, -.95, -.72, -.4, 0, .4, .72, .95, 1]); cut = .040 * (1 - np.abs(u) ** 2.2) * np.clip((t - .75) / .25, 0, 1) ** 1.5; round_ = .045 * np.clip((np.abs(u) - .55) / .45, 0, 1) ** 2.4 * np.clip((t - .7) / .3, 0, 1); th = .0052 * (1 - t) + .0019; zz = z + cut * .8 + round_
        if hi: rail = .0052 * (1 - .72 * t) * np.exp(-((np.abs(u) - .955) / .030) ** 2) + .0028 * (1 - .8 * t) * np.exp(-((np.abs(u) - .42) / .028) ** 2); ch = -.0008 * (.5 + .5 * np.cos(u * np.pi * 9)) * (np.abs(u) < .88); th = th + rail + ch
        else: th = th + .0040 * (1 - .72 * t) * (np.abs(u) > .9) + 0 * u
        x = C(z) + w * u; y = -.004 + .010 * u ** 2 * t; R.append(np.concatenate([np.stack([x, y + th, zz], 1), np.stack([x[::-1], (y - th)[::-1], zz[::-1]], 1)]))
    return loft(R)
fw = lambda s: lambda P: [('foot' + s, 'fin' + s, q) if q < 1 else ('fin' + s, 'tip' + s, min(1, q - 1)) for q in ((-1.12 - p[2]) / .31 for p in P)]
add('bladL', 'vin', blad, fw('L'), glow=10.03, k=.8); add('bladR', 'vin', spiegel(blad), fw('R'), glow=10.03, k=.8)
def pocket(hi):
    n, m = (90, 96) if hi else (13, 20); R = []; a = np.arange(m) / m * 2 * np.pi
    for t in np.linspace(0, 1, n):
        z = -1.050 - .235 * t; f = np.interp(t, [0, .2, .6, .78, 1], [.0445, .046, .052, .054, .050]); g = np.interp(t, [0, .2, .6, .78, 1], [.0445, .043, .034, .024, .0085]); k = 1 + (.03 * np.sign(np.sin(z * 2 * np.pi / .020)) * (np.abs(np.cos(a)) < .72) * (t > .15) * (t < .72) + .05 * np.exp(-((t - .02) / .03) ** 2) if hi else 0); open_ = .042 * (.5 + .5 * np.sin(a)) * (1 - t) ** 3
        R.append(np.stack([.1208 + f * k * np.cos(a), -.004 + g * k * np.sin(a) + .004 * (1 - t), z - open_], 1))
    b = R[0]; c = b.mean(0); R = [c + (b - c) * .82 + V(0, 0, -.012), c + (b - c) * .92] + R; return loft(R)
twee('voetstuk', 'voetstuk', pocket, 'footL'); twee('hielband', 'rubber', tube([(.1655, .0, -1.090), (.166, .022, -1.050), (.150, .060, -1.020), (.120, .073, -1.010), (.090, .060, -1.020), (.075, .022, -1.050), (.0755, .0, -1.090)], .0065, 16, 8, (.45, 1.5)), 'footL')
twee('hielgesp', 'warm', lathe((.166, .002, -1.095), (1, 0, 0), [(.0, -.006), (.012, -.006), (.012, .004), (.0, .006)], 10, n=4), 'footL')

# ---- scène: fijn en licht uit elkaar geschoven, zodat onderdelen elkaar bij het bakken niet raken ----
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
def idmat(i): m = bpy.data.materials.new(MATS[i]); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (i / 32 + 1 / 64, 0, 0, 1); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0], o.inputs[0]); return m
IM = [idmat(i) for i in range(len(MATS))]
def obj(n, v, f, t=None, mat=None, off=(0, 0, 0)):
    m = bpy.data.meshes.new(n); m.from_pydata([tuple(p) for p in np.asarray(v).tolist()], [], [tuple(int(i) for i in q) for q in f]); m.shade_smooth(); o = bpy.data.objects.new(n, m); col.objects.link(o); o.location = off
    if t is not None: m.uv_layers.new(name='uv').data.foreach_set('uv', np.array([c for q in t for c in q], np.float32).ravel())
    if mat is not None: m.materials.append(mat)
    # buitenkant buiten: het omsloten volume moet positief zijn
    p = np.array([c.co for c in m.vertices]) if len(m.vertices) < 60000 or n != 'lichaam_hi' else None
    if p is not None and n != 'lichaam':
        q = p - p.mean(0); vol = sum(np.dot(np.cross(q[a.vertices[0]], q[a.vertices[k]]), q[a.vertices[k + 1]]) for a in m.polygons for k in range(1, len(a.vertices) - 1))
        if vol < 0: m.flip_normals()
    return o
def pick(os, act):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = act
hi = [obj('lichaam_hi', d['v'], d['f'], None, IM[0])]; lb = obj('lichaam', d['gv'], d['gf'], None, IM[0]); pick([lb], lb)
m = lb.modifiers.new('d', 'DECIMATE'); m.ratio = 13500 / len(d['gf']); bpy.ops.object.modifier_apply(modifier='d')
# snijnaden zoals bij een echt pak: voor en achter, per ledemaat
def lap(c):
    x, y, z = abs(c[0]), c[1], c[2]; s = 1 if c[0] > 0 else -1; ay = np.interp(z, [-.012, .24, .495], [-.062, -.04, .012])
    if x > .245 and z < -.004: return (6, s, x > np.interp(z, [-.19, -.06, 0], [.288, .313, .315]))
    if z < .56 and x > .172 + .5 * max(0, .42 - z) and (x > .235 or z > .3): return (1, s, y > ay)
    if z < -.13: return (2, s, y > 0)
    if z > .60 + .3 * -y: return (4, 0, (np.array(c) - V(0, .046, .765)) @ V(0, -np.sin(np.radians(15)), np.cos(np.radians(15))) > (.02 if z > .70 else -9) and y < .03) if z > .70 else (5, 0, y > .025)
    return (3, 0, y > 0)
b = bmesh.new(); b.from_mesh(lb.data); LP_ = {f: lap(f.calc_center_median()) for f in b.faces}
for _ in range(4):
    for f in b.faces:
        k = [LP_[e.link_faces[0] if e.link_faces[1] is f else e.link_faces[1]] for e in f.edges if len(e.link_faces) == 2]
        for q in set(k):
            if k.count(q) >= 2: LP_[f] = q
for e in b.edges: e.seam = len(e.link_faces) != 2 or LP_[e.link_faces[0]] != LP_[e.link_faces[1]]
b.to_mesh(lb.data); b.free()
lb.data.uv_layers.new(name='uv'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', iterations=60, fill_holes=True, margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
# skelet en automatische gewichten voor het lichaam
arm = bpy.data.armatures.new('skelet'); ao = bpy.data.objects.new('skelet', arm); col.objects.link(ao); pick([ao], ao); bpy.ops.object.mode_set(mode='EDIT'); E_ = {}
TAIL = {'hips': (0, 0, .10), 'spine': (0, .01, .36), 'chest': (0, .02, .60), 'head': (0, .05, .87), 'handL': (.305, -.062, -.16), 'tipL': (.13, 0, -1.8)}
for n, p, q in B:
    e = arm.edit_bones.new(n); e.head = q; s = n[-1]; base = n[:-1]; nxt = {'arm': 'fore', 'fore': 'hand', 'thigh': 'shin', 'shin': 'foot', 'foot': 'fin', 'fin': 'tip'}.get(base)
    t = TAIL.get(n) or (dict((b[0], b[2]) for b in B)[nxt + s] if nxt and s in 'LR' else (lambda w: (-w[0], w[1], w[2]))(TAIL[base + 'L'])); e.tail = t; E_[n] = e
    if p >= 0: e.parent = E_[B[p][0]]
    if base in ('fin', 'tip'): e.use_deform = False
bpy.ops.object.mode_set(mode='OBJECT'); pick([lb, ao], ao); bpy.ops.object.parent_set(type='ARMATURE_AUTO'); G = {g.index: ID[g.name] for g in lb.vertex_groups}
def top4(w): k = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, k, 1); s = q.sum(1, keepdims=True); assert (s > 0).all(), 'punt zonder gewicht'; return k, q / s
BW = np.zeros((len(lb.data.vertices), len(B)))
for v in lb.data.vertices:
    for g in v.groups: BW[v.index, G[g.group]] = g.weight
leeg = BW.sum(1) < 1e-4; BP = np.array([v.co for v in lb.data.vertices]); print('punten zonder gewicht', leeg.sum())
for i in np.where(leeg)[0]: j = np.where(~leeg)[0]; BW[i] = BW[j[np.argmin(((BP[j] - BP[i]) ** 2).sum(1))]]
for a_ in list(lb.modifiers): lb.modifiers.remove(a_)
lb.parent = None
lo = [lb]; WT = [BW]; GL = [np.zeros(len(BP))]
for i, p in enumerate(parts):
    off = ((i % 9 + 1) * 1.5, (i // 9) * 1.5, 0); p['off'] = off; hi.append(obj(p['n'] + '_hi', *p['hi'], IM[MI[p['m']]], off)); o = obj(p['n'], *p['lo'], IM[MI[p['m']]], off); lo.append(o); P = np.array(p['lo'][0]); w = np.zeros((len(P), len(B)))
    if callable(p['w']):
        for j, (a_, b_, t) in enumerate(p['w'](P)): w[j, ID[a_]] += 1 - t; w[j, ID[b_]] += t
    elif p['w'] == 'near':
        for j, q in enumerate(P): k = np.argsort(((BP - q) ** 2).sum(1))[:4]; w[j] = BW[k].mean(0)
    else: w[:, ID[p['w']]] = 1
    WT.append(w); GL.append(np.full(len(P), p['g']))
# één object, één textuurindeling
for j, o in enumerate(lo): a_ = o.data.attributes.new('deel', 'INT', 'POINT'); a_.data.foreach_set('value', np.full(len(o.data.vertices), j, np.int32)); a_ = o.data.attributes.new('nr', 'INT', 'POINT'); a_.data.foreach_set('value', np.arange(len(o.data.vertices), dtype=np.int32))
pick(lo, lb); bpy.ops.object.join(); L = lb; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=3 / SIZE, margin_method='FRACTION', shape_method='CONCAVE' if SIZE < 0 else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
me = L.data; nv = len(me.vertices); deel = np.zeros(nv, np.int32); me.attributes['deel'].data.foreach_get('value', deel); nr = np.zeros(nv, np.int32); me.attributes['nr'].data.foreach_get('value', nr); print('driehoeken', len(me.polygons), 'punten', nv, 'onderdelen', len(lo))
# ---- bakken ----
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
bm = bpy.data.materials.new('bak'); bm.use_nodes = True; tn = bm.node_tree.nodes.new('ShaderNodeTexImage'); bm.node_tree.nodes.active = tn
me.materials.clear(); me.materials.append(bm); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32))
def bake(kind, n, samples, sel, **k):
    im = bpy.data.images.new(n, SIZE, SIZE, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); tn.image = im; sc.cycles.samples = samples; pick((hi if sel else []) + [L], L)
    bpy.ops.object.bake(type=kind, use_selected_to_active=sel, cage_extrusion=.006, max_ray_distance=.016, **k); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)
nor = bake('NORMAL', 'nor', 4, True, normal_space='TANGENT'); pid = bake('EMIT', 'id', 1, True); pos = bake('POSITION', 'pos', 1, True); print('gebakken: normalen, materiaal, plek')
# terugschuiven en de echte omgevingsschaduw bakken
co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); offs = np.array([(0, 0, 0)] + [p['off'] for p in parts], np.float32); co -= offs[deel]; me.vertices.foreach_set('co', co.ravel()); me.update()
for o in hi: o.hide_render = True
w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.light_settings.distance = .16; aob = bake('AO', 'ao', 48, False)
np.savez(W + '/bak.npz', nor=nor[..., :3].astype(np.float16), id=pid[..., 0], pos=pos[..., :3], ao=aob[..., 0].astype(np.float16), vol=nor[..., 3] > 0)
# ---- uitvoer ----
nl = len(me.loops); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi); uv = np.empty(nl * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vn = np.empty(nv * 3, np.float32); me.vertex_normals.foreach_get('vector', vn); vn = vn.reshape(-1, 3)
qu = np.clip(np.round(uv * 65535), 0, 65535).astype(np.uint16); key, first, inv = np.unique(np.column_stack([vi, qu]), axis=0, return_index=True, return_inverse=True); s = vi[first]; K, Q = zip(*[top4(w) for w in WT]); st = np.cumsum([0] + [len(w) for w in WT]); g = st[deel] + nr; K, Q, gl = np.concatenate(K)[g], np.concatenate(Q)[g], np.concatenate(GL)[g]
q8 = np.round(Q * 255).astype(int); q8[:, 0] += 255 - q8.sum(1); assert len(s) < 65536 and len(inv) == len(me.polygons) * 3
# kop: punten, hoeken, vlaggen (1 = skelet), maat; daarna de rijen in de volgorde van src/render/assets.ts
buf = b''.join([np.array([len(s), len(inv), 1], np.uint32).tobytes(), np.array([2], np.float32).tobytes(), np.round(co[s] / 2 * 32767).astype(np.int16).tobytes(), qu[first].tobytes(), inv.ravel().astype(np.uint16).tobytes(), np.round(vn[s] * 127).astype(np.int8).tobytes(), np.round(gl[s] * 20).astype(np.uint8).tobytes(), K[s].astype(np.uint8).tobytes(), q8[s].astype(np.uint8).tobytes()])
open(W + '/duiker.bin', 'wb').write(buf); print('uitvoer', len(s), 'punten', len(buf) // 1024, 'kB')
pick([L, ao], ao)
bpy.ops.wm.save_as_mainfile(filepath=W + '/duiker.blend')
