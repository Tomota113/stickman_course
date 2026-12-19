import { GHOSTS_STORAGE_KEY } from './constants';
import type { GhostFrame, GhostRecording, TrackId } from './types';

export function sampleGhostFrame(recording: GhostRecording | null, time: number): GhostFrame | null {
  if (!recording || recording.frames.length === 0) return null;
  const frames = recording.frames;
  if (time <= frames[0].t) return frames[0];
  if (time >= frames[frames.length - 1].t) return frames[frames.length - 1];

  // Binary search for bracketing frames
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= time) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(0.0001, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (time - a.t) / span));
  return {
    t: time,
    x: a.x + (b.x - a.x) * alpha,
    y: a.y + (b.y - a.y) * alpha,
    facing: alpha < 0.5 ? a.facing : b.facing,
    onGround: alpha < 0.5 ? a.onGround : b.onGround,
    sliding: alpha < 0.5 ? a.sliding : b.sliding,
    vaulting: alpha < 0.5 ? a.vaulting : b.vaulting,
    rolling: alpha < 0.5 ? a.rolling : b.rolling,
  };
}

export function loadGhost(trackId: TrackId): GhostRecording | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GHOSTS_STORAGE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Partial<Record<TrackId, GhostRecording>>;
    const found = all[trackId];
    if (!found || !Array.isArray(found.frames) || found.frames.length === 0) return null;
    return found;
  } catch {
    return null;
  }
}

export function saveGhostIfFaster(trackId: TrackId, finishTime: number, frames: GhostFrame[]): boolean {
  if (typeof window === 'undefined' || frames.length < 4) return false;
  try {
    const raw = window.localStorage.getItem(GHOSTS_STORAGE_KEY);
    const all: Partial<Record<TrackId, GhostRecording>> = raw ? JSON.parse(raw) : {};
    const existing = all[trackId];
    if (existing && existing.finishTime <= finishTime) return false;

    // Downsample to at most 420 frames so localStorage stays lean (~18KB per track)
    const maxFrames = 420;
    const step = frames.length > maxFrames ? frames.length / maxFrames : 1;
    const compact: GhostFrame[] = [];
    for (let i = 0; i < frames.length; i += step) {
      const f = frames[Math.floor(i)];
      compact.push({
        t: Number(f.t.toFixed(2)),
        x: Math.round(f.x),
        y: Math.round(f.y),
        facing: f.facing,
        onGround: f.onGround,
        sliding: f.sliding,
        vaulting: f.vaulting,
        rolling: f.rolling,
      });
    }
    const last = frames[frames.length - 1];
    if (compact[compact.length - 1]?.t !== Number(last.t.toFixed(2))) {
      compact.push({
        t: Number(last.t.toFixed(2)),
        x: Math.round(last.x),
        y: Math.round(last.y),
        facing: last.facing,
        onGround: last.onGround,
        sliding: last.sliding,
        vaulting: last.vaulting,
        rolling: last.rolling,
      });
    }

    all[trackId] = { trackId, finishTime, frames: compact };
    window.localStorage.setItem(GHOSTS_STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
