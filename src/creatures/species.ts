export type Behaviour = 'school' | 'glide' | 'anemone' | 'burrow' | 'still' | 'crawl' | 'drift' | 'curious' | 'lurk' | 'vertical';
export interface Home { p: [number, number, number]; r: number; n: number }
export interface Species {
  id: string; name: string; zone: number; depth: string; fact: string; color: number;
  beh: Behaviour; speed: number; scale: number;
  /** Afstand waarop je kunt observeren, tijd die dat kost, en hoe schuw (0 = onverstoorbaar, 1 = zeer schuw). */
  obs: number; time: number; shy: number; rare?: boolean; homes: Home[];
}

export const SPECIES: Species[] = [
  // ---- zone 0: het rif ----
  { id: 'clownvis', name: 'Clownvis', zone: 0, depth: '1 – 15 m', color: 0xff8a3a, fact: 'Woont tussen giftige tentakels die alleen hem niet steken.', beh: 'anemone', speed: 1.1, scale: 1.15, obs: 7, time: 3.5, shy: 0.75, homes: [{ p: [8, -10, 40], r: 1.7, n: 4 }, { p: [-14, -14, 0], r: 1.7, n: 3 }, { p: [30, -14, 6], r: 1.7, n: 4 }, { p: [40, -24, -72], r: 1.7, n: 4 }, { p: [-34, -16, 30], r: 1.7, n: 3 }] },
  { id: 'doktersvis', name: 'Picassodoktersvis', zone: 0, depth: '2 – 40 m', color: 0x4f8cff, fact: 'Draagt aan de staart een vlijmscherp mesje, vandaar zijn naam.', beh: 'school', speed: 2.6, scale: 1, obs: 12, time: 3.5, shy: 0.3, homes: [{ p: [2, -9, 22], r: 34, n: 46 }, { p: [44, -20, -70], r: 28, n: 34 }, { p: [16, -11, 84], r: 24, n: 26 }, { p: [-58, -15, -10], r: 28, n: 30 }, { p: [74, -14, 26], r: 24, n: 28 }, { p: [-6, -22, -104], r: 26, n: 34 }] },
  { id: 'wimpelvis', name: 'Wimpelvis', zone: 0, depth: '2 – 75 m', color: 0xfff0a0, fact: 'Blijft vaak zijn leven lang bij dezelfde partner.', beh: 'school', speed: 1.7, scale: 1, obs: 8.5, time: 4, shy: 0.7, homes: [{ p: [62, -15, -26], r: 18, n: 6 }, { p: [-28, -13, 38], r: 18, n: 6 }, { p: [-52, -18, -112], r: 16, n: 5 }, { p: [-6, -14, 92], r: 20, n: 7 }, { p: [22, -16, -34], r: 20, n: 7 }] },
  { id: 'zeeschildpad', name: 'Groene zeeschildpad', zone: 0, depth: '0 – 110 m', color: 0xa8d078, fact: 'Vindt na tientallen jaren het strand terug waar ze geboren is.', beh: 'glide', speed: 1.9, scale: 1.1, obs: 12, time: 4.5, shy: 0.25, homes: [{ p: [0, -11, 66], r: 44, n: 1 }, { p: [92, -14, -14], r: 38, n: 1 }] },
  { id: 'manta', name: 'Reuzenmanta', zone: 0, depth: '0 – 120 m', color: 0xb8d8f0, fact: 'Heeft de grootste hersenen van alle vissen en herkent zichzelf.', beh: 'glide', speed: 3.2, scale: 1.15, obs: 19, time: 5, shy: 0.15, homes: [{ p: [22, -22, -118], r: 52, n: 1 }] },
  { id: 'zeepaardje', name: 'Zeepaardje', zone: 0, depth: '1 – 20 m', color: 0xffd060, fact: 'Bij deze vis raakt het mannetje zwanger.', beh: 'still', speed: 0, scale: 0.95, obs: 5.5, time: 4, shy: 0, rare: true, homes: [{ p: [-106, -30, -44], r: 2, n: 2 }, { p: [-120, -30, -34], r: 2, n: 1 }, { p: [-99, -30, -60], r: 2, n: 1 }] },
  { id: 'murene', name: 'Murene', zone: 0, depth: '5 – 50 m', color: 0xd8b860, fact: 'Heeft een tweede stel kaken achter in zijn keel.', beh: 'burrow', speed: 0.8, scale: 1.05, obs: 7.5, time: 4.5, shy: 0.6, rare: true, homes: [{ p: [92, -29.5, 45], r: 1, n: 1 }] },
  // ---- zone 1: de schemering ----
  { id: 'maanvis', name: 'Maanvis', zone: 1, depth: '30 – 480 m', color: 0xc8d8e8, fact: 'De zwaarste beenvis ter wereld, en toch eet hij vooral kwallen.', beh: 'glide', speed: 1.5, scale: 1.15, obs: 16, time: 5, shy: 0.2, homes: [{ p: [-24, -68, -214], r: 34, n: 1 }, { p: [48, -82, -306], r: 34, n: 1 }] },
  { id: 'bijlvis', name: 'Bijlvis', zone: 1, depth: '200 – 1.000 m', color: 0x9fe0ff, fact: 'Wist zijn eigen schaduw uit met lampjes op zijn buik.', beh: 'school', speed: 2.1, scale: 1.1, obs: 10, time: 4, shy: 0.45, homes: [{ p: [-24, -112, -296], r: 36, n: 70 }, { p: [46, -128, -362], r: 26, n: 50 }] },
  { id: 'nautilus', name: 'Nautilus', zone: 1, depth: '100 – 700 m', color: 0xf0c8a0, fact: 'Zwemt al 500 miljoen jaar achterstevoren door de zee.', beh: 'drift', speed: 0.5, scale: 1, obs: 8, time: 4.5, shy: 0.4, homes: [{ p: [-60, -98, -276], r: 12, n: 2 }, { p: [60, -98, -322], r: 12, n: 1 }, { p: [104, -84, -290], r: 14, n: 2 }] },
  { id: 'kamkwal', name: 'Kamkwal', zone: 1, depth: '0 – 2.700 m', color: 0xd0a0ff, fact: 'Zijn regenboog is geen licht, maar trillende haartjes.', beh: 'drift', speed: 0.45, scale: 1.1, obs: 8.5, time: 4, shy: 0, homes: [{ p: [4, -88, -262], r: 38, n: 6 }, { p: [-60, -118, -320], r: 26, n: 4 }] },
  { id: 'tonoogvis', name: 'Tonoogvis', zone: 1, depth: '600 – 800 m', color: 0x80ffb8, fact: 'Kijkt met groene ogen dwars door zijn eigen doorzichtige kop.', beh: 'lurk', speed: 0.8, scale: 1.15, obs: 7.5, time: 5, shy: 0.65, homes: [{ p: [-18, -139, -318], r: 14, n: 1 }, { p: [38, -139, -386], r: 14, n: 1 }] },
  { id: 'riemvis', name: 'Riemvis', zone: 1, depth: '200 – 1.000 m', color: 0xff7a80, fact: 'Wordt elf meter lang en staat rechtop in het water te wachten.', beh: 'vertical', speed: 0.7, scale: 1, obs: 15, time: 6, shy: 0.3, rare: true, homes: [{ p: [-112, -118, -330], r: 18, n: 1 }] },
  // ---- zone 2: middernacht ----
  { id: 'vampierinktvis', name: 'Vampierinktvis', zone: 2, depth: '600 – 1.200 m', color: 0xff6a6a, fact: 'Drinkt geen bloed, maar leeft van dwarrelend stof.', beh: 'drift', speed: 0.7, scale: 1.05, obs: 8.5, time: 4.5, shy: 0.35, homes: [{ p: [-46, -200, -522], r: 20, n: 2 }, { p: [104, -226, -640], r: 20, n: 1 }] },
  { id: 'dumbo', name: 'Dumbo-octopus', zone: 2, depth: '1.000 – 7.000 m', color: 0xffb8a0, fact: 'Fladdert met zijn oren en slikt zijn prooi in één hap door.', beh: 'curious', speed: 0.9, scale: 0.95, obs: 8, time: 4.5, shy: 0.2, homes: [{ p: [-8, -203, -506], r: 16, n: 1 }, { p: [-24, -262, -778], r: 18, n: 2 }] },
  { id: 'hengelvis', name: 'Hengelvis', zone: 2, depth: '1.000 – 4.000 m', color: 0xa0ffe0, fact: 'Het licht van haar hengel komt van levende bacteriën.', beh: 'lurk', speed: 0.9, scale: 1.2, obs: 9, time: 5, shy: 0.25, homes: [{ p: [128, -240, -652], r: 14, n: 1 }, { p: [16, -215, -570], r: 5, n: 1 }] },
  { id: 'pelikaanaal', name: 'Pelikaanaal', zone: 2, depth: '500 – 3.000 m', color: 0xff80b0, fact: 'Kan een prooi inslikken die groter is dan hijzelf.', beh: 'glide', speed: 1.3, scale: 1.25, obs: 10, time: 4.5, shy: 0.3, homes: [{ p: [-92, -246, -668], r: 26, n: 2 }] },
  { id: 'staatskwal', name: 'Staatskwal', zone: 2, depth: '700 – 1.000 m', color: 0xff9ad0, fact: 'Lijkt één dier, maar is een kolonie van duizenden.', beh: 'glide', speed: 0.8, scale: 1, obs: 18, time: 6, shy: 0, rare: true, homes: [{ p: [66, -213, -640], r: 34, n: 1 }] },
  { id: 'pissebed', name: 'Reuzenpissebed', zone: 2, depth: '170 – 2.500 m', color: 0xd8c8c0, fact: 'Kan jaren zonder eten, tot er een walvis naar beneden zinkt.', beh: 'crawl', speed: 0.35, scale: 1.25, obs: 6.5, time: 4, shy: 0, homes: [{ p: [66, -240, -640], r: 13, n: 8 }] },
  // ---- zone 3: de afgrond ----
  { id: 'lantaarndrager', name: 'Lantaarndrager', zone: 3, depth: '5.000 m en dieper', color: 0xffc36a, fact: 'Draagt negen lichten. Niemand weet voor wie.', beh: 'glide', speed: 2.2, scale: 1.15, obs: 19, time: 5.5, shy: 0.15, homes: [{ p: [-78, -368, -962], r: 44, n: 1 }, { p: [96, -368, -962], r: 38, n: 1 }] },
  { id: 'glasslang', name: 'Glasslang', zone: 3, depth: '6.000 m en dieper', color: 0x9ff0ff, fact: 'Zo doorzichtig dat je zijn gedachten ziet gloeien.', beh: 'glide', speed: 2.4, scale: 1.15, obs: 16, time: 5, shy: 0.35, homes: [{ p: [76, -374, -994], r: 30, n: 1 }, { p: [-60, -376, -1040], r: 28, n: 1 }] },
  { id: 'kroonwever', name: 'Kroonwever', zone: 3, depth: '7.000 m en dieper', color: 0xff90e0, fact: 'Weeft het licht dat hij vangt tot een net van kleur.', beh: 'drift', speed: 0.5, scale: 1.1, obs: 13, time: 5, shy: 0, homes: [{ p: [-104, -376, -988], r: 24, n: 3 }, { p: [116, -374, -1016], r: 24, n: 2 }] },
  { id: 'echovis', name: 'Echovis', zone: 3, depth: '8.000 m en dieper', color: 0x60ffe8, fact: 'Doet na wat hij ziet. Vandaag is dat jij.', beh: 'curious', speed: 3.4, scale: 1.1, obs: 10, time: 5, shy: 0.1, homes: [{ p: [2, -384, -962], r: 16, n: 2 }, { p: [0, -396, -1052], r: 18, n: 2 }] },
];

/** De drie grote wezens: geen soort om te observeren, wel iets om te overleven. */
export const GIANTS = [
  { id: 'witpunthaai', name: 'Oceanische witpunthaai', zone: 1, depth: '0 – 1.000 m', color: 0xc8d4d8, fact: 'Cirkelt eerst, twijfelt lang, en komt dan recht op je af.' },
  { id: 'reuzeninktvis', name: 'Reuzeninktvis', zone: 2, depth: '300 – 1.000 m', color: 0xff7a60, fact: 'Ogen zo groot als borden. Ze missen geen enkel licht.' },
  { id: 'slaper', name: 'De Slaper', zone: 3, depth: '10.900 m', color: 0xcdf0ff, fact: 'Joeg niet op jou, maar op het licht dat van hem was.' },
];
export const byId = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
export const ALL = [...SPECIES, ...GIANTS];
