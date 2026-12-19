import { compareMedals } from './campaign';
import type { AuraId, CampaignMedal, EmoteId, HatId, KoEffectId, RaceSummary, WeaponSkinId } from './types';

export const PROGRESSION_STORAGE_KEY = 'stick_rush_progression_v1';

export interface CosmeticItem<T extends string> {
  id: T;
  name: string;
  description: string;
  cost: number;
  accent: string;
  secondary?: string;
  unlockChallengeId?: string;
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  statKey: keyof ProgressionStats;
}

export interface ProgressionStats {
  matchesPlayed: number;
  wins: number;
  totalKOs: number;
  totalWeaponHits: number;
  bestCombo: number;
  barrelsExploded: number;
  racesFinished: number;
  perfectDodges: number;
  bossesDefeated: number;
  bestSurvivalWave: number;
  platformsBroken: number;
  ridesUsed: number;
  tournamentsWon: number;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  rewardCoins: number;
  kind: 'matches' | 'kos' | 'hits' | 'races' | 'dodges';
}

export interface LevelInfo {
  level: number;
  title: string;
  xpInLevel: number;
  xpNeeded: number;
  progress: number;
}

export interface ProgressionState {
  coins: number;
  xp?: number;
  dailyDate?: string;
  dailyProgress?: Record<string, number>;
  dailyClaimed?: string[];
  dailyChestClaimedDate?: string;
  stats: ProgressionStats;
  unlockedHats: HatId[];
  unlockedAuras: AuraId[];
  unlockedWeaponSkins: WeaponSkinId[];
  unlockedEmotes: EmoteId[];
  unlockedKoEffects: KoEffectId[];
  equippedHat: HatId;
  equippedAura: AuraId;
  equippedWeaponSkin: WeaponSkinId;
  equippedEmote: EmoteId;
  equippedKoEffect: KoEffectId;
  completedChallenges: string[];
  campaignMedals: Record<string, CampaignMedal>;
}

export interface MatchRewardSummary {
  coinsEarned: number;
  challengeBonusCoins: number;
  dailyBonusCoins?: number;
  xpEarned?: number;
  newlyCompletedChallenges: ChallengeDefinition[];
  totalCoinsAfter: number;
}

export const HAT_CATALOG: CosmeticItem<HatId>[] = [
  {
    id: 'none',
    name: 'Classique',
    description: 'Style stickman pur sans couvre-chef',
    cost: 0,
    accent: '#57534E',
  },
  {
    id: 'ninja',
    name: 'Bandeau Ninja',
    description: 'Rubans flottants style animation Flash',
    cost: 0,
    accent: '#E11D48',
  },
  {
    id: 'cowboy',
    name: 'Chapeau Lasso',
    description: 'Chapeau de hors-la-loi du cahier',
    cost: 80,
    accent: '#B45309',
  },
  {
    id: 'crown',
    name: 'Couronne Croquis',
    description: 'Pour les rois et reines de la bagarre',
    cost: 120,
    accent: '#F59E0B',
  },
  {
    id: 'samurai',
    name: 'Casque Kabuto',
    description: 'Armure samouraï dessinée à la plume',
    cost: 160,
    accent: '#DC2626',
  },
  {
    id: 'horns',
    name: 'Cornes d’Encre',
    description: 'Silhouette démoniaque ultra nerveuse',
    cost: 220,
    accent: '#7C3AED',
  },
  {
    id: 'wizard',
    name: 'Chapeau Mage',
    description: 'Pointu étoilé de sorcier du carnet',
    cost: 190,
    accent: '#2563EB',
  },
  {
    id: 'astronaut',
    name: 'Casque Spatial',
    description: 'Visière dorée taillée pour les îles célestes',
    cost: 260,
    accent: '#0EA5E9',
  },
];

export const AURA_CATALOG: CosmeticItem<AuraId>[] = [
  {
    id: 'none',
    name: 'Aucune',
    description: 'Silhouette épurée d’origine',
    cost: 0,
    accent: '#57534E',
  },
  {
    id: 'cape',
    name: 'Cape Héroïque',
    description: 'Grande cape qui claque au vent',
    cost: 100,
    accent: '#E11D48',
  },
  {
    id: 'ink_aura',
    name: 'Aura d’Encre',
    description: 'Volutes noires et éclaboussures vivantes',
    cost: 170,
    accent: '#141418',
  },
  {
    id: 'electric',
    name: 'Arcs Électriques',
    description: 'Éclairs bleutés façon anime shōnen',
    cost: 240,
    accent: '#2563EB',
  },
  {
    id: 'plasma',
    name: 'Halo Plasma',
    description: 'Anneaux cyan et magenta haute tension',
    cost: 280,
    accent: '#EC4899',
  },
  {
    id: 'rainbow',
    name: 'Prisme Encre',
    description: 'Traînée chromatique d’animateur légendaire',
    cost: 340,
    accent: '#F59E0B',
  },
];

export const WEAPON_SKIN_CATALOG: CosmeticItem<WeaponSkinId>[] = [
  {
    id: 'classic',
    name: 'Encre Brute',
    description: 'Finition carnet d’animation d’origine',
    cost: 0,
    accent: '#141418',
    secondary: '#E11D48',
  },
  {
    id: 'gold',
    name: 'Or Royal',
    description: 'Lame et marteau dorés dignes d’un champion',
    cost: 140,
    accent: '#F59E0B',
    secondary: '#FEF08A',
  },
  {
    id: 'neon',
    name: 'Néon Cyber',
    description: 'Contour électrique cyan & magenta lumineux',
    cost: 180,
    accent: '#06B6D4',
    secondary: '#EC4899',
  },
  {
    id: 'fire',
    name: 'Forge Ardente',
    description: 'Armes incandescentes chauffées au rouge vif',
    cost: 210,
    accent: '#EA580C',
    secondary: '#FDE047',
  },
  {
    id: 'ice',
    name: 'Cristal Glacé',
    description: 'Acier polaire bleu glacier ultra tranchant',
    cost: 210,
    accent: '#38BDF8',
    secondary: '#E0F2FE',
  },
];

export const EMOTE_CATALOG: CosmeticItem<EmoteId>[] = [
  { id: 'gg', name: 'GG !', description: 'Salutation fair-play en bulle BD', cost: 0, accent: '#059669' },
  { id: 'laugh', name: 'HAHA !', description: 'Éclat de rire provocateur', cost: 0, accent: '#F59E0B' },
  { id: 'flex', name: 'EZ !', description: 'Petite frime après un beau combo', cost: 90, accent: '#2563EB' },
  { id: 'taunt', name: 'VIENS !', description: 'Défie tes rivaux au corps à corps', cost: 110, accent: '#E11D48' },
  { id: 'panic', name: 'OUPS !', description: 'Parfait avant une chute mémorable', cost: 95, accent: '#7C3AED' },
  { id: 'crown', name: 'ROI !', description: 'Affiche ta couronne de champion', cost: 150, accent: '#D97706' },
];

export const KO_EFFECT_CATALOG: CosmeticItem<KoEffectId>[] = [
  { id: 'classic', name: 'Onde Classique', description: 'Anneau d’encre sobre à chaque K.O.', cost: 0, accent: '#141418' },
  { id: 'ink_burst', name: 'Giclée d’Encre', description: 'Éclaboussure géante façon studio Flash', cost: 120, accent: '#E11D48' },
  { id: 'lightning_ko', name: 'Éclair Doré', description: 'Foudre dorée radiante sur l’impact', cost: 165, accent: '#F59E0B' },
  { id: 'confetti', name: 'Confettis', description: 'Pluie festive multicolore sur le K.O.', cost: 140, accent: '#10B981' },
  { id: 'comic_boom', name: 'BD BOOM !', description: 'Étoile bande dessinée BOOM explosive', cost: 190, accent: '#EA580C' },
  { id: 'portal', name: 'Vortex Spatial', description: 'Portail dimensionnel violet et cyan', cost: 240, accent: '#7C3AED' },
];

export const CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'first_ko',
    title: 'Premier K.O.',
    description: 'Mettre 1 adversaire K.O. en Arène ou Survie',
    target: 1,
    rewardCoins: 60,
    statKey: 'totalKOs',
  },
  {
    id: 'combo_master',
    title: 'Furie en Chaîne',
    description: 'Réussir un combo de 4 coups consécutifs',
    target: 4,
    rewardCoins: 80,
    statKey: 'bestCombo',
  },
  {
    id: 'arsenal_ace',
    title: 'Maître de l’Arsenal',
    description: 'Toucher 5 fois avec des armes lâchées',
    target: 5,
    rewardCoins: 90,
    statKey: 'totalWeaponHits',
  },
  {
    id: 'pyromaniac',
    title: 'Chaos Explosif',
    description: 'Faire exploser 3 barils TNT',
    target: 3,
    rewardCoins: 75,
    statKey: 'barrelsExploded',
  },
  {
    id: 'arena_champ',
    title: 'Champion du Cahier',
    description: 'Remporter 1 partie (Arène ou Course)',
    target: 1,
    rewardCoins: 100,
    statKey: 'wins',
  },
  {
    id: 'speed_runner',
    title: 'Coureur Éclair',
    description: 'Terminer 1 course parkour complète',
    target: 1,
    rewardCoins: 85,
    statKey: 'racesFinished',
  },
  {
    id: 'reflex_ninja',
    title: 'Réflexe Parfait',
    description: 'Réussir 3 esquives parfaites au Dash',
    target: 3,
    rewardCoins: 110,
    statKey: 'perfectDodges',
  },
  {
    id: 'boss_slayer',
    title: 'Chasseur de Boss',
    description: 'Vaincre 1 Boss en mode Survie',
    target: 1,
    rewardCoins: 150,
    statKey: 'bossesDefeated',
  },
  {
    id: 'demolition',
    title: 'Démolisseur',
    description: 'Briser 5 plateformes destructibles',
    target: 5,
    rewardCoins: 95,
    statKey: 'platformsBroken',
  },
  {
    id: 'acrobat_rides',
    title: 'Cascadeur du Ciel',
    description: 'Utiliser 5 tyroliennes ou canons humains',
    target: 5,
    rewardCoins: 90,
    statKey: 'ridesUsed',
  },
  {
    id: 'survival_veteran',
    title: 'Survivant Vague 4',
    description: 'Atteindre la vague 4 en mode Survie',
    target: 4,
    rewardCoins: 130,
    statKey: 'bestSurvivalWave',
  },
  {
    id: 'grand_champion',
    title: 'Roi du Tournoi',
    description: 'Remporter 1 Mini-Tournoi complet',
    target: 1,
    rewardCoins: 180,
    statKey: 'tournamentsWon',
  },
];

const LEVEL_TITLES = [
  'Croquis Débutant',
  'Encreur Agile',
  'Sprinter du Cahier',
  'Dueliste Flash',
  'Acrobate Vector',
  'Maître de la Plume',
  'Légende d’Encre',
];

export function getLevelInfo(totalXp = 0): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeXp;
  while (remaining >= level * 120) {
    remaining -= level * 120;
    level++;
  }
  const xpNeeded = level * 120;
  const title = LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2))];
  return {
    level,
    title,
    xpInLevel: remaining,
    xpNeeded,
    progress: Math.max(0, Math.min(1, remaining / xpNeeded)),
  };
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyMissions(dateKey = getTodayKey()): DailyMission[] {
  const seed = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const pool: DailyMission[] = [
    { id: 'd_matches', title: 'Jouer 2 parties', target: 2, rewardCoins: 45, kind: 'matches' },
    { id: 'd_kos', title: 'Marquer 3 K.O.', target: 3, rewardCoins: 55, kind: 'kos' },
    { id: 'd_hits', title: 'Réussir 10 coups', target: 10, rewardCoins: 50, kind: 'hits' },
    { id: 'd_races', title: 'Terminer 1 course ou Vector', target: 1, rewardCoins: 50, kind: 'races' },
    { id: 'd_dodges', title: 'Réussir 2 esquives', target: 2, rewardCoins: 60, kind: 'dodges' },
  ];
  const picked: DailyMission[] = [];
  for (let i = 0; i < 3; i++) {
    picked.push(pool[(seed + i * 2) % pool.length]);
  }
  return picked;
}

export function createDefaultProgression(): ProgressionState {
  return {
    coins: 60,
    xp: 0,
    dailyDate: getTodayKey(),
    dailyProgress: {},
    dailyClaimed: [],
    dailyChestClaimedDate: '',
    stats: {
      matchesPlayed: 0,
      wins: 0,
      totalKOs: 0,
      totalWeaponHits: 0,
      bestCombo: 0,
      barrelsExploded: 0,
      racesFinished: 0,
      perfectDodges: 0,
      bossesDefeated: 0,
      bestSurvivalWave: 0,
      platformsBroken: 0,
      ridesUsed: 0,
      tournamentsWon: 0,
    },
    unlockedHats: ['none', 'ninja'],
    unlockedAuras: ['none'],
    unlockedWeaponSkins: ['classic'],
    unlockedEmotes: ['gg', 'laugh'],
    unlockedKoEffects: ['classic'],
    equippedHat: 'ninja',
    equippedAura: 'none',
    equippedWeaponSkin: 'classic',
    equippedEmote: 'gg',
    equippedKoEffect: 'classic',
    completedChallenges: [],
    campaignMedals: {},
  };
}

function hydrateProgression(parsed: Partial<ProgressionState>): ProgressionState {
  const fallback = createDefaultProgression();
  const stats: ProgressionStats = {
    ...fallback.stats,
    ...(parsed.stats ?? {}),
  };
  const unlockedHats = Array.isArray(parsed.unlockedHats)
    ? Array.from(new Set<HatId>(['none', 'ninja', ...parsed.unlockedHats]))
    : fallback.unlockedHats;
  const unlockedAuras = Array.isArray(parsed.unlockedAuras)
    ? Array.from(new Set<AuraId>(['none', ...parsed.unlockedAuras]))
    : fallback.unlockedAuras;
  const unlockedWeaponSkins = Array.isArray(parsed.unlockedWeaponSkins)
    ? Array.from(new Set<WeaponSkinId>(['classic', ...parsed.unlockedWeaponSkins]))
    : fallback.unlockedWeaponSkins;
  const unlockedEmotes = Array.isArray(parsed.unlockedEmotes)
    ? Array.from(new Set<EmoteId>(['gg', 'laugh', ...parsed.unlockedEmotes]))
    : fallback.unlockedEmotes;
  const unlockedKoEffects = Array.isArray(parsed.unlockedKoEffects)
    ? Array.from(new Set<KoEffectId>(['classic', ...parsed.unlockedKoEffects]))
    : fallback.unlockedKoEffects;
  const equippedHat: HatId =
    parsed.equippedHat && unlockedHats.includes(parsed.equippedHat) ? parsed.equippedHat : 'ninja';
  const equippedAura: AuraId =
    parsed.equippedAura && unlockedAuras.includes(parsed.equippedAura) ? parsed.equippedAura : 'none';
  const equippedWeaponSkin: WeaponSkinId =
    parsed.equippedWeaponSkin && unlockedWeaponSkins.includes(parsed.equippedWeaponSkin)
      ? parsed.equippedWeaponSkin
      : 'classic';
  const equippedEmote: EmoteId =
    parsed.equippedEmote && unlockedEmotes.includes(parsed.equippedEmote) ? parsed.equippedEmote : 'gg';
  const equippedKoEffect: KoEffectId =
    parsed.equippedKoEffect && unlockedKoEffects.includes(parsed.equippedKoEffect)
      ? parsed.equippedKoEffect
      : 'classic';
  return {
    coins:
      typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
        ? Math.max(0, Math.floor(parsed.coins))
        : fallback.coins,
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0,
    dailyDate: typeof parsed.dailyDate === 'string' ? parsed.dailyDate : fallback.dailyDate,
    dailyProgress: parsed.dailyProgress && typeof parsed.dailyProgress === 'object' ? parsed.dailyProgress : {},
    dailyClaimed: Array.isArray(parsed.dailyClaimed) ? parsed.dailyClaimed : [],
    dailyChestClaimedDate: typeof parsed.dailyChestClaimedDate === 'string' ? parsed.dailyChestClaimedDate : '',
    stats,
    unlockedHats,
    unlockedAuras,
    unlockedWeaponSkins,
    unlockedEmotes,
    unlockedKoEffects,
    equippedHat,
    equippedAura,
    equippedWeaponSkin,
    equippedEmote,
    equippedKoEffect,
    completedChallenges: Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges : [],
    campaignMedals: parsed.campaignMedals && typeof parsed.campaignMedals === 'object' ? parsed.campaignMedals : {},
  };
}

export function loadProgression(): ProgressionState {
  const fallback = createDefaultProgression();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return fallback;
    return hydrateProgression(JSON.parse(raw) as Partial<ProgressionState>);
  } catch {
    return fallback;
  }
}

export function saveProgression(state: ProgressionState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyMatchProgression(
  prev: ProgressionState,
  summary: RaceSummary,
  opts?: { tournamentWon?: boolean },
): { next: ProgressionState; reward: MatchRewardSummary } {
  const playerRow = summary.rankings.find((r) => r.isHuman) ?? summary.rankings[0];
  if (!playerRow || summary.matchType === 'training') {
    return {
      next: prev,
      reward: {
        coinsEarned: 0,
        challengeBonusCoins: 0,
        dailyBonusCoins: 0,
        xpEarned: 0,
        newlyCompletedChallenges: [],
        totalCoinsAfter: prev.coins,
      },
    };
  }

  const won = playerRow.rank === 1;
  const baseCoins = 20;
  const winBonus = won ? 35 : playerRow.rank === 2 ? 15 : 5;
  const actionBonus =
    playerRow.kosScored * 12 +
    Math.min(25, playerRow.hitsLanded * 2) +
    (playerRow.weaponHitsLanded ?? 0) * 4 +
    (playerRow.barrelsExploded ?? 0) * 8 +
    (playerRow.perfectDodges ?? 0) * 10 +
    (summary.bossesDefeated ?? 0) * 30 +
    (playerRow.maxCombo >= 3 ? playerRow.maxCombo * 5 : 0);

  const matchCoins = baseCoins + winBonus + actionBonus + (opts?.tournamentWon ? 60 : 0);

  const nextStats: ProgressionStats = {
    matchesPlayed: prev.stats.matchesPlayed + 1,
    wins: prev.stats.wins + (won ? 1 : 0),
    totalKOs: prev.stats.totalKOs + (playerRow.kosScored ?? 0),
    totalWeaponHits: prev.stats.totalWeaponHits + (playerRow.weaponHitsLanded ?? 0),
    bestCombo: Math.max(prev.stats.bestCombo, playerRow.maxCombo ?? 0),
    barrelsExploded: prev.stats.barrelsExploded + (playerRow.barrelsExploded ?? 0),
    racesFinished:
      prev.stats.racesFinished + (summary.matchType === 'race' && playerRow.finishTime !== null ? 1 : 0),
    perfectDodges: prev.stats.perfectDodges + (playerRow.perfectDodges ?? 0),
    bossesDefeated: prev.stats.bossesDefeated + (summary.bossesDefeated ?? 0),
    bestSurvivalWave: Math.max(prev.stats.bestSurvivalWave, summary.survivalWaveReached ?? 0),
    platformsBroken: prev.stats.platformsBroken + (playerRow.platformsBroken ?? 0),
    ridesUsed: prev.stats.ridesUsed + (playerRow.ridesUsed ?? 0),
    tournamentsWon: prev.stats.tournamentsWon + (opts?.tournamentWon ? 1 : 0),
  };

  const newlyCompleted: ChallengeDefinition[] = [];
  let challengeBonusCoins = 0;
  const completedSet = new Set(prev.completedChallenges);

  for (const ch of CHALLENGES) {
    if (!completedSet.has(ch.id) && nextStats[ch.statKey] >= ch.target) {
      completedSet.add(ch.id);
      newlyCompleted.push(ch);
      challengeBonusCoins += ch.rewardCoins;
    }
  }

  const totalCoinsAfter = prev.coins + matchCoins + challengeBonusCoins;

  // Award XP & Daily Mission progress
  const today = getTodayKey();
  const dailyProgress: Record<string, number> =
    prev.dailyDate === today ? { ...(prev.dailyProgress ?? {}) } : {};
  const dailyClaimed = new Set<string>(prev.dailyDate === today ? prev.dailyClaimed ?? [] : []);
  const missions = getDailyMissions(today);
  let dailyBonusCoins = 0;

  for (const m of missions) {
    let delta = 0;
    if (m.kind === 'matches') delta = 1;
    else if (m.kind === 'kos') delta = playerRow.kosScored ?? 0;
    else if (m.kind === 'hits') delta = playerRow.hitsLanded ?? 0;
    else if (m.kind === 'races') delta = (summary.matchType === 'race' || summary.matchType === 'vector') && playerRow.finishTime !== null ? 1 : 0;
    else if (m.kind === 'dodges') delta = playerRow.perfectDodges ?? 0;

    dailyProgress[m.id] = (dailyProgress[m.id] ?? 0) + delta;
    if (!dailyClaimed.has(m.id) && dailyProgress[m.id] >= m.target) {
      dailyClaimed.add(m.id);
      dailyBonusCoins += m.rewardCoins;
    }
  }

  const earnedXp = 40 + (won ? 55 : 20) + (playerRow.kosScored ?? 0) * 18 + (playerRow.hitsLanded ?? 0) * 4;

  const next: ProgressionState = {
    ...prev,
    coins: totalCoinsAfter + dailyBonusCoins,
    xp: (prev.xp ?? 0) + earnedXp,
    dailyDate: today,
    dailyProgress,
    dailyClaimed: Array.from(dailyClaimed),
    stats: nextStats,
    completedChallenges: Array.from(completedSet),
  };

  return {
    next,
    reward: {
      coinsEarned: matchCoins,
      challengeBonusCoins,
      dailyBonusCoins,
      xpEarned: earnedXp,
      newlyCompletedChallenges: newlyCompleted,
      totalCoinsAfter: next.coins,
    },
  };
}

export function unlockOrEquipHat(state: ProgressionState, hatId: HatId): ProgressionState {
  if (state.unlockedHats.includes(hatId)) {
    return { ...state, equippedHat: hatId };
  }
  const item = HAT_CATALOG.find((h) => h.id === hatId);
  if (!item || state.coins < item.cost) return state;
  return {
    ...state,
    coins: state.coins - item.cost,
    unlockedHats: [...state.unlockedHats, hatId],
    equippedHat: hatId,
  };
}

export function unlockOrEquipAura(state: ProgressionState, auraId: AuraId): ProgressionState {
  if (state.unlockedAuras.includes(auraId)) {
    return { ...state, equippedAura: auraId };
  }
  const item = AURA_CATALOG.find((a) => a.id === auraId);
  if (!item || state.coins < item.cost) return state;
  return {
    ...state,
    coins: state.coins - item.cost,
    unlockedAuras: [...state.unlockedAuras, auraId],
    equippedAura: auraId,
  };
}

export function unlockOrEquipWeaponSkin(state: ProgressionState, skinId: WeaponSkinId): ProgressionState {
  if (state.unlockedWeaponSkins.includes(skinId)) {
    return { ...state, equippedWeaponSkin: skinId };
  }
  const item = WEAPON_SKIN_CATALOG.find((s) => s.id === skinId);
  if (!item || state.coins < item.cost) return state;
  return {
    ...state,
    coins: state.coins - item.cost,
    unlockedWeaponSkins: [...state.unlockedWeaponSkins, skinId],
    equippedWeaponSkin: skinId,
  };
}

export function unlockOrEquipEmote(state: ProgressionState, emoteId: EmoteId): ProgressionState {
  if (state.unlockedEmotes.includes(emoteId)) {
    return { ...state, equippedEmote: emoteId };
  }
  const item = EMOTE_CATALOG.find((e) => e.id === emoteId);
  if (!item || state.coins < item.cost) return state;
  return {
    ...state,
    coins: state.coins - item.cost,
    unlockedEmotes: [...state.unlockedEmotes, emoteId],
    equippedEmote: emoteId,
  };
}

export function unlockOrEquipKoEffect(state: ProgressionState, effectId: KoEffectId): ProgressionState {
  if (state.unlockedKoEffects.includes(effectId)) {
    return { ...state, equippedKoEffect: effectId };
  }
  const item = KO_EFFECT_CATALOG.find((k) => k.id === effectId);
  if (!item || state.coins < item.cost) return state;
  return {
    ...state,
    coins: state.coins - item.cost,
    unlockedKoEffects: [...state.unlockedKoEffects, effectId],
    equippedKoEffect: effectId,
  };
}

export function applyCampaignMedal(
  state: ProgressionState,
  missionId: string,
  medal: CampaignMedal,
  rewardCoins: number,
): { next: ProgressionState; bonusCoins: number; improved: boolean } {
  const prevMedal = state.campaignMedals[missionId];
  if (!compareMedals(prevMedal, medal)) {
    return { next: state, bonusCoins: 0, improved: false };
  }
  const bonusCoins = !prevMedal ? rewardCoins : Math.round(rewardCoins * 0.45);
  return {
    next: {
      ...state,
      coins: state.coins + bonusCoins,
      campaignMedals: {
        ...state.campaignMedals,
        [missionId]: medal,
      },
    },
    bonusCoins,
    improved: true,
  };
}

export function claimDailyBonusChest(state: ProgressionState, today = getTodayKey()): { next: ProgressionState; bonus: number } {
  if (state.dailyDate !== today || state.dailyChestClaimedDate === today) {
    return { next: state, bonus: 0 };
  }
  const missions = getDailyMissions(today);
  const allDone = missions.every(
    (m) => (state.dailyClaimed ?? []).includes(m.id) || (state.dailyProgress?.[m.id] ?? 0) >= m.target,
  );
  if (!allDone) return { next: state, bonus: 0 };
  const bonus = 80;
  return {
    next: {
      ...state,
      coins: state.coins + bonus,
      dailyChestClaimedDate: today,
    },
    bonus,
  };
}

export function exportProfileCode(state: ProgressionState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `SRPROF1:${btoa(binary)}`;
}

export function importProfileCode(rawCode: string): ProgressionState | null {
  try {
    const trimmed = rawCode.trim();
    if (!trimmed.startsWith('SRPROF1:')) return null;
    const b64 = trimmed.slice('SRPROF1:'.length);
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<ProgressionState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.stats) return null;
    return hydrateProgression(parsed);
  } catch {
    return null;
  }
}
