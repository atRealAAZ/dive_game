"""Gereedschap voor alle dieren: beeldhouwen met afstandsvelden, licht maken en bakken in Blender, schilderen en uitvoeren.
Zelfde assen als de game: +Z kop, +Y rug, +X links. Een model bestaat uit delen; elk deel heeft een fijne en een lichte vorm."""
import os, sys, time, numpy as np
from multiprocessing import get_context
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from skimage.measure import marching_cubes
UIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uit'); T0 = time.time()
V = lambda *a: np.array(a, np.float32); nz = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
def zeg(*a): print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)
def stap(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
bult = lambda x, c, w: np.exp(-((x - c) / w) ** 2)
LAT = np.random.default_rng(5).random((64, 64, 64)).astype(np.float32)
def ruis(P, f, o=0.):
    """Vloeiende ruis van -1 tot 1; f mag per as verschillen."""
    f = np.broadcast_to(np.asarray(f, np.float32), 3); c = [P[:, j] * f[j] + 7.3 * j + o for j in range(3)]; i = [np.floor(q) for q in c]; t = [q - a for q, a in zip(c, i)]; return map_coordinates(LAT, [a + q * q * (3 - 2 * q) for a, q in zip(i, t)], order=1, mode='grid-wrap') * 2 - 1
def wolk(P, f, o=0., n=3): f = np.broadcast_to(np.asarray(f, np.float32), 3); return sum(ruis(P, f * 2.03 ** i, o + 3.1 * i) * .5 ** i for i in range(n)) / (2 - .5 ** (n - 1))
def cellen(P, f, o=0):
    """Afstand tot de dichtste en tweede cel (schubben, schilden, poriën)."""
    Q = P * np.asarray(f, np.float32) + 100; B = np.floor(Q).astype(int); a = np.full(len(P), 9., np.float32); b = a.copy()
    for i in range(27):
        C = B + np.array([i % 3 - 1, i // 3 % 3 - 1, i // 9 - 1]); h = (C[:, 0] * 73856093 ^ C[:, 1] * 19349663 ^ C[:, 2] * 83492791 ^ o * 7919) & 0x7fffffff
        J = np.stack([((h * m) % 9973) / 9973. for m in (131, 7411, 3571)], 1); d = np.linalg.norm(Q - C - J * .9 - .05, axis=1).astype(np.float32); b = np.where(d < a, a, np.minimum(b, d)); a = np.minimum(a, d)
    return a, b

# ---- vormen ----
class Vorm:
    """Som van zachte vormen. sym = links en rechts gelijk; `reliëf(P, d)` geeft de hoogte van fijne details."""
    def __init__(s, sym=True): s.sym, s.ops, s.rel = sym, [], None
    def voeg(s, f, lo, hi, k=.05, op='+'): s.ops.append((f, np.asarray(lo, np.float32) - k * 1.5, np.asarray(hi, np.float32) + k * 1.5, k, op)); return s
    def bol(s, c, r, k=.05, R=None, op='+'):
        c, r = V(*c), np.broadcast_to(V(*np.atleast_1d(r)), 3).astype(np.float32); m = np.full(3, r.max()) if R is not None else r; R = None if R is None else np.asarray(R, np.float32)
        def f(P): q = P - c; q = q @ R.T if R is not None else q; a = np.sqrt(((q / r) ** 2).sum(1)); b = np.sqrt(((q / r ** 2) ** 2).sum(1)) + 1e-6; return np.where(a < .02, -r.min(), a * (a - 1) / b)
        return s.voeg(f, c - m, c + m, k, op)
    def schijf(s, a, b, r, k=.02, op='+', af=.008):
        """Rechte cilinder van a naar b met een platte kop en een licht afgeronde rand."""
        a, b = V(*a), V(*b); d = b - a; L = np.linalg.norm(d) / 2; n = (d / (2 * L)).astype(np.float32); c = (a + b) / 2
        def f(P): q = P - c; h = q @ n; x = np.sqrt(((q - h[:, None] * n) ** 2).sum(1)) - r + af; y = np.abs(h) - L + af; return np.minimum(np.maximum(x, y), 0) + np.hypot(np.maximum(x, 0), np.maximum(y, 0)) - af
        return s.voeg(f, np.minimum(a, b) - r, np.maximum(a, b) + r, k, op)
    def buis(s, pts, w, t=None, zij=(1, 0, 0), k=.05, op='+', n=None, macht=2., rond=True):
        """Slang langs punten met breedte w (langs `zij`) en dikte t. Dezelfde vorm maakt halzen, vingers, vinnen en staarten."""
        X = np.asarray(pts, np.float32); m = len(X); w = np.broadcast_to(np.asarray(w, np.float32), m); t = w if t is None else np.broadcast_to(np.asarray(t, np.float32), m); Z = np.asarray(zij, np.float32); Z = np.broadcast_to(Z, (m, 3))
        n = n or max(12, 5 * m); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; q = np.linspace(0, L[-1], n); g = lambda A: PchipInterpolator(L, A, axis=0)(q).astype(np.float32); X, w, t, Z = g(X), g(w), g(t), g(Z); D = np.diff(X, axis=0); l2 = (D ** 2).sum(1); r = np.maximum(w, t).max()
        def f(P):
            best = np.full(len(P), 1e9, np.float32); out = best.copy()
            for i in range(n - 1):
                q = P - X[i]; h0 = (q @ D[i]) / l2[i]; h = np.clip(h0, 0, 1); e = q - h[:, None] * D[i]; d2 = (e ** 2).sum(1); c = d2 < best
                if not c.any(): continue
                e, hh = e[c], h[c]; a = nz(D[i]); z = nz(Z[i] + (Z[i + 1] - Z[i]) * .5); z = z if abs(z @ a) < .97 else np.eye(3, dtype=np.float32)[np.argmin(np.abs(a))]; z = nz(z - a * (z @ a)); y = np.cross(a, z); W = w[i] + (w[i + 1] - w[i]) * hh; T = t[i] + (t[i + 1] - t[i]) * hh; mn = np.minimum(W, T); u, v, p = e @ z, e @ y, e @ a
                E = (np.abs(u / W) ** macht + np.abs(v / T) ** macht + (np.abs(p / np.maximum(mn, 1e-4)) ** macht if rond else 0)) ** (1 / macht); best[c] = d2[c]
                gr = np.sqrt((u / W ** 2) ** 2 + (v / T ** 2) ** 2 + (p / mn ** 2) ** 2) / np.maximum(np.sqrt((u / W) ** 2 + (v / T) ** 2 + (p / mn) ** 2), 1e-3); out[c] = np.where(E < .05, -mn, (E - 1) / np.maximum(gr, 1e-3))
            return out
        return s.voeg(f, X.min(0) - r, X.max(0) + r, k, op)
    def romp(s, R, k=.05, op='+', macht=2., as_=2):
        """Romp uit doorsneden [z, halve breedte, hoogte boven, hoogte onder, hart-y]. macht > 2 is hoekiger."""
        R = np.asarray(R, np.float32); R = R[np.argsort(R[:, 0])]; g = PchipInterpolator(R[:, 0], R[:, 1:], axis=0, extrapolate=False); z0, z1 = R[0, 0], R[-1, 0]; b = np.abs(R[:, 1:4]).max() + np.abs(R[:, 4]).max()
        def f(P):
            z = np.clip(P[:, 2], z0, z1); w, u, o, c = g(z).astype(np.float32).T; w, u, o = [np.maximum(q, 1e-3) for q in (w, u, o)]; y = P[:, 1] - c; h = np.where(y > 0, u, o); x = P[:, 0]; e = (np.abs(x / w) ** macht + np.abs(y / h) ** macht) ** (1 / macht)
            gr = np.sqrt((x / w ** 2) ** 2 + (y / h ** 2) ** 2) / np.maximum(np.sqrt((x / w) ** 2 + (y / h) ** 2), 1e-3); d = np.where(e < .05, -np.minimum(w, h), (e - 1) / np.maximum(gr, 1e-3)); ov = P[:, 2] - z; return np.where(ov != 0, np.sqrt(np.maximum(d, 0) ** 2 + ov ** 2), d)
        m = np.array([b, b, 0]); return s.voeg(f, V(0, 0, z0) - m, V(0, 0, z1) + m, k, op)
    def veld(s, P, lo=None, hi=None):
        d = np.full(len(P), 1e3, np.float32); Q = P.copy()
        if s.sym: Q[:, 0] = np.abs(Q[:, 0])
        l, h = (Q.min(0), Q.max(0)) if len(P) else (0, 0)
        for f, a, b, k, op in s.ops:
            if op == '+' and ((l > b + .0) | (h < a)).any() and d.min() < 900: continue
            if op != '+' and ((l > b) | (h < a)).any(): continue
            e = f(Q)
            if op == '+': t = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = np.where(d > 900, e, d + (e - d) * t - k * t * (1 - t))
            elif op == '-': t = np.clip(.5 - .5 * (d + e) / k, 0, 1); d = d + (-e - d) * t + k * t * (1 - t)
            elif op == '&': t = np.clip(.5 - .5 * (d - e) / k, 0, 1); d = d + (e - d) * t + k * t * (1 - t)
        return d
    def grens(s): L = np.min([o[1] for o in s.ops if o[4] == '+'], 0); H = np.max([o[2] for o in s.ops if o[4] == '+'], 0); L[0] = min(L[0], -H[0]) if s.sym else L[0]; return L, H
def _blok(a):
    s, o, h, n, fijn = a; ax = [o[i] + np.arange(n + 1, dtype=np.float32) * h for i in range(3)]; c = np.array([[q[n // 2] for q in ax]], np.float32)
    if abs(s.veld(np.r_[c, c + h * n * .3, c - h * n * .3]).min()) > h * n * 1.5: return None
    # eerst een grof rooster, daarna alleen fijn waar het oppervlak dichtbij is
    from scipy.ndimage import zoom; q = 4; G = np.stack(np.meshgrid(*[a[::q] for a in ax], indexing='ij'), -1).reshape(-1, 3).astype(np.float32); d = zoom(s.veld(G).reshape((n // q + 1,) * 3), (n + 1) / (n // q + 1), order=1, grid_mode=False).ravel(); m = np.abs(d) < h * 9
    if not m.any(): return None
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3).astype(np.float32); d[m] = s.veld(P[m]); m &= np.abs(d) < h * 7
    if fijn and s.rel is not None and m.any(): d[m] -= s.rel(P[m], d[m]).astype(np.float32)
    d = d.reshape(n + 1, n + 1, n + 1)
    if d.min() >= 0 or d.max() <= 0: return None
    v, f, _, _ = marching_cubes(d, 0., spacing=(h,) * 3); return v + o, f
def net(s, h, fijn=True, n=40):
    """Fijn driehoeksnet van een vorm, blok voor blok en op alle kernen."""
    L, H = s.grens(); L = L - 2 * h; K = np.ceil((H + 2 * h - L) / (h * n)).astype(int); O = [(s, L + np.array([i, j, k], np.float32) * h * n, h, n, fijn) for i in range(K[0]) for j in range(K[1]) for k in range(K[2])]
    global _S; _S = O
    with get_context('fork').Pool(4) as p: R = [r for r in p.imap_unordered(_nr, range(len(O)), 8) if r is not None]
    st = np.cumsum([0] + [len(r[0]) for r in R]); v = np.concatenate([r[0] for r in R]); f = np.concatenate([r[1] + a for r, a in zip(R, st)]); _, i, j = np.unique(np.round(v / h * 512).astype(np.int64), axis=0, return_index=True, return_inverse=True); f = j.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; return _los(v[i].astype(np.float32), f.astype(np.int32))
def _los(v, f):
    # losse kruimels weg
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, c = connected_components(coo_matrix((np.ones(2 * len(f), np.int8), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v),) * 2), directed=False); n = np.bincount(c[f[:, 0]]); f = f[n[c[f[:, 0]]] > len(f) * .02]; u, j = np.unique(f, return_inverse=True); return v[u], j.reshape(-1, 3).astype(np.int32)
def _nr(i): return _blok(_S[i])
def netten(W, naam, maakt):
    """Bewaart de fijne netten; met HOUD=1 worden ze hergebruikt (alleen bakken en schilderen veranderd)."""
    f = f'{W}/{naam}-net.npz'
    if (os.environ.get('HOUD') or 'verf' in sys.argv) and os.path.exists(f): d = np.load(f); return [(d[f'v{i}'], d[f'f{i}']) for i in range(len(d.files) // 2)]
    r = maakt(); np.savez(f, **{f'v{i}': a for i, (a, _) in enumerate(r)}, **{f'f{i}': a for i, (_, a) in enumerate(r)}); zeg('fijn:', ' '.join(str(len(a)) for _, a in r)); return r

# ---- Blender: licht maken, uitrollen, bakken ----
def _bpy(): import bpy; return bpy
def begin(): b = _bpy(); b.ops.wm.read_factory_settings(use_empty=True); return b
def maak(n, v, f):
    b = _bpy(); m = b.data.meshes.new(n); v, f = np.asarray(v, np.float32), np.asarray(f, np.int32); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.ravel()); m.loops.add(f.size); m.loops.foreach_set('vertex_index', f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, f.size, 3, dtype=np.int32)); m.update(calc_edges=True); m.validate(); m.shade_smooth(); o = b.data.objects.new(n, m); b.context.scene.collection.objects.link(o); return o
def kies(os_, act):
    b = _bpy(); b.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    b.context.view_layer.objects.active = act
def punten(o): m = o.data; v = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def driehoeken(o): m = o.data; f = np.empty(len(m.loops), np.int32); m.loops.foreach_get('vertex_index', f); return f.reshape(-1, 3)
class Deel:
    """fijn = (v, f); doel = aantal driehoeken; lap(c, n) = nummer van het lapje per vlak; half = alleen links bakken en spiegelen; maat = extra textuurruimte.
    bot(P) = (nummers, gewichten) of buig(P) = zwembeweging; kopie = [(functie op punten, omgekeerd?, bot)]."""
    def __init__(s, naam, fijn, doel, lap, half=False, maat=1., bot=None, buig=None, kopie=None, gloed=0., licht=None, dun=False, kleur=None): s.__dict__.update({k: v for k, v in locals().items() if k != 's'}); s.nr = 0
def _licht(p):
    b = _bpy(); import bmesh; v, f = p.licht or p.fijn; o = maak(p.naam, v, f); kies([o], o)
    if p.half: b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.mesh.bisect(plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True); b.ops.object.mode_set(mode='OBJECT')
    n = len(o.data.polygons)
    if p.doel and n > p.doel:
        if n > 60 * p.doel: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 30 * p.doel / n; b.ops.object.modifier_apply(modifier='d'); n = len(o.data.polygons)
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = p.doel / n; m.use_collapse_triangulate = True; b.ops.object.modifier_apply(modifier='d')
    q = bmesh.new(); q.from_mesh(o.data); bmesh.ops.triangulate(q, faces=q.faces)
    if p.half:
        # alleen de snijrand op het midden leggen; andere open randjes zijn gaatjes en gaan dicht
        eps = .012 * max(o.dimensions)
        for e in q.edges:
            if e.is_boundary and max(abs(w.co.x) for w in e.verts) < eps:
                for w in e.verts: w.co.x = 0
        gat = [e for e in q.edges if e.is_boundary and max(abs(w.co.x) for w in e.verts) > 0]
        if gat: bmesh.ops.holes_fill(q, edges=gat, sides=0); bmesh.ops.triangulate(q, faces=[x for x in q.faces if len(x.verts) > 3])
    q.normal_update(); fs = list(q.faces); C, N = np.array([x.calc_center_median() for x in fs]), np.array([x.normal for x in fs]); LB = dict(zip(fs, np.asarray(p.lap(C, N)).tolist()))
    for _ in range(6):
        for x in fs:
            k = [LB[y] for e in x.edges for y in e.link_faces if y is not x]
            for a in set(k):
                if k.count(a) >= 2: LB[x] = a
    # kleine snippers opgaan laten in hun buur: minder naden
    for _ in range(3):
        gez = set()
        for x in fs:
            if x in gez: continue
            gr, r = [x], [x]; gez.add(x); buur = {}
            while r:
                y = r.pop()
                for e in y.edges:
                    for w in e.link_faces:
                        if LB[w] != LB[x]: buur[LB[w]] = buur.get(LB[w], 0) + e.calc_length()
                        elif w not in gez: gez.add(w); gr.append(w); r.append(w)
            if buur and len(gr) < max(12, len(fs) // 60):
                k = max(buur, key=buur.get)
                for y in gr: LB[y] = k
    for e in q.edges: e.seam = len(e.link_faces) != 2 or LB[e.link_faces[0]] != LB[e.link_faces[1]]
    q.to_mesh(o.data); q.free(); o.data.shade_smooth(); o.data.uv_layers.new(name='uv'); kies([o], o); b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.object.mode_set(mode='OBJECT'); best = None
    # uitvouwen kan een eiland tot een punt laten samenvallen: meten, en dan de andere methodes proberen
    for w in ('MINIMUM_STRETCH', 'ANGLE_BASED', 'CONFORMAL', None):
        w_ = w or best[1]; b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.uv.select_all(action='SELECT'); b.ops.uv.unwrap(method=w_, fill_holes=True, margin=.002, **(dict(iterations=40) if w_ == 'MINIMUM_STRETCH' else {})); b.ops.uv.select_all(action='SELECT'); b.ops.uv.average_islands_scale(); b.ops.object.mode_set(mode='OBJECT')
        if w is None: break
        k = _krap(o)
        if best is None or k < best[0]: best = (k, w)
        if k < .02: break
    if best[0] >= .02: zeg(f'let op: {p.naam} heeft {best[0]:.0%} samengevallen vlakken ({best[1]})')
    # zelfde textuurdichtheid voor alle delen, maal de gevraagde maat
    u = np.empty(len(o.data.loops) * 2, np.float32); L = o.data.uv_layers[0].data; L.foreach_get('uv', u); u = u.reshape(-1, 3, 2); v, f = punten(o), driehoeken(o); A = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1).sum(); e1, e2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; B_ = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum(); L.foreach_set('uv', (u * np.sqrt(A / max(B_, 1e-12)) * p.maat * .01).ravel()); return o
def _krap(o):
    """Welk deel van het oppervlak bijna geen textuur krijgt."""
    m = o.data; n = len(m.polygons); f = np.empty(n * 3, np.int32); m.loops.foreach_get('vertex_index', f); u = np.empty(n * 6, np.float32); m.uv_layers[0].data.foreach_get('uv', u); c = punten(o)[f.reshape(-1, 3)]; u = u.reshape(-1, 3, 2)
    a3 = np.linalg.norm(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), axis=1); e, g = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; a2 = np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]); d = a2 / np.maximum(a3, 1e-12); return float(a3[d < .02 * a2.sum() / a3.sum()].sum() / a3.sum())
def bak(delen, W, S=1024, kooi=.02, ao=1., stralen=32, marge=4):
    """Rolt uit, pakt in en bakt per deel: reliëf, plek, richting en holtes."""
    b = _bpy(); sc = b.context.scene; lo = [_licht(p) for p in delen]; zeg('licht:', ', '.join(f'{p.naam} {len(o.data.polygons)}' for p, o in zip(delen, lo)))
    kies(lo, lo[0]); b.ops.object.mode_set(mode='EDIT'); b.ops.mesh.select_all(action='SELECT'); b.ops.uv.select_all(action='SELECT'); b.ops.uv.pack_islands(rotate=True, margin=marge / S, margin_method='FRACTION', shape_method='CONVEX'); b.ops.object.mode_set(mode='OBJECT')
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 0; sc.render.threads_mode = 'AUTO'; bm = b.data.materials.new('bak'); bm.use_nodes = True; nt = bm.node_tree; tn = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = tn; w = b.data.worlds.new('w'); sc.world = w; w.light_settings.distance = ao
    vm = b.data.materials.new('kleur'); vm.use_nodes = True; t = vm.node_tree; t.nodes.clear(); at = t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'm'; em = t.nodes.new('ShaderNodeEmission'); ot = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(at.outputs['Color'], em.inputs[0]); t.links.new(em.outputs[0], ot.inputs[0]); hi = []
    for p, o in zip(delen, lo):
        o.data.materials.append(bm); h = maak(p.naam + '_fijn', *p.fijn); hi.append(h)
        if p.kleur is not None: c = h.data.attributes.new('m', 'FLOAT_COLOR', 'POINT'); q = np.ones((len(p.fijn[0]), 4), np.float32); q[:, :3] = p.kleur; assert len(h.data.vertices) == len(q); c.data.foreach_set('color', q.ravel())
        h.data.materials.append(vm)
    IM = {}
    for k in ('nor', 'plek', 'rich', 'ao', 'm'): im = b.data.images.new(k, S, S, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); IM[k] = im
    sc.render.bake.use_clear = False; NR = np.full((S, S), -1, np.int16); R = {k: np.zeros((S, S, 3), np.float32) for k in IM}
    for i, (p, o, h) in enumerate(zip(delen, lo, hi)):
        for x in lo: x.hide_render = x is not o
        for x in hi: x.hide_render = x is not h
        taken = [('nor', 'NORMAL', 4, dict(normal_space='TANGENT')), ('plek', 'POSITION', 1, {}), ('rich', 'NORMAL', 1, dict(normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Y', normal_b='POS_Z')), ('ao', 'AO', stralen, {})] + ([('m', 'EMIT', 1, {})] if p.kleur is not None else [])
        for k, kind, smp, kw in taken:
            im = IM[k]; im.pixels.foreach_set(np.zeros(S * S * 4, np.float32)); tn.image = im; sc.cycles.samples = smp; kies([h, o], o); b.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=kooi, max_ray_distance=kooi * 2.5, use_clear=False, **kw); a = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(S, S, 4); q = a[..., 3] > 0
            if k == 'nor': NR[q] = i
            R[k][q] = a[..., :3][q]
    zeg('gebakken', S, f'dekking {(NR >= 0).mean():.0%}'); return lo, R, NR
def klei(netten, uit, standen, maat=(520, 390), kl=(.32, .33, .36)):
    """Snelle weergave zonder kleur, om de vorm te keuren. standen = [(doel, plek van de camera, hoek)]; plaatjes naast elkaar."""
    b = begin(); from PIL import Image; from mathutils import Vector as Vc; sc = b.context.scene; m = b.data.materials.new('klei'); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (*kl, 1); q.inputs['Roughness'].default_value = .5
    for v, f in netten: o = maak('x', v, f); o.data.materials.append(m)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 1; sc.render.resolution_x, sc.render.resolution_y = maat; w = b.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .07, .10, 1); sc.view_settings.view_transform = 'Standard'; sc.render.use_persistent_data = True
    cam = b.data.objects.new('c', b.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; L = [b.data.objects.new('l', b.data.lights.new('l', 'SUN')) for _ in range(2)]; ims = []
    for l, e in zip(L, (3.2, .9)): l.data.energy = e; l.data.angle = .1; sc.collection.objects.link(l)
    for i, (doel, plek, hoek) in enumerate(standen):
        d = Vc(doel) - Vc(plek); cam.location = plek; z = -d.normalized(); up = Vc((0, 1, 0)) if abs(z.y) < .95 else Vc((0, 0, 1)); x = up.cross(z).normalized(); y = z.cross(x); from mathutils import Matrix as Mx; r = Mx((x, y, z)).transposed(); cam.rotation_euler = r.to_euler(); cam.data.angle = np.radians(hoek); cam.data.clip_end = 1000
        for l, k in zip(L, ((-.5, .8, .5), (.9, .1, .2))): l.rotation_euler = (x * k[0] + y * k[1] + z * k[2]).to_track_quat('Z', 'Y').to_euler()
        sc.render.filepath = f'{uit}.{i}.png'; b.ops.render.render(write_still=True); ims.append(Image.open(sc.render.filepath).convert('RGB'))
    n = 2 if len(ims) < 5 else 3; o = Image.new('RGB', (maat[0] * n, maat[1] * ((len(ims) + n - 1) // n)))
    for i, x in enumerate(ims): o.paste(x, (i % n * maat[0], i // n * maat[1])); os.remove(f'{uit}.{i}.png')
    o.save(uit); zeg('klei', uit)
class Doek:
    """Schilderen op basis van plek. Alles per textuurpunt: P plek, N richting, ao, rand en hol (bolling), deel."""
    def __init__(s, R, NR, bolling=1.):
        s.vol = NR >= 0; s.S = S = NR.shape[0]; s.nr = NR[s.vol]; s.P = R['plek'][s.vol]; s.N = nz(R['rich'][s.vol] * 2 - 1); s.m = R['m'][s.vol]; n = R['nor'].copy(); om = s.vol & (n[..., 2] < .45); n[om] = (.5, .5, 1); n[~s.vol] = (.5, .5, 1); s.nor = n; s.ao = R['ao'][s.vol][:, 0]
        cv = gaussian_filter(np.gradient(n[..., 0], axis=1) + np.gradient(n[..., 1], axis=0), .7) * bolling * S / 1024; cv = np.clip(cv[s.vol] * 9, -1, 1); s.rand, s.hol = np.clip(cv, 0, 1), np.clip(-cv, 0, 1); k = len(s.P); s.C = np.zeros((k, 3), np.float32); s.G = np.full(k, .45, np.float32); s.L = np.zeros(k, np.float32)
    @staticmethod
    def kl(h): return h if not isinstance(h, int) else np.array([((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255)], np.float32)
    def zet(s, m, h, g=None): s.C[m] = s.kl(h); s.G[m] = s.G[m] if g is None else g
    def mix(s, h, k, m=True): k = np.broadcast_to(np.asarray(k, np.float32) * m, len(s.P)); k = np.clip(k, 0, 1)[:, None]; s.C += (s.kl(h) - s.C) * k
    def maal(s, k, m=None): k = np.asarray(k, np.float32); s.C *= (k if m is None else np.where(m, k, 1))[:, None]
    def bewaar(s, naam, q=82, klein=2, diep=.5):
        from PIL import Image
        S = s.S; near = distance_transform_edt(~s.vol, return_indices=True)[1]; vul = lambda a: (lambda o: o[near[0], near[1]])((lambda o: (o.__setitem__(s.vol, a), o)[1])(np.zeros((S, S) + a.shape[1:], np.float32))); C = np.clip(s.C, 0, 1) * ((1 - diep) + diep * np.clip(s.ao * 1.1, 0, 1))[:, None]; C = np.where(C <= .0031308, C * 12.92, 1.055 * np.maximum(C, 1e-6) ** (1 / 2.4) - .055); n = s.nor[near[0], near[1]]; som = 0
        for k, im, g, qq in (('kleur', vul(C), 1, q), ('normaal', n, 1, q + 4), ('stof', vul(np.stack([np.clip(s.G, .03, 1), np.clip(s.L, 0, 1), np.clip(s.ao, 0, 1)], 1)), klein, q)):
            i = Image.fromarray((np.clip(im[::-1], 0, 1) * 255 + .5).astype(np.uint8)); i = i.resize((S // g, S // g), Image.LANCZOS) if g > 1 else i; f = f'{UIT}/{naam}-{k}.webp'; i.save(f, quality=qq, method=6); som += os.path.getsize(f)
        zeg('texturen', som // 1024, 'kB')
def uitvoer(naam, delen, lo, W=None):
    """Schrijft het .bin-bestand, met kopieën en spiegelbeelden die dezelfde textuur delen."""
    A = dict(P=[], U=[], N=[], L=[], K=[], Q=[], D=[], I=[]); st = 0
    for p, o in zip(delen, lo):
        m = o.data; co, f = punten(o), driehoeken(o).ravel(); uv = np.empty(len(f) * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); n = np.empty(len(co) * 3, np.float32); m.vertex_normals.foreach_get('vector', n); n = n.reshape(-1, 3).copy()
        if p.half: z = np.abs(co[:, 0]) < 1e-6; n[z, 0] = 0; n = nz(n)
        qu = np.clip(np.round(uv * 65535), 0, 65535).astype(np.uint16); _, first, inv = np.unique(np.column_stack([f, qu]), axis=0, return_index=True, return_inverse=True); s = f[first]; inv = inv.reshape(-1)
        for fn, om, bot in ([(None, False, None)] + ([(lambda x: x * V(-1, 1, 1), True, None)] if p.half else [])) if p.kopie is None else p.kopie:
            q, r = co[s], n[s]
            if fn is not None: r = nz(fn(q + r * 1e-2) - fn(q)); q = fn(q)
            A['P'].append(q); A['N'].append(r); A['U'].append(qu[first]); A['L'].append(np.full(len(s), p.gloed + (10 if p.dun else 0), np.float32)); i = inv.reshape(-1, 3); A['I'].append((i[:, ::-1] if om else i).ravel() + st); st += len(s); b = bot or p.bot
            if b: k, w = b(q); A['K'].append(np.broadcast_to(np.asarray(k), (len(q), 4))); A['Q'].append(np.broadcast_to(np.asarray(w, np.float32), (len(q), 4)))
            if p.buig: A['D'].append(np.asarray(p.buig(q), np.float32))
    A = {k: np.concatenate(v) for k, v in A.items() if v}; n = len(A['P']); assert n < 65536, n; m = float(np.abs(A['P']).max() * 1.001); fl = (1 if 'K' in A else 0) | (2 if 'D' in A else 0); r8 = lambda a, t: np.round(a).astype(t).tobytes()
    B = [np.array([n, len(A['I']), fl], np.uint32).tobytes(), np.array([m], np.float32).tobytes(), r8(A['P'] / m * 32767, np.int16), A['U'].tobytes(), A['I'].astype(np.uint16).tobytes(), r8(A['N'] * 127, np.int8), r8(A['L'] * 20, np.uint8)]
    if fl & 1: q = np.round(A['Q'] / A['Q'].sum(1, keepdims=True) * 255).astype(int); j = q.argmax(1); q[np.arange(n), j] += 255 - q.sum(1); B += [r8(A['K'], np.uint8), r8(q, np.uint8)]
    if fl & 2: d = float(np.abs(A['D']).max() + 1e-6); B += [np.array([d], np.float32).tobytes(), r8(A['D'] / d * 127, np.int8)]
    open(f'{UIT}/{naam}.bin', 'wb').write(b''.join(B)); zeg(naam, len(A['I']) // 3, 'driehoeken', n, 'punten', len(b''.join(B)) // 1024, 'kB')
    if W: _bpy().ops.wm.save_as_mainfile(filepath=f'{os.path.abspath(W)}/{naam}.blend')
def afmaken(naam, delen, verf, kooi=.02, ao=.4, stralen=24, q=84, diep=.5, bolling=1., S=1024):
    """Bakken, uitvoeren en schilderen. Met het woord `verf` op de opdrachtregel alleen opnieuw schilderen."""
    W = sys.argv[1]; S = next((int(a) for a in sys.argv[2:] if a.isdigit()), S); f = f'{W}/{naam}-bak.npz'
    if 'verf' not in sys.argv: begin(); lo, R, NR = bak(delen, W, S, kooi=kooi, ao=ao, stralen=stralen); uitvoer(naam, delen, lo, W); np.savez(f, NR=NR, **R)
    b = np.load(f); D = Doek({k: b[k] for k in b.files if k != 'NR'}, b['NR'].copy(), bolling); verf(D); D.bewaar(naam, q=q, diep=diep)
