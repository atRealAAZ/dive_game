import { v3, clamp, lerp } from '../core/math';

/**
 * De hele wereld op één plek. y=0 is het wateroppervlak, 1 eenheid = 1 meter zwemmen.
 * De dieptemeter is samengedrukt: zie toDepth().
 *
 *   zone 0 rif          z  170 .. -165   y    0 .. -48
 *   zone 1 schemering   z -165 .. -430   y  -48 .. -158   (open kloof)
 *   zone 2 middernacht  z -425 .. -820   y -158 .. -292   (grotten)
 *   zone 3 afgrond      z -820 .. -1210  y -292 .. -445   (reuzenholte)
 */
export const ZONE_Y = [0, -48, -158, -292, -445];
export const ZONE_M = [0, 200, 1000, 4000, 10900];
export const BOTTOM_Y = -445;

export function toDepth(y: number) {
  for (let i = 0; i < 4; i++) {
    if (y >= ZONE_Y[i + 1] || i === 3) {
      const t = clamp((ZONE_Y[i] - y) / (ZONE_Y[i] - ZONE_Y[i + 1]), 0, 1.05);
      return lerp(ZONE_M[i], ZONE_M[i + 1], t);
    }
  }
  return 0;
}
export const zoneAt = (y: number) => (y > ZONE_Y[1] ? 0 : y > ZONE_Y[2] ? 1 : y > ZONE_Y[3] ? 2 : 3);

export const START = v3(0, -5, 124);

/** Grotkamers en gangen (zones 2 en 3). */
export const C = {
  mouth: v3(10, -143, -428),
  garden: v3(-30, -200, -515),
  whale: v3(70, -232, -640),
  vents: v3(-95, -250, -670),
  shrine3: v3(-5, -270, -775),
  abyss: v3(0, -372, -1015),
  pit: v3(0, -440, -1100),
};

/** Heiligdommen: xz-plaats plus kijkrichting; de hoogte volgt uit de bodem. */
export const SHRINES = [
  { id: 'h1', x: 0, z: -142, y: -30, need: 5, yaw: 0, color: 0xffc46b },
  { id: 'h2', x: 14, z: -392, y: -120, need: 5, yaw: 0, color: 0x6fd6ff },
  { id: 'h3', x: -5, z: -786, y: -262, need: 5, yaw: 0, color: 0xb58cff },
] as const;
export const HEART_NEED = 3;

/** Rustpunten buiten de heiligdommen. */
export const RESTS = [
  { id: 'r1', x: -70, z: -20, y: -8 },
  { id: 'r2', x: 78, z: -262, y: -85 },
  { id: 'r3', x: -20, z: -500, y: -200 },
  { id: 'r4', x: 48, z: -610, y: -228 },
  { id: 'r5', x: 0, z: -884, y: -345 },
  { id: 'r6', x: 18, z: -1022, y: -360 },
] as const;

/** Verborgen plekken met de lamp van een eerdere duiker. */
export const RELICS = [
  { id: 'd1', x: 62, y: -58, z: -181 },
  { id: 'd2', x: -172, y: -104, z: -300 },
  { id: 'd3', x: -118, y: -186, z: -546 },
  { id: 'd4', x: -212, y: -374, z: -1000 },
] as const;

/** Navigatiegraaf voor het lichtspoor dat verdwaalde duikers helpt (en voor de testbot). */
export const NAV: Record<string, [number, number, number]> = {
  start: [0, -8, 118], south: [6, -12, 70], coral: [8, -9, 18], kelpE: [-62, -14, -8], kelp: [-108, -20, -42],
  hill: [38, -13, 68], hillmouth: [58, -22, 59], hillcave: [80, -25, 50], east: [92, -14, -20], arch: [38, -22, -78], s1: [0, -30, -122], edge: [6, -27, -172],
  over: [6, -44, -196], ledge: [62, -54, -188], mid2: [0, -85, -250], wreckN: [70, -82, -240], wreck: [100, -84, -262], west2: [-92, -100, -290],
  cave2: [-134, -106, -300], pocket2: [-168, -106, -300], floorN: [0, -128, -300], s2: [14, -136, -374], mouth: [10, -143, -420],
  t0: [5, -165, -455], t0b: [-20, -186, -482], garden: [-30, -200, -515], pocketMouth: [-82, -196, -534], pocket3: [-112, -189, -545], t1: [-5, -208, -552], t1b: [35, -222, -588],
  whale: [70, -228, -632], whaleW: [4, -238, -650], t2: [-24, -243, -656], ventsE: [-52, -246, -661], vents: [-92, -248, -668], ventsS: [-95, -260, -705], t3: [-78, -265, -737],
  s3w: [-50, -266, -762], whaleS: [70, -246, -690], t4: [55, -256, -718], s3e: [34, -263, -748], s3: [-5, -264, -768], t5: [-5, -284, -806], t5b: [-5, -318, -832],
  gate4: [0, -335, -866], fields: [0, -372, -930], ring: [70, -372, -985], forestW: [-90, -376, -960], cave4: [-172, -379, -1000], pocket4: [-206, -378, -1000],
  temple: [0, -374, -1030], terrace: [0, -388, -1062], heart: [0, -424, -1100],
  // tussenpunten om bogen en ruïnes heen
  w0: [71, -13, 15], w1: [35, -21, -67], w2: [53, -18, -60], w3: [14, -25, -105], w4: [-32, -22, -98], w5: [-24, -89, -260], w6: [7, -130, -346], w7: [-9, -272, -802], w8: [51, -373, -973], w9: [-20, -374, -940], w10: [19, -375, -1021],
};
export const EDGES: [string, string][] = [
  ['start', 'south'], ['south', 'coral'], ['south', 'hill'], ['hill', 'hillmouth'], ['hillmouth', 'hillcave'], ['coral', 'kelpE'], ['kelpE', 'kelp'], ['hill', 'w0'], ['w0', 'east'],
  ['coral', 'w1'], ['w1', 'arch'], ['east', 'w2'], ['w2', 'arch'], ['arch', 'w3'], ['w3', 's1'], ['kelp', 'w4'], ['w4', 's1'], ['s1', 'edge'], ['edge', 'over'], ['over', 'ledge'], ['over', 'mid2'],
  ['mid2', 'wreckN'], ['wreckN', 'wreck'], ['mid2', 'w5'], ['w5', 'west2'], ['west2', 'cave2'], ['cave2', 'pocket2'], ['mid2', 'floorN'], ['west2', 'floorN'], ['floorN', 'w6'], ['w6', 's2'],
  ['s2', 'mouth'], ['mouth', 't0'], ['t0', 't0b'], ['t0b', 'garden'], ['garden', 'pocketMouth'], ['pocketMouth', 'pocket3'], ['garden', 't1'], ['t1', 't1b'], ['t1b', 'whale'],
  ['whale', 'whaleW'], ['whaleW', 't2'], ['t2', 'ventsE'], ['ventsE', 'vents'], ['vents', 'ventsS'], ['ventsS', 't3'], ['t3', 's3w'], ['s3w', 's3'],
  ['whale', 'whaleS'], ['whaleS', 't4'], ['t4', 's3e'], ['s3e', 's3'], ['s3', 'w7'], ['w7', 't5'], ['t5', 't5b'], ['t5b', 'gate4'], ['gate4', 'fields'],
  ['fields', 'w8'], ['w8', 'ring'], ['fields', 'w9'], ['w9', 'forestW'], ['forestW', 'cave4'], ['cave4', 'pocket4'], ['fields', 'temple'], ['ring', 'w10'], ['w10', 'temple'], ['temple', 'terrace'], ['terrace', 'heart'],
];
