import type {
  BotDifficulty,
  CampaignMedal,
  MatchModifiers,
  MatchType,
  RaceSummary,
  TrackId,
  WeatherKind,
  WorldTheme,
} from './types';

export interface CampaignMission {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  tacticalTip: string;
  matchType: MatchType;
  trackId: TrackId;
  worldTheme: WorldTheme;
  weather: WeatherKind;
  botDifficulty: BotDifficulty;
  modifiers?: Partial<MatchModifiers>;
  bronzeLabel: string;
  silverLabel: string;
  goldLabel: string;
  rewardCoins: { bronze: number; silver: number; gold: number };
  evaluateMedal: (summary: RaceSummary) => CampaignMedal | null;
}

const MEDAL_RANK: Record<CampaignMedal, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function compareMedals(a: CampaignMedal | undefined, b: CampaignMedal | null): boolean {
  if (!b) return false;
  if (!a) return true;
  return MEDAL_RANK[b] > MEDAL_RANK[a];
}

export const CAMPAIGN_MISSIONS: CampaignMission[] = [
  {
    id: 'm1_initiation',
    order: 1,
    title: '1. Échauffement au Cahier',
    subtitle: 'Course tactique · Gère ton endurance',
    tacticalTip: 'Évite de spammer le Dash : garde de l’endurance pour les sauts tendus.',
    matchType: 'race',
    trackId: 'cahier',
    worldTheme: 'classic',
    weather: 'clear',
    botDifficulty: 'easy',
    bronzeLabel: 'Terminer la course',
    silverLabel: 'Top 2 (< 95s)',
    goldLabel: '1er (< 78s)',
    rewardCoins: { bronze: 40, silver: 70, gold: 110 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p || p.finishTime === null) return null;
      if (p.rank === 1 && p.finishTime <= 78) return 'gold';
      if (p.rank <= 2 && p.finishTime <= 95) return 'silver';
      return 'bronze';
    },
  },
  {
    id: 'm2_vector_escape',
    order: 2,
    title: '2. Évasion Nocturne',
    subtitle: 'Vector · Enchaîne vaults et glissades',
    tacticalTip: 'Enchaîne les vaults et roulades pour monter ton multiplicateur de Flow.',
    matchType: 'vector',
    trackId: 'vector_rooftops',
    worldTheme: 'neon_night',
    weather: 'clear',
    botDifficulty: 'normal',
    bronzeLabel: 'Échapper au Traqueur',
    silverLabel: 'Score Flow >= 250',
    goldLabel: 'Score Flow >= 500 & 1er',
    rewardCoins: { bronze: 50, silver: 85, gold: 130 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p || p.finishTime === null) return null;
      const flow = summary.flowScore ?? 0;
      if (p.rank === 1 && flow >= 500) return 'gold';
      if (flow >= 250) return 'silver';
      return 'bronze';
    },
  },
  {
    id: 'm3_dojo_duel',
    order: 3,
    title: '3. Épreuve de la Parade',
    subtitle: 'Arène · Maîtrise parade & contre-attaque',
    tacticalTip: 'Utilise la Parade (G / PAR) pour récupérer +35 d’endurance et punir les coups lourds.',
    matchType: 'arena',
    trackId: 'dojo_encre',
    worldTheme: 'classic',
    weather: 'clear',
    botDifficulty: 'normal',
    bronzeLabel: 'Marquer 2 K.O.',
    silverLabel: 'Remporter l’Arène',
    goldLabel: '1er avec >= 4 K.O.',
    rewardCoins: { bronze: 55, silver: 90, gold: 140 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p) return null;
      if (p.rank === 1 && p.kosScored >= 4) return 'gold';
      if (p.rank === 1) return 'silver';
      if (p.kosScored >= 2) return 'bronze';
      return null;
    },
  },
  {
    id: 'm4_storm_bridge',
    order: 4,
    title: '4. Pont sous l’Orage',
    subtitle: 'Arène · Foudre & rafales tactiques',
    tacticalTip: 'Repère les colonnes jaunes avant l’éclair et pousse tes rivaux dedans !',
    matchType: 'arena',
    trackId: 'pont_suspendu',
    worldTheme: 'storm',
    weather: 'lightning',
    botDifficulty: 'normal',
    bronzeLabel: 'Survivre ou 2 K.O.',
    silverLabel: '1er sous l’orage',
    goldLabel: '1er sans perdre 2 vies',
    rewardCoins: { bronze: 60, silver: 100, gold: 155 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p) return null;
      if (p.rank === 1 && p.stocks >= 2) return 'gold';
      if (p.rank === 1) return 'silver';
      if (p.kosScored >= 2 || p.stocks >= 1) return 'bronze';
      return null;
    },
  },
  {
    id: 'm5_metro_ice',
    order: 5,
    title: '5. Métro Verglacé',
    subtitle: 'Vector · Glissades longues sur glace',
    tacticalTip: 'La glace prolonge l’élan : anticipe tes freinages et glisse sous les poutres.',
    matchType: 'vector',
    trackId: 'vector_metro',
    worldTheme: 'storm',
    weather: 'ice',
    botDifficulty: 'normal',
    bronzeLabel: 'Finir le métro',
    silverLabel: '1er (< 62s)',
    goldLabel: '1er (< 50s)',
    rewardCoins: { bronze: 65, silver: 110, gold: 165 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p || p.finishTime === null) return null;
      if (p.rank === 1 && p.finishTime <= 50) return 'gold';
      if (p.rank === 1 && p.finishTime <= 62) return 'silver';
      return 'bronze';
    },
  },
  {
    id: 'm6_one_hit_honor',
    order: 6,
    title: '6. Lame de Précision',
    subtitle: 'Arène · Un Coup K.O. (Tactique pure)',
    tacticalTip: 'Un seul coup suffit ! Ne fonce jamais tête baissée : feinte, esquive et punis.',
    matchType: 'arena',
    trackId: 'sommet_croquis',
    worldTheme: 'burnt_notebook',
    weather: 'wind',
    botDifficulty: 'hard',
    modifiers: { oneHitKO: true },
    bronzeLabel: '2 K.O. en 1 coup',
    silverLabel: 'Top 2 en 1 coup',
    goldLabel: 'Victoire parfaite (1er)',
    rewardCoins: { bronze: 75, silver: 120, gold: 185 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p) return null;
      if (p.rank === 1) return 'gold';
      if (p.rank <= 2) return 'silver';
      if (p.kosScored >= 2) return 'bronze';
      return null;
    },
  },
  {
    id: 'm7_skyline_flow',
    order: 7,
    title: '7. Gratte-Ciel Express',
    subtitle: 'Vector · Basse gravité & haute voltige',
    tacticalTip: 'Profite de la gravité réduite pour enchaîner grappins et passerelles supérieures.',
    matchType: 'vector',
    trackId: 'vector_skyline',
    worldTheme: 'neon_night',
    weather: 'wind',
    botDifficulty: 'hard',
    modifiers: { lowGravity: true },
    bronzeLabel: 'Franchir l’arrivée',
    silverLabel: '1er & Flow >= 350',
    goldLabel: '1er & Flow >= 650',
    rewardCoins: { bronze: 80, silver: 130, gold: 200 },
    evaluateMedal: (summary) => {
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p || p.finishTime === null) return null;
      const flow = summary.flowScore ?? 0;
      if (p.rank === 1 && flow >= 650) return 'gold';
      if (p.rank === 1 && flow >= 350) return 'silver';
      return 'bronze';
    },
  },
  {
    id: 'm8_titan_raid',
    order: 8,
    title: '8. Raid du Titan d’Encre',
    subtitle: 'Boss Raid Co-op · Abats le Colosse final',
    tacticalTip: 'Attends qu’il frappe dans le vide avant d’attaquer avec ton allié !',
    matchType: 'raid',
    trackId: 'usine_ressorts',
    worldTheme: 'burnt_notebook',
    weather: 'lightning',
    botDifficulty: 'hard',
    bronzeLabel: 'Vaincre le Titan',
    silverLabel: 'Vaincre avec >= 2 vies',
    goldLabel: 'Vaincre en < 55s & >= 2 vies',
    rewardCoins: { bronze: 110, silver: 170, gold: 260 },
    evaluateMedal: (summary) => {
      if (!summary.raidWon) return null;
      const p = summary.rankings.find((r) => r.isHuman);
      if (!p) return 'bronze';
      if (summary.duration <= 55 && p.stocks >= 2) return 'gold';
      if (p.stocks >= 2) return 'silver';
      return 'bronze';
    },
  },
];

export function getCampaignMission(id: string | null | undefined): CampaignMission | null {
  if (!id) return null;
  return CAMPAIGN_MISSIONS.find((m) => m.id === id) ?? null;
}
