"""Snijpatroon van het pak: afstanden tot de naden. Gedeeld door de sculptuur (groef) en de verf (kleur)."""
import numpy as np
def paneel(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    arm = (x > 0.17 + 0.9 * np.clip(0.42 - z, 0, 0.12)) & (z < 0.56) & (z > -0.3) & ((x > 0.235) | (z > 0.3)); been = (z < -0.13) & ~arm; romp = ~arm & ~been & (z < 0.6)
    rand = 0.098 + 0.35 * np.maximum(np.abs(z - 0.17) - 0.10, 0) ** 1.4 * (z > -0.13) + 0.02 * (y < 0) * np.clip((z + 0.13) / 0.1, 0, 1) + 1.6 * np.maximum(z - 0.44, 0) ** 1.3
    rand = np.where(z <= -0.13, 0.135 + 0.010 * np.clip((-0.13 - z) / 0.8, 0, 1), rand)
    zij = np.where(romp | been, x - rand, np.nan)                                                                  # > 0: donker zijpaneel, van oksel tot enkel
    bin_ = np.where(been, (0.070 + (-0.13 - z) * 0.052) - 0.075 * np.exp((z + 0.13) / 0.055) - x, np.nan)          # > 0: donker binnenbeen
    knie = np.where(been & (y < 0.012), 1 - np.sqrt(((x - 0.114) / 0.050) ** 2 + ((z + 0.590) / 0.098) ** 2), np.nan)       # > 0: kniestuk
    return dict(arm=arm, been=been, romp=romp, zij=zij, bin=bin_, knie=knie, mouw=np.where(arm, 0.262 - z - 0.25 * (x - 0.33), np.nan), laars=-0.975 - z, kap=z + 0.30 * y - 0.612)
