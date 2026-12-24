import * as THREE from 'three';
import { EDGES, NAV } from './layout';

export const NODES = Object.fromEntries(Object.entries(NAV).map(([k, v]) => [k, new THREE.Vector3(...v)]));
const ADJ: Record<string, string[]> = {};
for (const [a, b] of EDGES) { (ADJ[a] ??= []).push(b); (ADJ[b] ??= []).push(a); }

export function nearest(p: THREE.Vector3, ok?: (n: THREE.Vector3) => boolean) {
  const l = Object.keys(NODES).sort((a, b) => NODES[a].distanceToSquared(p) - NODES[b].distanceToSquared(p));
  if (ok) for (const k of l.slice(0, 5)) if (ok(NODES[k])) return k;
  return l[0];
}
/** Kortste route door de navigatiegraaf (Dijkstra; het netwerk is klein). */
export function route(from: string, to: string): string[] {
  const dist: Record<string, number> = { [from]: 0 }, prev: Record<string, string> = {}, open = new Set([from]);
  while (open.size) {
    let u = ''; for (const k of open) if (!u || dist[k] < dist[u]) u = k;
    if (u === to) break; open.delete(u);
    for (const v of ADJ[u] ?? []) { const d = dist[u] + NODES[u].distanceTo(NODES[v]); if (d < (dist[v] ?? 1e9)) { dist[v] = d; prev[v] = u; open.add(v); } }
  }
  const p = [to]; while (p[0] !== from && prev[p[0]]) p.unshift(prev[p[0]]); return p;
}
