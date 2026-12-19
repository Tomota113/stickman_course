import { useEffect, useState } from 'react';
import {
  Award,
  Check,
  CloudLightning,
  Compass,
  Dumbbell,
  Gift,
  PencilRuler,
  ScrollText,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CAMPAIGN_MISSIONS } from '../game/campaign';
import {
  BOT_DIFFICULTY_META,
  STICKMAN_APPEARANCES,
  STICKMAN_CLASS_META,
  WEATHER_OPTIONS,
  WORLD_THEMES,
} from '../game/constants';
import type { CustomMapDefinition } from '../game/customMaps';
import { getDailyMissions, type LevelInfo, type ProgressionState } from '../game/progression';
import { ARENA_LIST, TRACK_LIST, VECTOR_LIST } from '../game/tracks';
import type {
  BotDifficulty,
  CampaignMedal,
  GameMode,
  MatchModifiers,
  MatchType,
  StickmanClass,
  TrackId,
  WeatherKind,
  WorldTheme,
} from '../game/types';
import { InkCoinIcon, StickmanAvatar, StickRushLogo } from './StickIcons';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';

export type TitleDiscipline =
  | 'race'
  | 'arena'
  | 'survival'
  | 'tournament'
  | 'vector'
  | 'raid'
  | 'campaign';

interface TitleScreenProps {
  mode: GameMode;
  matchType: MatchType;
  tournamentMode: boolean;
  campaignMode: boolean;
  selectedCampaignId: string;
  trackId: TrackId;
  botDifficulty: BotDifficulty;
  stickClass: StickmanClass;
  worldTheme: WorldTheme;
  weather: WeatherKind;
  modifiers: MatchModifiers;
  progression: ProgressionState;
  levelInfo: LevelInfo;
  colorIndex: number;
  bestTime: number | null;
  coins: number;
  completedChallengesCount: number;
  totalChallengesCount: number;
  customMaps: CustomMapDefinition[];
  selectedCustomMapId: string | null;
  onSelectMode: (mode: GameMode) => void;
  onSelectDiscipline: (discipline: TitleDiscipline) => void;
  onSelectCampaignMission: (missionId: string) => void;
  onSelectTrack: (track: TrackId) => void;
  onSelectCustomMap: (map: CustomMapDefinition) => void;
  onSelectBotDifficulty: (difficulty: BotDifficulty) => void;
  onSelectClass: (stickClass: StickmanClass) => void;
  onSelectWorldTheme: (theme: WorldTheme) => void;
  onSelectWeather: (weather: WeatherKind) => void;
  onToggleModifier: (key: keyof MatchModifiers) => void;
  onClaimDailyChest: () => void;
  onSelectColor: (index: number) => void;
  onStart: () => void;
  onStartTraining: () => void;
  onOpenLobby: () => void;
  onOpenAtelier: () => void;
  onOpenEditor: () => void;
}

const CLASS_ORDER: StickmanClass[] = ['ninja', 'titan', 'acrobate', 'pyro'];

const MEDAL_BADGE: Record<CampaignMedal, { label: string; bg: string; text: string }> = {
  gold: { label: 'OR', bg: '#FDE047', text: '#141418' },
  silver: { label: 'ARGENT', bg: '#E2E8F0', text: '#141418' },
  bronze: { label: 'BRONZE', bg: '#FDBA74', text: '#141418' },
};

export function TitleScreen({
  mode,
  matchType,
  tournamentMode,
  campaignMode,
  selectedCampaignId,
  trackId,
  botDifficulty,
  stickClass,
  worldTheme,
  weather,
  modifiers,
  progression,
  levelInfo,
  colorIndex,
  bestTime,
  coins,
  completedChallengesCount,
  totalChallengesCount,
  customMaps,
  selectedCustomMapId,
  onSelectMode,
  onSelectDiscipline,
  onSelectCampaignMission,
  onSelectTrack,
  onSelectCustomMap,
  onSelectBotDifficulty,
  onSelectClass,
  onSelectWorldTheme,
  onSelectWeather,
  onToggleModifier,
  onClaimDailyChest,
  onSelectColor,
  onStart,
  onStartTraining,
  onOpenLobby,
  onOpenAtelier,
  onOpenEditor,
}: TitleScreenProps) {
  const [isShortLandscape, setIsShortLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight && window.innerHeight <= 540 : false,
  );
  const [showDailyMissions, setShowDailyMissions] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setIsShortLandscape(window.innerWidth > window.innerHeight && window.innerHeight <= 540);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const activeDiscipline: TitleDiscipline = campaignMode
    ? 'campaign'
    : tournamentMode
      ? 'tournament'
      : matchType === 'raid'
        ? 'raid'
        : matchType === 'vector'
          ? 'vector'
          : matchType === 'survival'
            ? 'survival'
            : matchType === 'arena'
              ? 'arena'
              : 'race';

  const isArenaStageList =
    activeDiscipline === 'arena' || activeDiscipline === 'survival' || activeDiscipline === 'raid';
  const isVectorList = activeDiscipline === 'vector';
  const stageList = isVectorList ? VECTOR_LIST : isArenaStageList ? ARENA_LIST : TRACK_LIST;
  const matchingCustomMaps = isVectorList
    ? []
    : customMaps.filter((m) => m.isArena === isArenaStageList);
  const activeCustomMap =
    trackId === 'custom'
      ? customMaps.find((m) => m.id === selectedCustomMapId) ?? matchingCustomMaps[0] ?? null
      : null;
  const activeStage = stageList.find((t) => t.id === trackId) ?? stageList[0];
  const activeClassMeta = STICKMAN_CLASS_META[stickClass];
  const selectedMission =
    CAMPAIGN_MISSIONS.find((m) => m.id === selectedCampaignId) ?? CAMPAIGN_MISSIONS[0];

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyMissions = getDailyMissions(todayKey);
  const dailyDoneCount = dailyMissions.filter(
    (m) => (progression.dailyProgress?.[m.id] ?? 0) >= m.target,
  ).length;
  const dailyChestClaimed = progression.dailyChestClaimedDate === todayKey;
  const dailyChestReady = dailyDoneCount >= dailyMissions.length && !dailyChestClaimed;

  const canPlayOnline = !tournamentMode && !campaignMode;

  const handlePrimaryAction = () => {
    if (mode === 'online' && canPlayOnline) {
      onOpenLobby();
    } else {
      onStart();
    }
  };

  const primaryCtaLabel =
    mode === 'online' && canPlayOnline
      ? 'Salon Multijoueur'
      : activeDiscipline === 'campaign'
        ? `Mission ${selectedMission.order}`
        : activeDiscipline === 'raid'
          ? 'Lancer le Raid'
          : activeDiscipline === 'vector'
            ? 'Lancer Vector'
            : activeDiscipline === 'tournament'
              ? 'Lancer le Tournoi'
              : activeDiscipline === 'survival'
                ? 'Lancer Survie & Boss'
                : activeDiscipline === 'arena'
                  ? 'Lancer la Bagarre'
                  : 'Lancer la Course';

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between ${
        isShortLandscape ? 'p-2 sm:px-3.5 sm:py-2' : 'p-3 sm:p-5 lg:p-7'
      }`}
    >
      <OfflineBanner />
      {/* Subtle warm paper negative-space veil so text stays crisp over live AI canvas */}
      <div
        className={`fixed inset-y-0 left-0 pointer-events-none ${
          isShortLandscape ? 'w-[min(94vw,810px)]' : 'w-full sm:w-[515px] lg:w-[555px]'
        }`}
        style={{
          background:
            'linear-gradient(90deg, rgba(246,242,232,0.97) 0%, rgba(246,242,232,0.93) 80%, rgba(246,242,232,0) 100%)',
        }}
      />

      <main
        className={`relative z-10 pointer-events-auto w-full max-h-[calc(100dvh-18px)] overflow-y-auto pr-1 ${
          isShortLandscape
            ? 'max-w-[775px] grid grid-cols-2 gap-x-3.5 gap-y-1 items-start'
            : 'max-w-[468px] pb-2 flex flex-col gap-2 mt-0.5'
        }`}
      >
        <div className={isShortLandscape ? 'flex flex-col gap-1.5 min-w-0' : 'contents'}>
          {/* Bespoke SVG Title Lockup */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <StickRushLogo className={isShortLandscape ? 'w-[148px] h-auto' : 'w-[196px] sm:w-[232px] h-auto'} />
              {!isShortLandscape && (
                <p className="mt-0.5 text-[11px] font-medium text-[#57534E] leading-snug max-w-[44ch]">
                  {activeDiscipline === 'campaign'
                    ? 'Campagne en 8 missions tactiques avec médailles Bronze, Argent et Or.'
                    : activeDiscipline === 'raid'
                      ? 'Raid Coop : fais équipe sans tir ami pour terrasser le Titan d’Encre.'
                      : activeDiscipline === 'vector'
                        ? 'Parkour fluide : enchaîne sauts-de-loup, glissades et roulades pour gonfler ton Flow.'
                        : activeDiscipline === 'survival'
                          ? 'Affronte des vagues tactiques et un Boss géant toutes les 3 vagues.'
                          : activeDiscipline === 'tournament'
                            ? 'Championnat en 3 manches (Parkour → Arène → Finale) aux points cumulés.'
                            : activeDiscipline === 'arena'
                              ? 'Duel tactique : endurance, parade, contre-attaque, armes et météo dynamique.'
                              : 'Parkour tactique : gère ton endurance, tes pièges, la météo et ton grappin.'}
                </p>
              )}
            </div>
            <button
              type="button"
              data-testid="daily-missions-btn"
              onClick={() => setShowDailyMissions((v) => !v)}
              className={`ink-btn px-2 py-1 rounded-md text-[10px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer ${
                dailyChestReady
                  ? 'bg-[#FDE047] text-[#141418] animate-pulse'
                  : 'bg-[#FAF7F0] text-[#141418]'
              }`}
            >
              <Gift className="w-3.5 h-3.5 text-[#E11D48]" />
              <span>Jour {dailyDoneCount}/3</span>
            </button>
          </div>

          {/* Collapsible Daily Missions & Bonus Chest Panel */}
          {showDailyMissions && (
            <div
              data-testid="daily-missions-panel"
              className="bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md p-2 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-display font-extrabold uppercase text-[#141418]">
                  Missions du jour ({dailyDoneCount}/3)
                </span>
                <button
                  type="button"
                  aria-label="Fermer les missions du jour"
                  onClick={() => setShowDailyMissions(false)}
                  className="p-0.5 hover:bg-[#EAE5DA] rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {dailyMissions.map((dm) => {
                const cur = Math.min(dm.target, progression.dailyProgress?.[dm.id] ?? 0);
                const done = cur >= dm.target;
                return (
                  <div key={dm.id} className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className={done ? 'text-[#16A34A] line-through' : 'text-[#141418]'}>
                        {dm.title}
                      </span>
                      <span className="font-mono-num text-[#57534E]">
                        {cur}/{dm.target} (+{dm.rewardCoins})
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#EAE5DA] border border-[#141418]/40 rounded-xs overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.round((cur / Math.max(1, dm.target)) * 100)}%`,
                          backgroundColor: done ? '#16A34A' : '#E11D48',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              <button
                type="button"
                data-testid="claim-daily-chest-btn"
                disabled={!dailyChestReady}
                onClick={onClaimDailyChest}
                className={`mt-0.5 py-1 px-2 rounded border-2 border-[#141418] text-[10px] font-extrabold flex items-center justify-center gap-1 ${
                  dailyChestReady
                    ? 'bg-[#FDE047] text-[#141418] cursor-pointer hover:bg-[#FACC15]'
                    : 'bg-[#EAE5DA] text-[#57534E] cursor-not-allowed'
                }`}
              >
                {dailyChestClaimed ? (
                  <>
                    <Check className="w-3 h-3 text-[#16A34A]" />
                    <span>Coffre du jour réclamé</span>
                  </>
                ) : (
                  <>
                    <Gift className="w-3 h-3 text-[#E11D48]" />
                    <span>
                      {dailyChestReady
                        ? 'Ouvrir le Coffre Bonus (+80 pièces)'
                        : 'Termine les 3 missions pour +80 pièces'}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* 7-Way Discipline Selector (Compact 2-row grid) */}
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Discipline</span>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
              {(
                [
                  { id: 'race', label: 'Course' },
                  { id: 'arena', label: 'Arène' },
                  { id: 'vector', label: 'Vector' },
                  { id: 'survival', label: 'Survie' },
                  { id: 'raid', label: 'Raid Boss' },
                  { id: 'tournament', label: 'Tournoi' },
                  { id: 'campaign', label: 'Campagne' },
                ] as const
              ).map((opt) => {
                const active = activeDiscipline === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-match-type={opt.id}
                    onClick={() => onSelectDiscipline(opt.id)}
                    className={`py-1 px-1 text-[11px] font-bold rounded whitespace-nowrap transition-colors cursor-pointer ${
                      opt.id === 'campaign' ? 'col-span-2' : ''
                    } ${
                      active
                        ? 'bg-[#E11D48] text-[#FAF7F0]'
                        : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode & Bot Difficulty compact row */}
          <div className="grid grid-cols-2 gap-1.5">
            {canPlayOnline ? (
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Joueurs</span>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
                  {(
                    [
                      { id: 'solo', label: 'Solo' },
                      { id: 'local2p', label: '2J' },
                      { id: 'online', label: 'Ligne' },
                    ] as const
                  ).map((opt) => {
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectMode(opt.id)}
                        className={`py-1 px-1 text-[11px] font-bold rounded whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141418] text-[#FAF7F0]'
                            : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Format</span>
                <div className="h-[32px] px-2 bg-[#FEF3C7] border-2 border-[#141418] rounded-md flex items-center gap-1 text-[11px] font-extrabold text-[#141418]">
                  {activeDiscipline === 'tournament' ? (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                      <span className="truncate">3 Manches · Pts</span>
                    </>
                  ) : (
                    <>
                      <ScrollText className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                      <span className="truncate">
                        {Object.keys(progression.campaignMedals).length}/{CAMPAIGN_MISSIONS.length} Médailles
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            {mode !== 'online' || !canPlayOnline ? (
              <div className="flex flex-col gap-0.5" data-testid="bot-difficulty-selector">
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Difficulté IA</span>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
                  {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((diffId) => {
                    const meta = BOT_DIFFICULTY_META[diffId];
                    const active = botDifficulty === diffId;
                    const activeBg =
                      diffId === 'easy'
                        ? 'bg-[#16A34A] text-[#FAF7F0]'
                        : diffId === 'normal'
                          ? 'bg-[#D97706] text-[#FAF7F0]'
                          : 'bg-[#E11D48] text-[#FAF7F0]';
                    return (
                      <button
                        key={diffId}
                        type="button"
                        data-bot-difficulty={diffId}
                        aria-pressed={active}
                        onClick={() => onSelectBotDifficulty(diffId)}
                        className={`py-1 px-1 text-[10px] font-bold rounded whitespace-nowrap transition-colors cursor-pointer ${
                          active ? activeBg : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Salon</span>
                <div className="h-[32px] px-2 bg-[#DBEAFE] border-2 border-[#141418] rounded-md flex items-center gap-1 text-[10px] font-extrabold text-[#141418]">
                  <Compass className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <span className="truncate">Chat + Revanche</span>
                </div>
              </div>
            )}
          </div>

          {/* 4-Class Stickman Selector */}
          <div className="flex flex-col gap-0.5" data-testid="class-selector">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Classe</span>
              <span className="text-[10px] font-bold text-[#141418] truncate">{activeClassMeta.shortPerk}</span>
            </div>
            <div className="grid grid-cols-4 gap-1 p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
              {CLASS_ORDER.map((cls) => {
                const meta = STICKMAN_CLASS_META[cls];
                const active = stickClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    data-stick-class={cls}
                    aria-pressed={active}
                    onClick={() => onSelectClass(cls)}
                    className={`py-1 px-1 text-[11px] font-bold rounded whitespace-nowrap transition-colors cursor-pointer ${
                      active ? 'bg-[#141418] text-[#FAF7F0]' : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                    }`}
                  >
                    {meta.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className={isShortLandscape ? 'flex flex-col gap-1.5 min-w-0 pt-0.5' : 'contents'}>
          {/* Stage / Campaign / Tournament Selector */}
          {campaignMode ? (
            <div
              data-testid="campaign-selector"
              className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-2 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-[#57534E]">
                <span>Campagne (8 Missions)</span>
                <span className="text-[#E11D48] truncate max-w-[55%]">Or : {selectedMission.goldLabel}</span>
              </div>
              <div
                className={`grid grid-cols-2 gap-1 overflow-y-auto pr-0.5 ${
                  isShortLandscape ? 'max-h-[96px]' : 'max-h-[132px]'
                }`}
              >
                {CAMPAIGN_MISSIONS.map((m) => {
                  const active = m.id === selectedMission.id;
                  const medal = progression.campaignMedals[m.id];
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-campaign-id={m.id}
                      onClick={() => onSelectCampaignMission(m.id)}
                      className={`text-left px-1.5 py-1 rounded border-2 text-[10px] font-bold flex items-center justify-between gap-1 cursor-pointer ${
                        active
                          ? 'bg-[#FEF3C7] border-[#141418] shadow-[1px_1px_0_#141418]'
                          : 'bg-[#FAF7F0] border-[#141418]/30 hover:border-[#141418]'
                      }`}
                    >
                      <span className="truncate text-[#141418]">{m.title}</span>
                      {medal ? (
                        <span
                          className="px-1 py-0.2 rounded text-[8px] font-extrabold border border-[#141418] shrink-0"
                          style={{ backgroundColor: MEDAL_BADGE[medal].bg, color: MEDAL_BADGE[medal].text }}
                        >
                          {MEDAL_BADGE[medal].label}
                        </span>
                      ) : (
                        <Award className="w-3 h-3 text-[#A8A29E] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] font-semibold text-[#57534E] leading-tight">
                Astuce : {selectedMission.tacticalTip}
              </p>
            </div>
          ) : tournamentMode ? (
            <div className="bg-[#FAF7F0] border-2 border-[#141418] rounded-md p-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                Circuit du Tournoi
              </span>
              <div className="grid grid-cols-3 gap-1 text-center">
                <div className="bg-[#EAE5DA] border border-[#141418] rounded px-1 py-1">
                  <div className="text-[9px] font-extrabold text-[#E11D48]">Manche 1</div>
                  <div className="text-[10px] font-bold text-[#141418] truncate">Cahier</div>
                </div>
                <div className="bg-[#EAE5DA] border border-[#141418] rounded px-1 py-1">
                  <div className="text-[9px] font-extrabold text-[#E11D48]">Manche 2</div>
                  <div className="text-[10px] font-bold text-[#141418] truncate">Dojo d’Encre</div>
                </div>
                <div className="bg-[#EAE5DA] border border-[#141418] rounded px-1 py-1">
                  <div className="text-[9px] font-extrabold text-[#E11D48]">Finale</div>
                  <div className="text-[10px] font-bold text-[#141418] truncate">Chantier</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">
                  {isVectorList
                    ? 'Parcours Vector (3 cartes)'
                    : activeDiscipline === 'raid'
                      ? 'Arène de Raid Coop'
                      : isArenaStageList
                        ? 'Arène'
                        : 'Parcours'}
                </span>
                {(activeDiscipline === 'race' || activeDiscipline === 'vector') &&
                  bestTime !== null &&
                  trackId !== 'custom' && (
                    <span className="text-[10px] font-mono-num font-bold text-[#0891B2]">
                      {activeDiscipline === 'vector' ? 'Fantôme' : 'Record'} · {bestTime.toFixed(1)}s
                    </span>
                  )}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {stageList.map((t) => {
                  const active = trackId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-track-id={t.id}
                      onClick={() => onSelectTrack(t.id)}
                      className={`text-center px-1.5 py-1.5 rounded-md border-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FAF7F0] border-[#141418] shadow-[2px_2px_0_#141418]'
                          : 'bg-[#FAF7F0]/70 border-[#141418]/30 hover:border-[#141418]'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-[#141418] truncate">{t.name}</div>
                    </button>
                  );
                })}
                {matchingCustomMaps.slice(0, 3).map((cm) => {
                  const active = trackId === 'custom' && selectedCustomMapId === cm.id;
                  return (
                    <button
                      key={cm.id}
                      type="button"
                      onClick={() => onSelectCustomMap(cm)}
                      className={`text-center px-1.5 py-1.5 rounded-md border-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FEF3C7] border-[#141418] shadow-[2px_2px_0_#141418]'
                          : 'bg-[#FEF3C7]/60 border-[#141418]/35 hover:border-[#141418]'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-[#141418] truncate">★ {cm.name}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] font-medium text-[#57534E] truncate">
                {activeDiscipline === 'raid'
                  ? 'Équipe alliée sans tir ami · Terrasse le Titan d’Encre !'
                  : activeCustomMap
                    ? `Map perso · ${activeCustomMap.name}`
                    : activeStage?.subtitle}
              </p>
            </div>
          )}

          {/* Dynamic World Theme + Weather & Tactical Modifiers */}
          {!campaignMode && (
            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex flex-col gap-0.5" data-testid="world-theme-selector">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E]">Ambiance</span>
                  <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
                    {WORLD_THEMES.map((meta) => {
                      const active = worldTheme === meta.id;
                      return (
                        <button
                          key={meta.id}
                          type="button"
                          data-world-theme={meta.id}
                          aria-pressed={active}
                          title={meta.label}
                          onClick={() => onSelectWorldTheme(meta.id)}
                          className={`py-1 px-0.5 text-[9px] font-bold rounded flex items-center justify-center gap-0.5 cursor-pointer ${
                            active ? 'bg-[#141418] text-[#FAF7F0]' : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full border border-[#FAF7F0]/80 shrink-0"
                            style={{ backgroundColor: meta.accent }}
                          />
                          <span className="truncate">{meta.label.slice(0, 4)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-0.5" data-testid="weather-selector">
                  <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E] flex items-center gap-1">
                    <CloudLightning className="w-3 h-3" /> Météo
                  </span>
                  <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
                    {WEATHER_OPTIONS.map((w) => {
                      const active = weather === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          data-weather={w.id}
                          aria-pressed={active}
                          title={w.hint}
                          onClick={() => onSelectWeather(w.id)}
                          className={`py-1 px-0.5 text-[9px] font-bold rounded truncate cursor-pointer ${
                            active ? 'bg-[#2563EB] text-[#FAF7F0]' : 'text-[#141418] hover:bg-[#FAF7F0]/70'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Match Modifiers Row */}
              <div className="flex items-center gap-1" data-testid="modifiers-selector">
                <span className="text-[9px] font-bold uppercase text-[#57534E] shrink-0">Règles :</span>
                {(
                  [
                    { key: 'lowGravity', label: 'Gravité -' },
                    { key: 'infiniteWeapons', label: 'Armes ∞' },
                    { key: 'oneHitKO', label: '1 Coup K.O.' },
                  ] as const
                ).map((mod) => {
                  const active = modifiers[mod.key];
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      data-modifier={mod.key}
                      aria-pressed={active}
                      onClick={() => onToggleModifier(mod.key)}
                      className={`px-1.5 py-0.5 text-[9px] font-extrabold rounded border border-[#141418] cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#E11D48] text-[#FAF7F0]'
                          : 'bg-[#FAF7F0] text-[#141418] hover:bg-[#EAE5DA]'
                      }`}
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stickman Fighter Picker + XP Level + Coins */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold tracking-wider uppercase text-[#57534E] truncate">
                Style · {STICKMAN_APPEARANCES[colorIndex].label}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  data-testid="title-level"
                  className="text-[10px] font-extrabold bg-[#DBEAFE] text-[#141418] border border-[#141418] px-1.5 py-0.5 rounded"
                >
                  Niv.{levelInfo.level} · {levelInfo.title}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono-num font-extrabold text-[#141418]">
                  <InkCoinIcon className="w-3.5 h-3.5" />
                  {coins}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {STICKMAN_APPEARANCES.map((app, idx) => {
                  const selected = idx === colorIndex;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      aria-label={`Choisir ${app.label}`}
                      onClick={() => onSelectColor(idx)}
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-md border-2 flex items-center justify-center cursor-pointer transition-transform ${
                        selected
                          ? 'bg-[#FAF7F0] border-[#141418] shadow-[2px_2px_0_#141418] -translate-y-0.5'
                          : 'bg-[#FAF7F0]/70 border-[#141418]/30 hover:border-[#141418]'
                      }`}
                    >
                      <StickmanAvatar
                        bodyColor={app.bodyColor}
                        scarfColor={app.scarfColor}
                        headStyle={app.headStyle}
                        className="w-6 h-6"
                      />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-testid="open-atelier-btn"
                onClick={onOpenAtelier}
                className="ink-btn bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#141418] font-bold text-[11px] px-2 py-1.5 rounded-md flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Atelier ({completedChallengesCount}/{totalChallengesCount})</span>
              </button>
            </div>
          </div>

          {/* Primary CTA + Editor + Training Dojo + PWA */}
          <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-start="true"
              onClick={handlePrimaryAction}
              className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-4 py-2 rounded-md whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              {activeDiscipline === 'raid' && <Shield className="w-4 h-4" />}
              <span>{primaryCtaLabel}</span>
            </button>
            <button
              type="button"
              data-testid="open-editor-btn"
              onClick={onOpenEditor}
              className="ink-btn bg-[#FAF7F0] hover:bg-[#EAE5DA] text-[#141418] font-bold text-[11px] px-2.5 py-2 rounded-md flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <PencilRuler className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Éditeur</span>
            </button>
            <button
              type="button"
              data-testid="start-training-btn"
              onClick={onStartTraining}
              className="ink-btn bg-[#FAF7F0] hover:bg-[#EAE5DA] text-[#141418] font-bold text-[11px] px-2.5 py-2 rounded-md flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Dumbbell className="w-3.5 h-3.5 text-[#16A34A]" />
              <span>Dojo</span>
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </main>

      {/* Bottom Safe-Margin Single-Line Borderless Control Hint (hidden in compact mobile landscape) */}
      {!isShortLandscape && (
        <footer className="relative z-10 pointer-events-none">
          <p className="inline-block max-w-full bg-[#F6F2E8]/85 px-2 py-0.5 rounded text-[11px] font-semibold text-[#141418]/85 whitespace-nowrap overflow-hidden text-ellipsis">
            {mode === 'local2p'
              ? 'J1 : Q/D Courir · Espace Saut · S Bas · F Coup · E Piège · Shift Esquive · G Parade   |   J2 : Flèches · K Coup · L Piège'
              : 'Q/D Courir · Espace Saut / Grappin · S Bas · F Coup (Tenir = Lourd) · G Parade · Shift Esquive · E Piège · T Émote'}
          </p>
        </footer>
      )}
    </div>
  );
}

