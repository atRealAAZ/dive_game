"""Stap 3: kleur, glans en slijtage schilderen op basis van plek en materiaal. Gebruik: python schilder.py <werkmap> <uitmap>"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from PIL import Image
from paneel import paneel
W, OUT = sys.argv[1:3]; b = np.load(W + '/bak.npz'); vol = b['id'] > .01; S = vol.shape[0]; P = b['pos'][vol].astype(np.float32); M = np.round((b['id'][vol] - 1 / 64) * 32).astype(int); nor = b['nor'].astype(np.float32); om = nor[..., 2] < .45; nor[om] = 1 - nor[om]; ao = b['ao'].astype(np.float32)
# de uitrusting is uit elkaar geschoven gebakken: terug naar de echte plek
g = np.round(P[:, :2] / 1.5); P[:, :2] -= g * 1.5
MATS = ['pak', 'fles', 'rubber', 'staal', 'stof', 'band', 'slang', 'glas', 'warm', 'vin', 'lampglas', 'kunststof', 'siliconen', 'scherm', 'voetstuk']; is_ = lambda n: M == MATS.index(n)
lin = lambda h: np.array([((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255)], np.float32)
rg = np.random.default_rng(9); LAT = rg.random((64, 64, 64)).astype(np.float32); ns = lambda f, o=0: map_coordinates(LAT, [P[:, j] * f + 5.3 * j + o for j in range(3)], order=1, mode='grid-wrap')
fbm = lambda f, o=0: (ns(f, o) + .5 * ns(f * 2.1, o + 3) + .25 * ns(f * 4.3, o + 7)) / 1.75
# holtes en randen uit de gebakken normalen
nx, ny = nor[..., 0] * 2 - 1, nor[..., 1] * 2 - 1; nx[~vol] = ny[~vol] = 0; cv = gaussian_filter(np.gradient(nx, axis=1) + np.gradient(ny, axis=0), S / 1400); cv = np.clip(cv[vol] / .10 * (S / 2048), -1, 1); rand, hol = np.clip(cv, 0, 1), np.clip(-cv, 0, 1)
C = np.zeros((len(P), 3), np.float32); G = np.full(len(P), .3, np.float32); F = np.zeros(len(P), np.float32); LICHT = np.zeros(len(P), np.float32)
def put(m, h, g, f=0): C[m] = lin(h); G[m] = g; F[m] = f
def mix(m, c, k): k = np.asarray(k, np.float32)[..., None] * m[:, None]; C[:] = C * (1 - k) + (lin(c) if isinstance(c, int) else c) * k
for n, h, gl, f in [('pak', 0x3f7896, .33, 1), ('fles', 0xf0ad34, .78, 0), ('rubber', 0x283238, .36, .3), ('staal', 0x98a3a8, .88, 0), ('stof', 0x31424c, .28, 1), ('band', 0x3a4850, .30, 1), ('slang', 0x22292d, .5, .3), ('glas', 0x16323a, 1, 0), ('warm', 0xf0793a, .5, 0), ('vin', 0xe8693a, .55, 0), ('lampglas', 0xfff1cf, 1, 0), ('kunststof', 0x36424a, .56, 0), ('siliconen', 0x25313a, .6, 0), ('scherm', 0x6fe0d0, .9, 0), ('voetstuk', 0x2c373e, .4, .3)]: put(is_(n), h, gl, f)
s_ = lambda a, b_, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b_ - a), 0, 1))
x, y, z = P.T; ax = np.abs(x); pk = is_('pak'); q = paneel(P); nn = lambda k, v=-9.: np.nan_to_num(q[k], nan=v)
# ---- pak: donkere panelen, warme biezen, gezicht, handschoenen, laarzen ----
DK = 0x26475a; hand = pk & q['arm'] & (z < .018 + 0 * z); kap = pk & (q['kap'] > 0); laars = pk & (q['laars'] > 0) & q['been']
for k in ('zij', 'bin', 'mouw'): mix(pk, DK, s_(-.0012, .0012, nn(k)))
mix(pk, 0x1d333f, s_(0, .05, nn('knie'))); mix(kap, 0x274455, 1.0); mix(hand | laars, 0x26323a, 1.0); G[hand | laars] = .38
def bies(m, k): mix(m, 0xf07a3a, k); LICHT[m] = np.maximum(LICHT[m], k[m])                                        # biezen gaan gloeien als een heiligdom ontwaakt
zij = nn('zij'); bies(pk & ~kap & (z > -.93), np.exp(-((zij + .0100) / .0072) ** 6))
bies(pk & q['arm'], np.exp(-((z - .036) / .0068) ** 6) * (z < .1)); bies(pk & q['been'], np.exp(-((z + .956) / .0068) ** 6))
A = np.radians(15); HF, HU, HC = np.array([0, -np.sin(A), np.cos(A)]), np.array([0, np.cos(A), np.sin(A)]), np.array([0, .046, .765]); hf, hu = (P - HC) @ HF, (P - HC) @ HU
ge = (1 - np.sqrt((x / .060) ** 2 + ((hu + .012) / .088) ** 2)) * (hf > .03); huid = s_(-.02, .02, ge + 0 * x) * (hf > .03); mix(kap, 0xc98f6d, huid); G[kap & (huid > .5)] = .45; F[kap & (huid > .5)] = 0; mix(kap, 0x0b1418, np.exp(-((ge + .03) / .03) ** 2) * (hf > .03) * .8)
v = fbm(16); C[pk] *= (.80 + .40 * v)[pk, None]; mix(pk, 0x6f93a3, rand * .20 * (.4 + ns(60))); C[pk] *= (1 - .45 * hol)[pk, None]; mix(pk, 0x86a3a6, s_(.60, .78, fbm(34, 2)) * .10)                       # verbleekt neopreen en zout
# ---- flessen ----
f = is_('fles'); mix(f, 0x1b2024, s_(.0012, 0, np.abs(z - .372) - .013)); mix(f, 0xf3efe2, s_(.0010, 0, np.abs(z - .230) - .026)); mix(f, 0x1f5f8a, s_(.0008, 0, np.abs(z - .230) - .0065)); mix(f, 0x24343c, s_(.0008, 0, np.abs(z - .230) - .021) * (np.sin(z * 2 * np.pi / .0058) > .1) * s_(.012, .016, np.abs(z - .230)) * (ns(150, 1) > .30) * .75)
kr = s_(.80, .87, map_coordinates(LAT, [x * 90, y * 90, z * 7], order=1, mode='grid-wrap')) * (ns(11, 4) > .45); mix(f, 0xc9cfcf, kr * .55); mix(f, 0x7d5a22, s_(.62, .8, fbm(22, 5)) * .30); mix(f, 0x8a969a, s_(.05, .015, np.abs(z - .018) - .0) * s_(.5, .7, fbm(60, 1)) * .8); G[f] -= .28 * s_(.5, .8, fbm(22, 5))[f]
# ---- staal, stof, banden, kunststof ----
m = is_('staal'); C[m] *= (.72 + .5 * fbm(40))[m, None]; mix(m, 0x4f7f77, s_(.62, .8, fbm(28, 3)) * .5 * (1 - rand)); mix(m, 0xe6ecec, rand * .6)
m = is_('stof'); C[m] *= (.75 + .5 * fbm(20))[m, None]; mix(m, 0x5c7480, rand * .22)
m = is_('band'); C[m] *= (.8 + .3 * (np.sin((x + y + z) * 2 * np.pi / .0042) > 0) * .6 + .2 * ns(50))[m, None]; mix(m, 0x6d828c, rand * .30)
for n in ('kunststof', 'rubber', 'siliconen', 'voetstuk', 'slang'): m = is_(n); C[m] *= (.78 + .44 * fbm(30))[m, None]; mix(m, 0x72838a, rand * .28)
om_ = is_('vin') & (z < -1.772); m = is_('voetstuk'); bies(m, s_(.0025, .0015, np.abs(z + 1.243) - .004)); m = is_('rubber') & (z < .08) & (y > .1); mix(m, 0x3a464c, s_(.6, .8, fbm(30)) * .4)
m = is_('warm'); C[m] *= (.8 + .3 * fbm(40))[m, None]; mix(m, 0xffc79a, rand * .35)
# ---- vinnen: oranje naar dieprood, lichte balken, afgesleten punt ----
m = is_('vin'); t = np.clip((-1.150 - z) / .665, 0, 1); C[m] = (lin(0xf58a46) * (1 - t[:, None]) + lin(0xa83428) * t[:, None])[m]; w = .047 + .065 * np.sin(np.clip(t * 1.25, 0, 1) * np.pi / 2) ** 1.1; u = np.abs((ax - (.1205 + (-1.0 - z) * .010)) / w); rail = np.exp(-((u - .955) / .045) ** 2) + np.exp(-((u - .42) / .036) ** 2); mix(m, 0xffa65c, np.clip(rail, 0, 1) * .85); LICHT[m] = np.exp(-((u - .955) / .040) ** 4)[m]; C[m] *= (.86 + .3 * fbm(18))[m, None]
mix(m, 0xf3d3b4, s_(.93, 1.0, t) * s_(.35, .6, fbm(40)) * .5); mix(m, 0xf6efe2, kr * .2); lg = np.maximum(np.abs(u * w) / .020, np.abs(t - .30) / .055); mix(m & (y > -.004), 0x2a1712, s_(1.0, .93, lg) * s_(.60, .67, lg) * .85 + s_(.40, .34, lg) * .85)                          # merkteken
# ---- masker: iemand achter glas ----
m = is_('glas'); k = s_(.25, .7, fbm(9)); C[m] = lin(0x7a5a48); oog = np.sqrt(((ax - .031) / .017) ** 2 + ((hu - .017) / .0085) ** 2); mix(m, 0xf2eee6, s_(1.1, .9, oog)); mix(m, 0x3a2416, s_(1.0, .85, np.sqrt((ax - .031) ** 2 + (hu - .017) ** 2) / .0078)); mix(m, 0x2a1a12, np.exp(-((hu - .033 + 7 * (ax - .034) ** 2) / .0032) ** 2) * (ax > .012) * (ax < .054)); mix(m, 0x6fc4cf, .42 + .25 * s_(-.02, .05, hu)); mix(m, 0xe8ffff, .55 * s_(.0060, .0045, np.abs(x + .45 * hu - .028)) + .4 * s_(.0025, .0015, np.abs(x + .45 * hu - .012)))
G = np.clip(G - .12 * hol + .08 * (fbm(50, 8) - .5), .05, 1); C = np.clip(C, 0, 1)
aov = np.where(is_('vin') | is_('glas') | is_('lampglas'), 1, ao[vol]); ao[vol] = aov
C *= (.62 + .38 * np.clip(ao[vol] * 1.1, 0, 1))[:, None] ** .6
def full(a, fill=0): o = np.zeros((S, S) + a.shape[1:], np.float32); o[vol] = a; return o
near = distance_transform_edt(~vol, return_indices=True)[1]; pad = lambda im: im[near[0], near[1]]
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def save(n, im, size, qual): i = Image.fromarray((np.clip(im[::-1], 0, 1) * 255 + .5).astype(np.uint8)); i = i.resize((size, size), Image.LANCZOS) if size != S else i; i.save(f'{OUT}/duiker-{n}.webp', quality=qual, method=6); print(n, os.path.getsize(f'{OUT}/duiker-{n}.webp') // 1024, 'kB')
nv_ = nor[vol]; nv_[om_ | is_('glas')] = (.5, .5, 1); nor[vol] = nv_; nor[~vol] = (.5, .5, 1); save('kleur', srgb(pad(full(C))), S, 84); save('normaal', pad(nor), S, 88); save('stof', pad(np.dstack([full(G), full(LICHT), np.where(vol, ao, 1)])), S // 2, 84)
