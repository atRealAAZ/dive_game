const KEY = 'diepte-save-v1';

export interface SaveData {
  species: string[];
  relics: string[];
  shrines: number;          // aantal ontwaakte heiligdommen
  checkpoint: string;
  ended: boolean;
  time: number;             // speeltijd in seconden
  rests: string[];           // rustpunten die al branden
  hints: string[];
  foe: number;              // teruggewonnen lichten bij de Dover (4 = verslagen)
  moments: string[];        // grote momenten die al zijn geweest
}
export interface Settings { sens: number; invertY: boolean; volume: number }

export const freshSave = (): SaveData => ({
  species: [], relics: [], shrines: 0, checkpoint: 'start', ended: false, time: 0, rests: [], hints: [], foe: 0, moments: [],
});

function read<T extends object>(key: string, base: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch { /* privémodus of kapotte opslag: gewoon opnieuw beginnen */ }
  return base;
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* spelen kan ook zonder opslag */ }
}
export const loadSave = () => read(KEY, freshSave());
export const writeSave = (s: SaveData) => write(KEY, s);
export const clearSave = () => { try { localStorage.removeItem(KEY); } catch { /* niets te wissen */ } };
export const loadSettings = () => read<Settings>(KEY + '-set', { sens: 1, invertY: false, volume: 0.8 });
export const writeSettings = (s: Settings) => write(KEY + '-set', s);
