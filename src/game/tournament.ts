import type { MatchType, RaceSummary, TrackId } from './types';

export interface TournamentStage {
  roundNumber: number;
  label: string;
  matchType: MatchType;
  trackId: TrackId;
}

export interface TournamentEntry {
  id: string;
  name: string;
  colorIndex: number;
  isHuman: boolean;
  points: number;
  roundRanks: number[];
}

export interface TournamentState {
  active: boolean;
  currentRoundIndex: number; // 0..stages.length-1
  stages: TournamentStage[];
  entries: TournamentEntry[];
  completed: boolean;
}

const RANK_POINTS = [10, 6, 4, 2];

export function createTournament(): TournamentState {
  const stages: TournamentStage[] = [
    { roundNumber: 1, label: 'Manche 1 · Grand Parkour', matchType: 'race', trackId: 'cahier' },
    { roundNumber: 2, label: 'Manche 2 · Bagarre Arène', matchType: 'arena', trackId: 'dojo_encre' },
    { roundNumber: 3, label: 'Finale · Chantier Vertical', matchType: 'race', trackId: 'chantier' },
  ];
  return {
    active: true,
    currentRoundIndex: 0,
    stages,
    entries: [],
    completed: false,
  };
}

export function applyTournamentRound(
  state: TournamentState,
  summary: RaceSummary,
): TournamentState {
  const map = new Map<string, TournamentEntry>();
  for (const e of state.entries) {
    map.set(e.id, { ...e, roundRanks: [...e.roundRanks] });
  }

  for (const row of summary.rankings) {
    const pts = RANK_POINTS[Math.max(0, Math.min(RANK_POINTS.length - 1, row.rank - 1))] ?? 1;
    const existing = map.get(row.id);
    if (existing) {
      existing.points += pts;
      existing.roundRanks.push(row.rank);
    } else {
      map.set(row.id, {
        id: row.id,
        name: row.name,
        colorIndex: row.colorIndex,
        isHuman: row.isHuman,
        points: pts,
        roundRanks: [row.rank],
      });
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return Number(b.isHuman) - Number(a.isHuman);
  });

  const isLastRound = state.currentRoundIndex >= state.stages.length - 1;
  return {
    ...state,
    entries: sorted,
    completed: isLastRound,
  };
}

export function advanceTournamentRound(state: TournamentState): TournamentState {
  if (state.completed) return state;
  return {
    ...state,
    currentRoundIndex: Math.min(state.stages.length - 1, state.currentRoundIndex + 1),
  };
}
