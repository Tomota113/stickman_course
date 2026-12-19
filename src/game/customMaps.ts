import { CUSTOM_MAPS_STORAGE_KEY } from './constants';
import type {
  GrapplePoint,
  HumanCannon,
  JetpackPickup,
  Platform,
  TrackDefinition,
  TrapCrate,
  WorldTheme,
  Zipline,
} from './types';

export type EditorToolKind =
  | 'solid'
  | 'oneway'
  | 'destructible'
  | 'bounce'
  | 'boost'
  | 'hazard'
  | 'vault_box'
  | 'overhead_beam'
  | 'grapple'
  | 'jetpack'
  | 'cannon'
  | 'zipline'
  | 'crate'
  | 'erase';

export interface CustomMapItem {
  id: string;
  kind: Exclude<EditorToolKind, 'erase'>;
  x: number;
  y: number;
  w?: number;
  h?: number;
  x2?: number;
  y2?: number;
}

export interface CustomMapDefinition {
  id: string;
  name: string;
  isArena: boolean;
  theme: 'notebook' | 'blueprint' | 'studio';
  worldTheme?: WorldTheme;
  items: CustomMapItem[];
  updatedAt: number;
}

export function createStarterCustomMap(isArena: boolean): CustomMapDefinition {
  if (isArena) {
    return {
      id: `map_${Date.now()}`,
      name: 'Mon Arène Perso',
      isArena: true,
      theme: 'studio',
      updatedAt: Date.now(),
      items: [
        { id: 'c1', kind: 'solid', x: 140, y: 460, w: 780, h: 40 },
        { id: 'c2', kind: 'destructible', x: 380, y: 340, w: 280, h: 20 },
        { id: 'c3', kind: 'oneway', x: 160, y: 260, w: 180, h: 18 },
        { id: 'c4', kind: 'oneway', x: 700, y: 260, w: 180, h: 18 },
        { id: 'c5', kind: 'bounce', x: 480, y: 444, w: 96, h: 16 },
        { id: 'c6', kind: 'grapple', x: 520, y: 150 },
        { id: 'c7', kind: 'jetpack', x: 250, y: 225 },
        { id: 'c8', kind: 'crate', x: 780, y: 228 },
      ],
    };
  }
  return {
    id: `map_${Date.now()}`,
    name: 'Mon Parcours Perso',
    isArena: false,
    theme: 'notebook',
    updatedAt: Date.now(),
    items: [
      { id: 'r1', kind: 'solid', x: 0, y: 420, w: 620, h: 48 },
      { id: 'r2', kind: 'boost', x: 320, y: 408, w: 130, h: 14 },
      { id: 'r3', kind: 'destructible', x: 700, y: 390, w: 220, h: 20 },
      { id: 'r4', kind: 'grapple', x: 960, y: 220 },
      { id: 'r5', kind: 'solid', x: 1080, y: 360, w: 360, h: 44 },
      { id: 'r6', kind: 'cannon', x: 1320, y: 342 },
      { id: 'r7', kind: 'zipline', x: 1560, y: 200, x2: 2020, y2: 340 },
      { id: 'r8', kind: 'solid', x: 2000, y: 420, w: 680, h: 48 },
      { id: 'r9', kind: 'jetpack', x: 240, y: 375 },
      { id: 'r10', kind: 'crate', x: 1220, y: 328 },
    ],
  };
}

export function loadCustomMaps(): CustomMapDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomMapDefinition[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomMap(map: CustomMapDefinition): CustomMapDefinition[] {
  const existing = loadCustomMaps();
  const idx = existing.findIndex((m) => m.id === map.id);
  const next = idx >= 0
    ? existing.map((m, i) => (i === idx ? { ...map, updatedAt: Date.now() } : m))
    : [{ ...map, updatedAt: Date.now() }, ...existing].slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

export function deleteCustomMap(id: string): CustomMapDefinition[] {
  const next = loadCustomMaps().filter((m) => m.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

/**
 * Compiles a user-built CustomMapDefinition into a complete playable TrackDefinition.
 */
export function compileCustomMapToTrack(map: CustomMapDefinition): TrackDefinition {
  const platforms: Platform[] = [];
  const crates: TrapCrate[] = [];
  const grapplePoints: GrapplePoint[] = [];
  const jetpacks: JetpackPickup[] = [];
  const ziplines: Zipline[] = [];
  const cannons: HumanCannon[] = [];

  let maxRight = map.isArena ? 1040 : 1800;

  for (const item of map.items) {
    if (
      item.kind === 'solid' ||
      item.kind === 'oneway' ||
      item.kind === 'destructible' ||
      item.kind === 'bounce' ||
      item.kind === 'boost' ||
      item.kind === 'hazard' ||
      item.kind === 'vault_box' ||
      item.kind === 'overhead_beam'
    ) {
      const w =
        item.w ??
        (item.kind === 'vault_box'
          ? 52
          : item.kind === 'overhead_beam'
            ? 150
            : item.kind === 'bounce'
              ? 96
              : item.kind === 'boost'
                ? 120
                : 180);
      const h =
        item.h ??
        (item.kind === 'vault_box'
          ? 34
          : item.kind === 'overhead_beam'
            ? 24
            : item.kind === 'solid'
              ? 40
              : 18);
      platforms.push({
        id: `custom_${item.id}`,
        x: item.x,
        y: item.y,
        baseX: item.x,
        baseY: item.y,
        w,
        h,
        kind: item.kind,
        hp: item.kind === 'destructible' ? 2 : undefined,
        maxHp: item.kind === 'destructible' ? 2 : undefined,
        broken: false,
        respawnTimer: 0,
      });
      maxRight = Math.max(maxRight, item.x + w);
    } else if (item.kind === 'crate') {
      crates.push({ id: `custom_${item.id}`, x: item.x, y: item.y, respawnTimer: 0 });
    } else if (item.kind === 'grapple') {
      grapplePoints.push({ id: `custom_${item.id}`, x: item.x, y: item.y, radius: 18 });
    } else if (item.kind === 'jetpack') {
      jetpacks.push({ id: `custom_${item.id}`, x: item.x, y: item.y, fuel: 3.4, respawnTimer: 0 });
    } else if (item.kind === 'cannon') {
      cannons.push({
        id: `custom_${item.id}`,
        x: item.x,
        y: item.y,
        angle: -Math.PI * 0.28,
        power: 920,
        cooldown: 0,
      });
    } else if (item.kind === 'zipline') {
      const x2 = item.x2 ?? item.x + 360;
      const y2 = item.y2 ?? item.y + 110;
      ziplines.push({ id: `custom_${item.id}`, x1: item.x, y1: item.y, x2, y2 });
      maxRight = Math.max(maxRight, x2 + 120);
    }
  }

  // Always guarantee safe spawn ground so a custom map is never unplayable
  if (!platforms.some((p) => p.x <= 180 && p.x + p.w >= 140)) {
    platforms.unshift({
      id: 'custom_safe_spawn',
      x: 0,
      y: 440,
      baseX: 0,
      baseY: 440,
      w: 360,
      h: 44,
      kind: 'solid',
    });
  }

  if (map.isArena) {
    return {
      id: 'custom',
      name: map.name || 'Arène Perso',
      subtitle: 'Arène créée dans l’éditeur Stick Rush',
      isArena: true,
      arenaBounds: { minX: 40, maxX: 1060, minY: -180, maxY: 700 },
      arenaSpawns: [
        { x: 240, y: 380 },
        { x: 440, y: 380 },
        { x: 640, y: 380 },
        { x: 820, y: 380 },
      ],
      length: 1100,
      spawnX: 240,
      spawnY: 380,
      deathY: 740,
      minY: -220,
      theme: map.theme,
      platforms,
      crates,
      checkpoints: [],
      jetpacks,
      grapplePoints,
      ziplines,
      cannons,
      props: [],
    };
  }

  const finishX = Math.max(1600, maxRight - 140);
  return {
    id: 'custom',
    name: map.name || 'Parcours Perso',
    subtitle: 'Parcours créé dans l’éditeur Stick Rush',
    isArena: false,
    length: finishX,
    spawnX: 120,
    spawnY: 360,
    deathY: 940,
    minY: -260,
    theme: map.theme,
    platforms,
    crates,
    checkpoints: [
      { x: 120, y: 360 },
      { x: Math.round(finishX * 0.5), y: 340 },
    ],
    jetpacks,
    grapplePoints,
    ziplines,
    cannons,
    props: [],
  };
}

export function encodeMapCode(map: CustomMapDefinition): string {
  const payload = {
    n: map.name.slice(0, 28),
    a: map.isArena ? 1 : 0,
    t: map.theme,
    wt: map.worldTheme ?? 'classic',
    i: map.items.slice(0, 80),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `SRMAP1:${btoa(binary)}`;
}

export function decodeMapCode(rawCode: string): CustomMapDefinition | null {
  try {
    const trimmed = rawCode.trim();
    if (!trimmed.startsWith('SRMAP1:')) return null;
    const b64 = trimmed.slice('SRMAP1:'.length);
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      n?: string;
      a?: number;
      t?: 'notebook' | 'blueprint' | 'studio';
      wt?: WorldTheme;
      i?: CustomMapItem[];
    };
    if (!parsed || !Array.isArray(parsed.i)) return null;
    return {
      id: `map_imp_${Date.now()}`,
      name: typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim().slice(0, 28) : 'Carte Importée',
      isArena: Boolean(parsed.a),
      theme: parsed.t === 'blueprint' || parsed.t === 'studio' ? parsed.t : 'notebook',
      worldTheme: parsed.wt ?? 'classic',
      items: parsed.i.filter((it) => it && typeof it.x === 'number' && typeof it.y === 'number'),
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
