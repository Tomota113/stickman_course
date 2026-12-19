import { useCallback, useEffect, useRef, useState } from 'react';
import { AtelierModal } from './components/AtelierModal';
import { EditorModal } from './components/EditorModal';
import { GameHUD, type HUDSnapshot } from './components/GameHUD';
import { LandscapeGuard, requestLandscapeFullscreen } from './components/LandscapeGuard';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { PauseModal, ResultsModal } from './components/StatusModals';
import { TitleScreen, type TitleDiscipline } from './components/TitleScreen';
import { soundFX } from './game/audio';
import { CAMPAIGN_MISSIONS, getCampaignMission } from './game/campaign';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  BEST_TIMES_STORAGE_KEY,
  BOT_DIFFICULTY_STORAGE_KEY,
  DEFAULT_AUDIO_SETTINGS,
  DEFAULT_MATCH_MODIFIERS,
  DEFAULT_TOUCH_LAYOUT,
  PHYSICS,
  STICKMAN_APPEARANCES,
  STICKMAN_CLASS_STORAGE_KEY,
  TOUCH_LAYOUT_STORAGE_KEY,
  WORLD_THEME_STORAGE_KEY,
} from './game/constants';
import {
  compileCustomMapToTrack,
  loadCustomMaps,
  type CustomMapDefinition,
} from './game/customMaps';
import { loadGhost, saveGhostIfFaster } from './game/ghost';
import { InputHub } from './game/inputHub';
import { MultiplayerClient } from './game/multiplayerClient';
import {
  applyCampaignMedal,
  applyMatchProgression,
  CHALLENGES,
  claimDailyBonusChest,
  getLevelInfo,
  loadProgression,
  saveProgression,
  unlockOrEquipAura,
  unlockOrEquipEmote,
  unlockOrEquipHat,
  unlockOrEquipKoEffect,
  unlockOrEquipWeaponSkin,
  type MatchRewardSummary,
  type ProgressionState,
} from './game/progression';
import { GameSimulation, type SimulationCallbacks } from './game/simulation';
import { renderSimulation } from './game/stickmanRenderer';
import {
  advanceTournamentRound,
  applyTournamentRound,
  createTournament,
  type TournamentState,
} from './game/tournament';
import type {
  AudioSettings,
  AuraId,
  BotDifficulty,
  CampaignMedal,
  EmoteId,
  GameMode,
  GameScreenState,
  HatId,
  KoEffectId,
  MatchModifiers,
  MatchType,
  RaceSummary,
  RoomChatMessage,
  RoomStatePayload,
  StickmanClass,
  TouchLayoutConfig,
  TrackDefinition,
  TrackId,
  WeaponSkinId,
  WeatherKind,
  WorldTheme,
} from './game/types';

function loadBotDifficulty(): BotDifficulty {
  try {
    const raw = window.localStorage.getItem(BOT_DIFFICULTY_STORAGE_KEY);
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'normal';
}

function loadStickClass(): StickmanClass {
  try {
    const raw = window.localStorage.getItem(STICKMAN_CLASS_STORAGE_KEY);
    if (raw === 'ninja' || raw === 'titan' || raw === 'acrobate' || raw === 'pyro') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'acrobate';
}

function loadWorldTheme(): WorldTheme {
  try {
    const raw = window.localStorage.getItem(WORLD_THEME_STORAGE_KEY);
    if (raw === 'classic' || raw === 'neon_night' || raw === 'storm' || raw === 'burnt_notebook') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'classic';
}

function loadAudioSettings(): AudioSettings {
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_AUDIO_SETTINGS.musicVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_AUDIO_SETTINGS.sfxVolume,
      vibrationLevel: parsed.vibrationLevel === 0 || parsed.vibrationLevel === 1 || parsed.vibrationLevel === 2 ? parsed.vibrationLevel : 1,
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function loadTouchLayout(): TouchLayoutConfig {
  try {
    const raw = window.localStorage.getItem(TOUCH_LAYOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TOUCH_LAYOUT };
    const parsed = JSON.parse(raw) as Partial<TouchLayoutConfig>;
    return {
      scale: typeof parsed.scale === 'number' ? Math.max(0.8, Math.min(1.25, parsed.scale)) : 1.0,
      offsetY: typeof parsed.offsetY === 'number' ? Math.max(0, Math.min(64, parsed.offsetY)) : 0,
      opacity: typeof parsed.opacity === 'number' ? Math.max(0.55, Math.min(1, parsed.opacity)) : 0.92,
      autoSprint: Boolean(parsed.autoSprint),
      customPositions: parsed.customPositions,
    };
  } catch {
    return { ...DEFAULT_TOUCH_LAYOUT };
  }
}

function loadBestTimes(): Partial<Record<TrackId, number>> {
  try {
    const raw = window.localStorage.getItem(BEST_TIMES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<TrackId, number>>) : {};
  } catch {
    return {};
  }
}

function saveBestTime(trackId: TrackId, seconds: number): { best: number; isNew: boolean } {
  const existing = loadBestTimes();
  const prev = existing[trackId];
  const isNew = prev === undefined || seconds < prev;
  const best = isNew ? seconds : prev;
  if (isNew) {
    existing[trackId] = seconds;
    try {
      window.localStorage.setItem(BEST_TIMES_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors
    }
  }
  return { best, isNew };
}

const INITIAL_HUD: HUDSnapshot = {
  matchType: 'race',
  rank: 1,
  totalRacers: 4,
  raceTime: 0,
  arenaTimeRemaining: 90,
  countdown: 3,
  raceStarted: false,
  combatTruceTimer: 0,
  survivalWave: 1,
  bossesDefeated: 0,
  survivalWaveBannerTimer: 0,
  activeBossName: null,
  activeBossHpRatio: 0,
  tournamentLabel: null,
  hp: 100,
  maxHp: 100,
  stamina: PHYSICS.MAX_STAMINA,
  maxStamina: PHYSICS.MAX_STAMINA,
  exhausted: false,
  flowCombo: 0,
  flowScore: 0,
  weather: 'clear',
  modifiers: { ...DEFAULT_MATCH_MODIFIERS },
  equippedEmote: 'gg',
  stocks: 3,
  kosScored: 0,
  aliveCount: 4,
  heldTrap: 'bomb',
  heldWeapon: null,
  weaponAmmo: 0,
  weaponMaxAmmo: 0,
  trapRegenProgress: 0,
  dashReadyRatio: 1,
  ultimateEnergy: 0,
  shieldCharges: 0,
  attackCharge: 0,
  jetpackFuel: 0,
  jetpackMaxFuel: PHYSICS.JETPACK_MAX_FUEL,
  jetpackActive: false,
  hitsLanded: 0,
  comboCount: 0,
  comboTimerRatio: 0,
  maxCombo: 0,
  p2HeldTrap: null,
  pins: [],
};

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('title');
  const [mode, setMode] = useState<GameMode>('solo');
  const [matchType, setMatchType] = useState<MatchType>('race');
  const [tournamentMode, setTournamentMode] = useState<boolean>(false);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [campaignMode, setCampaignMode] = useState<boolean>(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(CAMPAIGN_MISSIONS[0].id);
  const [trackId, setTrackId] = useState<TrackId>('cahier');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>(() => loadBotDifficulty());
  const [stickClass, setStickClass] = useState<StickmanClass>(() => loadStickClass());
  const [worldTheme, setWorldTheme] = useState<WorldTheme>(() => loadWorldTheme());
  const [weather, setWeather] = useState<WeatherKind>('clear');
  const [modifiers, setModifiers] = useState<MatchModifiers>(() => ({ ...DEFAULT_MATCH_MODIFIERS }));
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const [colorIndex, setColorIndex] = useState<number>(0);
  const [playerName, setPlayerName] = useState<string>('Stickman');
  const [muted, setMuted] = useState<boolean>(false);
  const [bestTimes, setBestTimes] = useState<Partial<Record<TrackId, number>>>(() => loadBestTimes());
  const [progression, setProgression] = useState<ProgressionState>(() => loadProgression());
  const [customMaps, setCustomMaps] = useState<CustomMapDefinition[]>(() => loadCustomMaps());
  const [selectedCustomMap, setSelectedCustomMap] = useState<CustomMapDefinition | null>(null);
  const [touchLayout, setTouchLayout] = useState<TouchLayoutConfig>(() => loadTouchLayout());
  const [showAtelier, setShowAtelier] = useState<boolean>(false);
  const [showEditor, setShowEditor] = useState<boolean>(false);
  const [hud, setHud] = useState<HUDSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RaceSummary | null>(null);
  const [matchReward, setMatchReward] = useState<MatchRewardSummary | null>(null);
  const [lastCampaignResult, setLastCampaignResult] = useState<{
    medal: CampaignMedal | null;
    bonusCoins: number;
  } | null>(null);
  const worldThemeRef = useRef<WorldTheme>(worldTheme);
  worldThemeRef.current = worldTheme;
  const weatherRef = useRef<WeatherKind>(weather);
  weatherRef.current = weather;
  const modifiersRef = useRef<MatchModifiers>(modifiers);
  modifiersRef.current = modifiers;
  const campaignModeRef = useRef<boolean>(campaignMode);
  campaignModeRef.current = campaignMode;
  const selectedCampaignIdRef = useRef<string>(selectedCampaignId);
  selectedCampaignIdRef.current = selectedCampaignId;
  const autoSprintRef = useRef<boolean>(Boolean(touchLayout.autoSprint));
  autoSprintRef.current = Boolean(touchLayout.autoSprint);

  useEffect(() => {
    soundFX.setVolumes(audioSettings.musicVolume, audioSettings.sfxVolume);
  }, [audioSettings]);

  useEffect(() => {
    soundFX.setWorldTheme(worldTheme);
  }, [worldTheme]);

  // Multiplayer room state
  const [wsConnected, setWsConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [roomChat, setRoomChat] = useState<RoomChatMessage[]>([]);
  const [rematchVotes, setRematchVotes] = useState<string[]>([]);
  const [roomError, setRoomError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const inputHubRef = useRef<InputHub>(new InputHub());
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const screenRef = useRef<GameScreenState>('title');
  const modeRef = useRef<GameMode>('solo');
  const matchTypeRef = useRef<MatchType>('race');
  const tournamentModeRef = useRef<boolean>(false);
  const tournamentRef = useRef<TournamentState | null>(null);
  const trackRef = useRef<TrackId>('cahier');
  const botDifficultyRef = useRef<BotDifficulty>(botDifficulty);
  const stickClassRef = useRef<StickmanClass>(stickClass);
  const colorRef = useRef<number>(0);
  const nameRef = useRef<string>('Stickman');
  const roomRef = useRef<RoomStatePayload | null>(null);
  const progressionRef = useRef<ProgressionState>(progression);
  const selectedCustomMapRef = useRef<CustomMapDefinition | null>(selectedCustomMap);
  const showAtelierRef = useRef<boolean>(false);
  const showEditorRef = useRef<boolean>(false);
  const portraitBlockingRef = useRef<boolean>(false);
  const redrawCanvasDirtyRef = useRef<boolean>(false);

  screenRef.current = screen;
  modeRef.current = mode;
  matchTypeRef.current = matchType;
  tournamentModeRef.current = tournamentMode;
  tournamentRef.current = tournament;
  trackRef.current = trackId;
  botDifficultyRef.current = botDifficulty;
  stickClassRef.current = stickClass;
  colorRef.current = colorIndex;
  nameRef.current = playerName;
  roomRef.current = room;
  progressionRef.current = progression;
  selectedCustomMapRef.current = selectedCustomMap;
  showAtelierRef.current = showAtelier;
  showEditorRef.current = showEditor;

  // Sync game state to document.body.dataset.state & control procedural battle music
  useEffect(() => {
    const bodyState = screen === 'lobby' ? 'title' : screen;
    document.body.dataset.state = bodyState;
    if (screen === 'playing') {
      soundFX.startMusic();
    } else {
      soundFX.stopMusic();
    }
  }, [screen]);

  useEffect(() => {
    return () => {
      soundFX.stopMusic();
    };
  }, []);

  const handleSound = useCallback<NonNullable<SimulationCallbacks['onSound']>>((kind) => {
    switch (kind) {
      case 'jump':
        soundFX.playJump(false);
        break;
      case 'double_jump':
        soundFX.playJump(true);
        break;
      case 'dash':
        soundFX.playDash();
        break;
      case 'swing':
        soundFX.playSwing();
        break;
      case 'hit_light':
        soundFX.playHit(false);
        break;
      case 'hit_heavy':
        soundFX.playHit(true);
        break;
      case 'trap_place':
        soundFX.playTrapPlace();
        break;
      case 'spring':
        soundFX.playSpring();
        break;
      case 'snap':
        soundFX.playSnap();
        break;
      case 'explosion':
        soundFX.playExplosion();
        break;
      case 'pickup':
        soundFX.playPickup();
        break;
      case 'countdown':
        soundFX.playCountdown(false);
        break;
      case 'go':
        soundFX.playCountdown(true);
        break;
      case 'victory':
        soundFX.playVictory();
        break;
      case 'charge_ready':
        soundFX.playChargeReady();
        break;
      case 'shoryuken':
        soundFX.playShoryuken();
        break;
      case 'katana':
        soundFX.playKatana();
        break;
      case 'hammer':
        soundFX.playHammer();
        break;
      case 'cannon':
        soundFX.playCannon();
        break;
      case 'grapple':
        soundFX.playGrapple();
        break;
      case 'perfect_dodge':
        soundFX.playPerfectDodge();
        break;
      case 'cannon_launch':
        soundFX.playCannonLaunch();
        break;
      case 'platform_break':
        soundFX.playPlatformBreak();
        break;
      case 'zipline':
        soundFX.playZipline();
        break;
      case 'boss_roar':
        soundFX.playBossRoar();
        break;
      case 'parry':
        soundFX.playParry();
        break;
      case 'clash':
        soundFX.playClash();
        break;
      case 'ultimate':
        soundFX.playUltimate();
        break;
      case 'wall_bounce':
        soundFX.playWallBounce();
        break;
      case 'vault':
        soundFX.playVault();
        break;
      case 'thunder':
        soundFX.playThunder();
        break;
      case 'emote':
        soundFX.playEmote();
        break;
    }
  }, []);

  const launchDemo = useCallback(
    (
      targetTrack: TrackId,
      targetMatchType?: MatchType,
      customTrack?: TrackDefinition,
      overrideTheme?: WorldTheme,
      overrideWeather?: WeatherKind,
    ) => {
      const effectiveDemoType: MatchType =
        targetMatchType === 'survival' || targetMatchType === 'training' || targetMatchType === 'raid'
          ? 'arena'
          : (targetMatchType ?? 'race');
      simRef.current = new GameSimulation({
        mode: 'solo',
        matchType: effectiveDemoType,
        trackId: targetTrack,
        customTrack,
        demoMode: true,
        botDifficulty: botDifficultyRef.current,
        worldTheme: overrideTheme ?? worldThemeRef.current,
        weather: overrideWeather ?? weatherRef.current,
        modifiers: modifiersRef.current,
        localColorIndex: colorRef.current,
        localHatId: progressionRef.current.equippedHat,
        localAuraId: progressionRef.current.equippedAura,
        localClass: stickClassRef.current,
        localWeaponSkin: progressionRef.current.equippedWeaponSkin,
        localKoEffectId: progressionRef.current.equippedKoEffect,
      });
    },
    [],
  );

  const launchRace = useCallback(
    (opts?: {
      overrideMode?: GameMode;
      overrideMatchType?: MatchType;
      overrideTrack?: TrackId;
      overrideCustomTrack?: TrackDefinition;
      overrideTheme?: WorldTheme;
      overrideWeather?: WeatherKind;
      overrideModifiers?: MatchModifiers;
      overrideCampaignId?: string | null;
      onlineRoom?: RoomStatePayload;
      tournamentState?: TournamentState | null;
    }) => {
      const activeTourney =
        opts?.tournamentState !== undefined ? opts.tournamentState : tournamentRef.current;
      const tourneyStage = activeTourney
        ? activeTourney.stages[activeTourney.currentRoundIndex]
        : null;

      const resolvedCampaignId =
        opts?.overrideCampaignId !== undefined
          ? opts.overrideCampaignId
          : !tourneyStage && opts?.overrideMode !== 'online' && campaignModeRef.current
            ? selectedCampaignIdRef.current
            : null;
      const mission = getCampaignMission(resolvedCampaignId);

      const activeMode: GameMode =
        tourneyStage || mission ? 'solo' : (opts?.overrideMode ?? modeRef.current);
      const activeRoom = opts?.onlineRoom ?? roomRef.current;

      const activeMatchType: MatchType =
        mission?.matchType ??
        tourneyStage?.matchType ??
        opts?.overrideMatchType ??
        (activeMode === 'online' && activeRoom ? activeRoom.matchType : matchTypeRef.current);
      const activeTrack: TrackId =
        mission?.trackId ??
        tourneyStage?.trackId ??
        opts?.overrideTrack ??
        (activeMode === 'online' && activeRoom ? activeRoom.trackId : trackRef.current);
      const compiledCustomTrack =
        opts?.overrideCustomTrack ??
        (activeTrack === 'custom' && selectedCustomMapRef.current
          ? compileCustomMapToTrack(selectedCustomMapRef.current)
          : undefined);
      const activeTheme: WorldTheme =
        mission?.worldTheme ??
        opts?.overrideTheme ??
        (activeMode === 'online' && activeRoom?.worldTheme ? activeRoom.worldTheme : undefined) ??
        (activeTrack === 'custom' && selectedCustomMapRef.current?.worldTheme
          ? selectedCustomMapRef.current.worldTheme
          : worldThemeRef.current);
      const activeWeather: WeatherKind =
        mission?.weather ??
        opts?.overrideWeather ??
        (activeMode === 'online' && activeRoom?.weather ? activeRoom.weather : weatherRef.current);
      const activeModifiers: MatchModifiers = mission
        ? { ...DEFAULT_MATCH_MODIFIERS, ...(mission.modifiers ?? {}) }
        : opts?.overrideModifiers ??
          (activeMode === 'online' && activeRoom?.modifiers
            ? activeRoom.modifiers
            : modifiersRef.current);
      const activeBotDiff: BotDifficulty = mission?.botDifficulty ?? botDifficultyRef.current;

      inputHubRef.current.clear();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.body.dataset.state = 'playing';

      soundFX.setWorldTheme(activeTheme);
      soundFX.setMusicTheme(
        activeMatchType === 'raid'
          ? 'boss'
          : activeMatchType === 'vector'
            ? 'vector'
            : activeMatchType === 'race'
              ? 'race'
              : 'arena',
      );
      const savedGhost =
        (activeMatchType === 'race' || activeMatchType === 'vector') && activeTrack !== 'custom'
          ? loadGhost(activeTrack)
          : null;

      simRef.current = new GameSimulation({
        mode: activeMode,
        matchType: activeMatchType,
        trackId: activeTrack,
        customTrack: compiledCustomTrack,
        demoMode: false,
        botDifficulty: activeBotDiff,
        worldTheme: activeTheme,
        weather: activeWeather,
        modifiers: activeModifiers,
        campaignMissionId: mission?.id ?? null,
        ghostRecording: savedGhost,
        localPlayerId: mpClientRef.current?.clientId ?? 'p1',
        localPlayerName: nameRef.current || 'Stickman',
        localColorIndex: colorRef.current,
        localHatId: progressionRef.current.equippedHat,
        localAuraId: progressionRef.current.equippedAura,
        localClass: stickClassRef.current,
        localWeaponSkin: progressionRef.current.equippedWeaponSkin,
        localKoEffectId: progressionRef.current.equippedKoEffect,
        onlinePlayers: activeMode === 'online' ? activeRoom?.players : undefined,
        fillWithBots: activeMode === 'online' ? activeRoom?.fillWithBots : true,
        callbacks: {
          onSound: handleSound,
          onComboHit: (comboCount) => soundFX.playComboAccent(comboCount),
          onNetworkHit: (payload) => mpClientRef.current?.sendHit(payload),
          onNetworkTrapSpawn: (trap) => mpClientRef.current?.sendTrapSpawn(trap),
          onNetworkTrapTrigger: (trapId, victimId) =>
            mpClientRef.current?.sendTrapTrigger(trapId, victimId),
          onNetworkFinish: (finishTime) => mpClientRef.current?.sendFinish(finishTime),
          onRaceFinished: (raceSummary) => {
            if (
              (raceSummary.matchType === 'race' || raceSummary.matchType === 'vector') &&
              raceSummary.trackId !== 'custom'
            ) {
              const primaryRow = raceSummary.rankings.find((r) => r.isHuman);
              if (primaryRow && primaryRow.finishTime !== null) {
                const rec = saveBestTime(raceSummary.trackId, primaryRow.finishTime);
                raceSummary.isNewRecord = rec.isNew;
                raceSummary.bestTime = rec.best;
                setBestTimes(loadBestTimes());
                const ghostFrames = simRef.current?.getRecordedGhostFrames() ?? [];
                saveGhostIfFaster(raceSummary.trackId, primaryRow.finishTime, ghostFrames);
              }
            }

            let tournamentWon = false;
            if (tournamentRef.current) {
              const updatedTourney = applyTournamentRound(tournamentRef.current, raceSummary);
              tournamentRef.current = updatedTourney;
              setTournament(updatedTourney);
              tournamentWon = Boolean(
                updatedTourney.completed && updatedTourney.entries[0]?.isHuman,
              );
            }

            let { next, reward } = applyMatchProgression(progressionRef.current, raceSummary, {
              tournamentWon,
            });

            let campaignOutcome: { medal: CampaignMedal | null; bonusCoins: number } | null = null;
            const finishedMission = getCampaignMission(raceSummary.campaignMissionId);
            if (finishedMission) {
              const earnedMedal = finishedMission.evaluateMedal(raceSummary);
              if (earnedMedal) {
                const medalRes = applyCampaignMedal(
                  next,
                  finishedMission.id,
                  earnedMedal,
                  finishedMission.rewardCoins[earnedMedal],
                );
                next = medalRes.next;
                reward = {
                  ...reward,
                  totalCoinsAfter: next.coins,
                };
                campaignOutcome = { medal: earnedMedal, bonusCoins: medalRes.bonusCoins };
              } else {
                campaignOutcome = { medal: null, bonusCoins: 0 };
              }
            }

            saveProgression(next);
            progressionRef.current = next;
            setProgression(next);
            setMatchReward(reward);
            setLastCampaignResult(campaignOutcome);
            setSummary(raceSummary);
            setScreen('gameover');
          },
        },
      });

      setShowAtelier(false);
      setShowEditor(false);
      setRematchVotes([]);
      setMatchReward(null);
      setLastCampaignResult(null);
      setSummary(null);
      setScreen('playing');
    },
    [handleSound],
  );

  // Setup WebSocket Multiplayer Client once
  useEffect(() => {
    const client = new MultiplayerClient();
    mpClientRef.current = client;

    client.setHandlers({
      onConnected: (id) => {
        setWsConnected(true);
        setClientId(id);
      },
      onDisconnected: () => {
        setWsConnected(false);
      },
      onRoomUpdated: (updatedRoom) => {
        setRoomError(null);
        setRoom(updatedRoom);
        setTournamentMode(false);
        setTournament(null);
        setCampaignMode(false);
        setMatchType(updatedRoom.matchType);
        setTrackId(updatedRoom.trackId);
        if (updatedRoom.worldTheme) {
          setWorldTheme(updatedRoom.worldTheme);
          worldThemeRef.current = updatedRoom.worldTheme;
        }
        if (updatedRoom.weather) {
          setWeather(updatedRoom.weather);
          weatherRef.current = updatedRoom.weather;
        }
        if (updatedRoom.modifiers) {
          setModifiers(updatedRoom.modifiers);
          modifiersRef.current = updatedRoom.modifiers;
        }
      },
      onRoomLeft: () => {
        setRoom(null);
        setRoomChat([]);
        setRematchVotes([]);
        setRoomError(null);
      },
      onRoomError: (message) => {
        setRoomError(message);
      },
      onRoomChat: (message) => {
        setRoomChat((prev) => [...prev.slice(-39), message]);
      },
      onRaceStarted: (startedRoom) => {
        setRoom(startedRoom);
        setRematchVotes([]);
        setMode('online');
        setTournamentMode(false);
        setTournament(null);
        setCampaignMode(false);
        setMatchType(startedRoom.matchType);
        setTrackId(startedRoom.trackId);
        launchRace({
          overrideMode: 'online',
          overrideMatchType: startedRoom.matchType,
          overrideTrack: startedRoom.trackId,
          overrideTheme: startedRoom.worldTheme,
          overrideWeather: startedRoom.weather,
          overrideModifiers: startedRoom.modifiers,
          overrideCampaignId: null,
          onlineRoom: startedRoom,
          tournamentState: null,
        });
      },
      onRemoteState: (fromId, state) => {
        simRef.current?.applyRemoteState(fromId, state);
      },
      onHit: (payload) => {
        simRef.current?.applyNetworkHit(payload);
      },
      onTrapSpawn: (trap) => {
        simRef.current?.addNetworkTrap(trap);
      },
      onTrapTrigger: (trapId, victimId) => {
        simRef.current?.applyNetworkTrapTrigger(trapId, victimId);
      },
      onPlayerFinished: (playerId, finishTime) => {
        simRef.current?.applyNetworkFinish(playerId, finishTime);
      },
      onRemoteEmote: (playerId, emoteId) => {
        simRef.current?.triggerEmote(playerId, emoteId);
      },
      onRematchUpdated: (votes) => {
        setRematchVotes(votes);
      },
    });

    client.connect();
    return () => {
      client.disconnect();
    };
  }, [launchRace]);

  // Mount Canvas & 60 FPS Simulation Loop once (decoupled from React HUD re-renders)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const themeParam = params.get('theme');
    if (themeParam === 'classic' || themeParam === 'neon_night' || themeParam === 'storm' || themeParam === 'burnt_notebook') {
      setWorldTheme(themeParam);
      worldThemeRef.current = themeParam;
    }
    const weatherParam = params.get('weather');
    if (weatherParam === 'clear' || weatherParam === 'wind' || weatherParam === 'ice' || weatherParam === 'lightning') {
      setWeather(weatherParam);
      weatherRef.current = weatherParam;
    }
    if (params.get('autostart') === '1') {
      const m = params.get('match');
      if (m === 'arena') {
        setMatchType('arena');
        setTrackId('arene_cahier');
        launchRace({ overrideMode: 'solo', overrideMatchType: 'arena', overrideTrack: 'arene_cahier' });
      } else if (m === 'survival') {
        setMatchType('survival');
        setTrackId('dojo_encre');
        launchRace({ overrideMode: 'solo', overrideMatchType: 'survival', overrideTrack: 'dojo_encre' });
      } else if (m === 'raid') {
        setMatchType('raid');
        setTrackId('arene_cahier');
        launchRace({ overrideMode: 'solo', overrideMatchType: 'raid', overrideTrack: 'arene_cahier' });
      } else if (m === 'training') {
        setMatchType('training');
        setTrackId('dojo_training');
        launchRace({ overrideMode: 'solo', overrideMatchType: 'training', overrideTrack: 'dojo_training' });
      } else if (m === 'vector' || m === 'vector_metro' || m === 'vector_skyline') {
        const vt: TrackId = m === 'vector_metro' ? 'vector_metro' : m === 'vector_skyline' ? 'vector_skyline' : 'vector_rooftops';
        setMatchType('vector');
        setTrackId(vt);
        launchRace({ overrideMode: 'solo', overrideMatchType: 'vector', overrideTrack: vt });
      } else {
        launchRace({ overrideMode: 'solo', overrideMatchType: 'race', overrideTrack: 'cahier' });
      }
    } else {
      launchDemo('cahier', 'race');
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      viewW = Math.max(320, rect.width || window.innerWidth);
      viewH = Math.max(240, rect.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    ro.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let netSyncTimer = 0;
    let pausedFrameDrawn = false;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const sim = simRef.current;
      const curScreen = screenRef.current;

      if (sim) {
        const isModalScreen =
          curScreen === 'paused' ||
          curScreen === 'lobby' ||
          curScreen === 'gameover' ||
          showAtelierRef.current ||
          showEditorRef.current ||
          portraitBlockingRef.current;
        if (isModalScreen) {
          if (!pausedFrameDrawn || redrawCanvasDirtyRef.current) {
            renderSimulation(ctx, sim, viewW, viewH);
            pausedFrameDrawn = true;
            redrawCanvasDirtyRef.current = false;
          }
        } else {
          pausedFrameDrawn = false;
          const allowAutoSprint =
            autoSprintRef.current && (sim.matchType === 'race' || sim.matchType === 'vector');
          const inputs = inputHubRef.current.sampleAndFlush(sim.mode, allowAutoSprint);
          sim.step(dt, inputs);
          renderSimulation(ctx, sim, viewW, viewH);
        }

        // Throttle React HUD state updates to ~10Hz to keep 60fps silky smooth
        hudTimer += dt;
        if (curScreen === 'playing' && hudTimer >= 0.1) {
          hudTimer = 0;
          const p1 = sim.getPrimaryRacer();
          const p2 = sim.racers.find((r) => r.controlSlot === 1);
          const arenaLeft = Math.max(0, sim.arenaTimeLimit - sim.raceTime);
          const alive = sim.racers.filter((r) => !r.eliminated).length;
          const activeBoss = sim.activeBossId
            ? sim.racers.find((r) => r.id === sim.activeBossId && !r.eliminated) ?? null
            : null;

          soundFX.setMusicTheme(
            activeBoss
              ? 'boss'
              : sim.matchType === 'vector'
                ? 'vector'
                : sim.matchType === 'race'
                  ? 'race'
                  : 'arena',
          );
          const intensity: 0 | 1 | 2 =
            activeBoss || p1.comboCount >= 3 || (sim.matchType === 'arena' && (arenaLeft <= 25 || alive <= 2))
              ? 2
              : p1.heldWeapon || p1.comboCount >= 2 || sim.matchType !== 'race'
                ? 1
                : 0;
          soundFX.setMusicIntensity(intensity);

          const activeT = tournamentRef.current;
          const tournamentLabel = activeT
            ? `Tournoi · Manche ${activeT.currentRoundIndex + 1}/${activeT.stages.length}`
            : null;

          setHud({
            matchType: sim.matchType,
            rank: p1.rank,
            totalRacers: sim.racers.length,
            raceTime: sim.raceTime,
            arenaTimeRemaining: arenaLeft,
            countdown: sim.countdownTimer,
            raceStarted: sim.raceStarted,
            combatTruceTimer: sim.combatTruceTimer,
            survivalWave: sim.survivalWave,
            bossesDefeated: sim.bossesDefeated,
            survivalWaveBannerTimer: sim.survivalWaveBannerTimer,
            activeBossName: activeBoss ? activeBoss.name : null,
            activeBossHpRatio: activeBoss ? Math.max(0, activeBoss.hp / Math.max(1, activeBoss.maxHp)) : 0,
            tournamentLabel,
            hp: p1.hp,
            maxHp: p1.maxHp,
            stamina: p1.stamina,
            maxStamina: p1.maxStamina,
            exhausted: p1.exhaustedTimer > 0,
            flowCombo: p1.flowCombo,
            flowScore: p1.flowScore,
            weather: sim.weather,
            modifiers: sim.modifiers,
            equippedEmote: progressionRef.current.equippedEmote,
            stocks: p1.stocks,
            kosScored: p1.kosScored,
            aliveCount: alive,
            heldTrap: p1.heldTrap,
            heldWeapon: p1.heldWeapon,
            weaponAmmo: p1.weaponAmmo,
            weaponMaxAmmo: p1.weaponMaxAmmo,
            trapRegenProgress: Math.min(1, p1.trapRegenTimer / PHYSICS.TRAP_REGEN_TIME),
            dashReadyRatio: Math.max(0, 1 - p1.dashCooldown / PHYSICS.DASH_COOLDOWN),
            ultimateEnergy: p1.ultimateEnergy,
            shieldCharges: p1.shieldCharges,
            attackCharge: p1.attackCharge,
            jetpackFuel: p1.jetpackFuel,
            jetpackMaxFuel: p1.jetpackMaxFuel,
            jetpackActive: p1.jetpackActive,
            hitsLanded: p1.hitsLanded,
            comboCount: p1.comboCount,
            comboTimerRatio: Math.max(0, Math.min(1, p1.comboTimer / PHYSICS.COMBO_WINDOW)),
            maxCombo: p1.maxCombo,
            p2HeldTrap: p2?.heldTrap ?? null,
            pins: sim.racers.map((r) => ({
              id: r.id,
              color: STICKMAN_APPEARANCES[r.colorIndex].accentColor,
              progress: Math.min(1, Math.max(0, r.x / sim.track.length)),
              isPrimary: r.id === p1.id,
            })),
          });
        }

        // Send 20Hz online state sync
        netSyncTimer += dt;
        if (curScreen === 'playing' && sim.mode === 'online' && netSyncTimer >= 0.05) {
          netSyncTimer = 0;
          const syncPayload = sim.exportLocalSync();
          if (syncPayload) {
            mpClientRef.current?.sendState(syncPayload);
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [launchDemo, launchRace]);

  // Global keyboard listeners (Game controls + Title Enter/Space + Pause/Mute/Restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (!inInput && (showAtelierRef.current || showEditorRef.current)) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowAtelier(false);
          setShowEditor(false);
        }
        return;
      }

      if (!inInput && screenRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (tournamentModeRef.current) {
          const t = createTournament();
          tournamentRef.current = t;
          setTournament(t);
          launchRace({ tournamentState: t });
        } else if (modeRef.current === 'online' && !campaignModeRef.current) {
          setScreen('lobby');
        } else {
          tournamentRef.current = null;
          setTournament(null);
          launchRace({ tournamentState: null });
        }
        return;
      }

      if (!inInput && (e.code === 'Escape' || e.code === 'KeyP')) {
        if (screenRef.current === 'playing') {
          e.preventDefault();
          inputHubRef.current.clear();
          setScreen('paused');
          return;
        }
        if (screenRef.current === 'paused') {
          e.preventDefault();
          inputHubRef.current.clear();
          setScreen('playing');
          return;
        }
      }

      if (!inInput && e.code === 'KeyM' && screenRef.current === 'playing') {
        const nextMuted = !soundFX.isMuted();
        soundFX.setMuted(nextMuted);
        setMuted(nextMuted);
        return;
      }

      if (!inInput && e.code === 'KeyT' && screenRef.current === 'playing') {
        const sim = simRef.current;
        if (sim) {
          const primary = sim.getPrimaryRacer();
          const emoteId = progressionRef.current.equippedEmote;
          sim.triggerEmote(primary.id, emoteId);
          if (sim.mode === 'online') {
            mpClientRef.current?.sendEmote(emoteId);
          }
        }
        return;
      }

      if (!inInput && e.code === 'KeyR' && screenRef.current === 'playing' && modeRef.current !== 'online') {
        launchRace();
        return;
      }

      inputHubRef.current.handleKeyDown(e);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputHubRef.current.handleKeyUp(e);
    };

    const clearInputs = () => {
      inputHubRef.current.clear();
    };

    const onVisibility = () => {
      if (document.hidden) inputHubRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [launchRace]);

  const handleSelectDiscipline = (discipline: TitleDiscipline) => {
    if (discipline === 'campaign') {
      setCampaignMode(true);
      campaignModeRef.current = true;
      setTournamentMode(false);
      setTournament(null);
      tournamentRef.current = null;
      const mission = getCampaignMission(selectedCampaignIdRef.current) ?? CAMPAIGN_MISSIONS[0];
      setMatchType(mission.matchType);
      setTrackId(mission.trackId);
      if (screen === 'title') {
        launchDemo(mission.trackId, mission.matchType, undefined, mission.worldTheme, mission.weather);
      }
      return;
    }
    setCampaignMode(false);
    campaignModeRef.current = false;

    if (discipline === 'tournament') {
      setTournamentMode(true);
      setMatchType('race');
      setTrackId('cahier');
      if (screen === 'title') launchDemo('cahier', 'race');
      return;
    }
    setTournamentMode(false);
    setTournament(null);
    tournamentRef.current = null;
    setMatchType(discipline);
    const nextTrack: TrackId =
      discipline === 'vector'
        ? 'vector_rooftops'
        : discipline === 'arena' || discipline === 'survival' || discipline === 'raid'
          ? 'arene_cahier'
          : 'cahier';
    setTrackId(nextTrack);
    if (screen === 'title') {
      launchDemo(nextTrack, discipline);
    }
  };

  const handleSelectCampaignMission = (missionId: string) => {
    setSelectedCampaignId(missionId);
    selectedCampaignIdRef.current = missionId;
    const mission = getCampaignMission(missionId);
    if (mission && screen === 'title') {
      setMatchType(mission.matchType);
      setTrackId(mission.trackId);
      launchDemo(mission.trackId, mission.matchType, undefined, mission.worldTheme, mission.weather);
    }
  };

  const handleSelectWorldTheme = (nextTheme: WorldTheme) => {
    setWorldTheme(nextTheme);
    worldThemeRef.current = nextTheme;
    soundFX.setWorldTheme(nextTheme);
    if (simRef.current) {
      simRef.current.worldTheme = nextTheme;
      redrawCanvasDirtyRef.current = true;
    }
    try {
      window.localStorage.setItem(WORLD_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSelectWeather = (nextWeather: WeatherKind) => {
    setWeather(nextWeather);
    weatherRef.current = nextWeather;
    if (simRef.current) {
      simRef.current.weather = nextWeather;
      redrawCanvasDirtyRef.current = true;
    }
  };

  const handleToggleModifier = (key: keyof MatchModifiers) => {
    setModifiers((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      modifiersRef.current = next;
      return next;
    });
  };

  const handleChangeAudioSettings = (next: AudioSettings) => {
    setAudioSettings(next);
    soundFX.setVolumes(next.musicVolume, next.sfxVolume);
    try {
      window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSelectTrack = (nextTrack: TrackId) => {
    setTrackId(nextTrack);
    if (screen === 'title') {
      launchDemo(nextTrack, matchType);
    }
  };

  const handleSelectCustomMap = (map: CustomMapDefinition) => {
    setSelectedCustomMap(map);
    selectedCustomMapRef.current = map;
    setTrackId('custom');
    if (screen === 'title') {
      launchDemo(
        'custom',
        map.isArena ? 'arena' : 'race',
        compileCustomMapToTrack(map),
        map.worldTheme,
      );
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  const handleTriggerEmote = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const primary = sim.getPrimaryRacer();
    const emoteId = progressionRef.current.equippedEmote;
    sim.triggerEmote(primary.id, emoteId);
    if (sim.mode === 'online') {
      mpClientRef.current?.sendEmote(emoteId);
    }
  }, []);

  const handleSelectColor = (idx: number) => {
    setColorIndex(idx);
    colorRef.current = idx;
    if (screen === 'title' && simRef.current?.racers[0]) {
      simRef.current.racers[0].colorIndex = idx;
      redrawCanvasDirtyRef.current = true;
    }
  };

  const handleSelectClass = (cls: StickmanClass) => {
    setStickClass(cls);
    stickClassRef.current = cls;
    try {
      window.localStorage.setItem(STICKMAN_CLASS_STORAGE_KEY, cls);
    } catch {
      // Ignore storage quota errors
    }
    if (screen === 'title' && simRef.current?.racers[0]) {
      simRef.current.racers[0].stickClass = cls;
      redrawCanvasDirtyRef.current = true;
    }
  };

  const handleChangeTouchLayout = (next: TouchLayoutConfig) => {
    setTouchLayout(next);
    try {
      window.localStorage.setItem(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSelectHat = (hatId: HatId) => {
    const next = unlockOrEquipHat(progressionRef.current, hatId);
    if (next !== progressionRef.current) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playPickup();
      if (screen === 'title' && simRef.current?.racers[0]) {
        simRef.current.racers[0].hatId = next.equippedHat;
        redrawCanvasDirtyRef.current = true;
      }
    }
  };

  const handleSelectAura = (auraId: AuraId) => {
    const next = unlockOrEquipAura(progressionRef.current, auraId);
    if (next !== progressionRef.current) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playPickup();
      if (screen === 'title' && simRef.current?.racers[0]) {
        simRef.current.racers[0].auraId = next.equippedAura;
        redrawCanvasDirtyRef.current = true;
      }
    }
  };

  const handleSelectWeaponSkin = (skinId: WeaponSkinId) => {
    const next = unlockOrEquipWeaponSkin(progressionRef.current, skinId);
    if (next !== progressionRef.current) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playPickup();
      if (screen === 'title' && simRef.current?.racers[0]) {
        simRef.current.racers[0].weaponSkin = next.equippedWeaponSkin;
        redrawCanvasDirtyRef.current = true;
      }
    }
  };

  const handleSelectEmote = (emoteId: EmoteId) => {
    const next = unlockOrEquipEmote(progressionRef.current, emoteId);
    if (next !== progressionRef.current) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playEmote();
    }
  };

  const handleSelectKoEffect = (effectId: KoEffectId) => {
    const next = unlockOrEquipKoEffect(progressionRef.current, effectId);
    if (next !== progressionRef.current) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playPickup();
    }
  };

  const handleImportProgression = (next: ProgressionState) => {
    saveProgression(next);
    progressionRef.current = next;
    setProgression(next);
    soundFX.playVictory();
  };

  const handleClaimDailyChest = () => {
    const { next, bonus } = claimDailyBonusChest(progressionRef.current);
    if (bonus > 0) {
      saveProgression(next);
      progressionRef.current = next;
      setProgression(next);
      soundFX.playVictory();
    }
  };

  const handleStartFromTitle = () => {
    void requestLandscapeFullscreen();
    if (tournamentMode) {
      const t = createTournament();
      tournamentRef.current = t;
      setTournament(t);
      launchRace({ tournamentState: t, overrideCampaignId: null });
      return;
    }
    tournamentRef.current = null;
    setTournament(null);
    launchRace({
      tournamentState: null,
      overrideCampaignId: campaignMode ? selectedCampaignId : null,
    });
  };

  const handleStartTraining = () => {
    void requestLandscapeFullscreen();
    tournamentRef.current = null;
    setTournament(null);
    launchRace({
      overrideMode: 'solo',
      overrideMatchType: 'training',
      overrideTrack: 'dojo_training',
      overrideCampaignId: null,
      tournamentState: null,
    });
  };

  const handleNextTournamentRound = () => {
    if (!tournamentRef.current) return;
    const advanced = advanceTournamentRound(tournamentRef.current);
    tournamentRef.current = advanced;
    setTournament(advanced);
    launchRace({ tournamentState: advanced, overrideCampaignId: null });
  };

  const handleReturnTitle = () => {
    inputHubRef.current.clear();
    if (room) {
      mpClientRef.current?.leaveRoom();
      setRoom(null);
      setRoomChat([]);
      setRematchVotes([]);
    }
    tournamentRef.current = null;
    setTournament(null);
    setSummary(null);
    setMatchReward(null);
    setLastCampaignResult(null);
    setScreen('title');
    const demoTrack: TrackId = trackId === 'dojo_training' ? 'cahier' : trackId;
    const demoType: MatchType = matchType === 'training' ? 'race' : matchType;
    launchDemo(
      demoTrack,
      demoType,
      demoTrack === 'custom' && selectedCustomMap
        ? compileCustomMapToTrack(selectedCustomMap)
        : undefined,
    );
  };

  const handleVirtualInput = useCallback((action: string, active: boolean) => {
    inputHubRef.current.setVirtualAction(action, active);
  }, []);

  const onlineSafeMatchType: MatchType =
    matchType === 'training' ? 'race' : matchType;
  const onlineSafeTrackId: TrackId =
    trackId === 'custom' || trackId === 'dojo_training'
      ? onlineSafeMatchType === 'vector'
        ? 'vector_rooftops'
        : onlineSafeMatchType === 'arena' || onlineSafeMatchType === 'survival' || onlineSafeMatchType === 'raid'
          ? 'arene_cahier'
          : 'cahier'
      : trackId;

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#F6F2E8] select-none touch-none">
      {/* Isolated Full-Viewport 60FPS Stickman Animation Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full touch-none"
      />

      {screen === 'title' && (
        <TitleScreen
          mode={mode}
          matchType={matchType}
          tournamentMode={tournamentMode}
          campaignMode={campaignMode}
          selectedCampaignId={selectedCampaignId}
          trackId={trackId}
          botDifficulty={botDifficulty}
          stickClass={stickClass}
          worldTheme={worldTheme}
          weather={weather}
          modifiers={modifiers}
          progression={progression}
          levelInfo={getLevelInfo(progression.xp ?? 0)}
          colorIndex={colorIndex}
          bestTime={bestTimes[trackId] ?? null}
          coins={progression.coins}
          completedChallengesCount={progression.completedChallenges.length}
          totalChallengesCount={CHALLENGES.length}
          customMaps={customMaps}
          selectedCustomMapId={selectedCustomMap?.id ?? null}
          onSelectMode={setMode}
          onSelectDiscipline={handleSelectDiscipline}
          onSelectCampaignMission={handleSelectCampaignMission}
          onSelectTrack={handleSelectTrack}
          onSelectCustomMap={handleSelectCustomMap}
          onSelectBotDifficulty={(diff) => {
            setBotDifficulty(diff);
            botDifficultyRef.current = diff;
            try {
              window.localStorage.setItem(BOT_DIFFICULTY_STORAGE_KEY, diff);
            } catch {
              // Ignore storage quota errors
            }
          }}
          onSelectClass={handleSelectClass}
          onSelectWorldTheme={handleSelectWorldTheme}
          onSelectWeather={handleSelectWeather}
          onToggleModifier={handleToggleModifier}
          onClaimDailyChest={handleClaimDailyChest}
          onSelectColor={handleSelectColor}
          onStart={handleStartFromTitle}
          onStartTraining={handleStartTraining}
          onOpenLobby={() => {
            setRoomError(null);
            setScreen('lobby');
          }}
          onOpenAtelier={() => setShowAtelier(true)}
          onOpenEditor={() => setShowEditor(true)}
        />
      )}

      {screen === 'title' && showAtelier && (
        <AtelierModal
          progression={progression}
          bestTimes={bestTimes}
          onSelectHat={handleSelectHat}
          onSelectAura={handleSelectAura}
          onSelectWeaponSkin={handleSelectWeaponSkin}
          onSelectEmote={handleSelectEmote}
          onSelectKoEffect={handleSelectKoEffect}
          onImportProgression={handleImportProgression}
          onClose={() => setShowAtelier(false)}
        />
      )}

      {screen === 'title' && showEditor && (
        <EditorModal
          savedMaps={customMaps}
          initialMap={selectedCustomMap}
          onMapsChanged={setCustomMaps}
          onPlayMap={(map) => {
            void requestLandscapeFullscreen();
            setSelectedCustomMap(map);
            selectedCustomMapRef.current = map;
            setTournamentMode(false);
            setTournament(null);
            tournamentRef.current = null;
            setCampaignMode(false);
            campaignModeRef.current = false;
            const nextMatch: MatchType = map.isArena ? 'arena' : 'race';
            setMatchType(nextMatch);
            setTrackId('custom');
            setShowEditor(false);
            launchRace({
              overrideMode: 'solo',
              overrideMatchType: nextMatch,
              overrideTrack: 'custom',
              overrideCustomTrack: compileCustomMapToTrack(map),
              overrideTheme: map.worldTheme,
              overrideCampaignId: null,
              tournamentState: null,
            });
          }}
          onClose={() => setShowEditor(false)}
        />
      )}

      {screen === 'lobby' && (
        <OnlineLobbyModal
          connected={wsConnected}
          clientId={clientId}
          room={room}
          chatMessages={roomChat}
          errorMessage={roomError}
          playerName={playerName}
          colorIndex={colorIndex}
          matchType={onlineSafeMatchType}
          trackId={onlineSafeTrackId}
          onChangeName={setPlayerName}
          onChangeColor={(idx) => {
            handleSelectColor(idx);
            if (room) mpClientRef.current?.updateConfig({ colorIndex: idx });
          }}
          onCreateRoom={() => {
            setRoomError(null);
            setRoomChat([]);
            mpClientRef.current?.createRoom(
              playerName,
              colorIndex,
              onlineSafeMatchType,
              onlineSafeTrackId,
              { worldTheme, weather, modifiers },
            );
          }}
          onJoinRoom={(code) => {
            setRoomError(null);
            setRoomChat([]);
            mpClientRef.current?.joinRoom(code, playerName, colorIndex);
          }}
          onLeaveRoom={() => {
            mpClientRef.current?.leaveRoom();
            setRoom(null);
            setRoomChat([]);
            setRematchVotes([]);
          }}
          onUpdateConfig={(cfg) => mpClientRef.current?.updateConfig(cfg)}
          onSendChat={(text) => mpClientRef.current?.sendChat(text)}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onStartOnlineRace={() => mpClientRef.current?.startRace()}
          onClose={() => setScreen('title')}
        />
      )}

      {screen === 'playing' && (
        <GameHUD
          mode={mode}
          hud={hud}
          muted={muted}
          audioSettings={audioSettings}
          onChangeAudioSettings={handleChangeAudioSettings}
          touchLayout={touchLayout}
          onChangeTouchLayout={handleChangeTouchLayout}
          onToggleMute={handleToggleMute}
          onTriggerEmote={handleTriggerEmote}
          onPause={() => {
            inputHubRef.current.clear();
            setScreen('paused');
          }}
          onRestart={() => launchRace()}
          onVirtualInput={handleVirtualInput}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          canRestart={mode !== 'online'}
          audioSettings={audioSettings}
          onChangeAudioSettings={handleChangeAudioSettings}
          onResume={() => {
            inputHubRef.current.clear();
            setScreen('playing');
          }}
          onRestart={() => launchRace()}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {screen === 'gameover' && summary && (
        <ResultsModal
          summary={summary}
          reward={matchReward}
          campaignResult={lastCampaignResult}
          tournament={tournament}
          isOnline={mode === 'online' && Boolean(room)}
          rematchState={
            mode === 'online' && room
              ? {
                  votes: rematchVotes.length,
                  total: room.players.length,
                  hasVoted: Boolean(clientId && rematchVotes.includes(clientId)),
                }
              : null
          }
          onVoteRematch={() => mpClientRef.current?.sendRematchVote()}
          onNextTournamentRound={handleNextTournamentRound}
          onPlayAgain={() => {
            if (mode === 'online' && room) {
              setSummary(null);
              setMatchReward(null);
              setScreen('lobby');
            } else if (tournament?.completed) {
              const fresh = createTournament();
              tournamentRef.current = fresh;
              setTournament(fresh);
              launchRace({ tournamentState: fresh, overrideCampaignId: null });
            } else {
              launchRace();
            }
          }}
          onReturnTitle={handleReturnTitle}
        />
      )}

      <LandscapeGuard
        onVisibilityChange={(blocking) => {
          portraitBlockingRef.current = blocking;
          if (blocking) {
            inputHubRef.current.clear();
          }
        }}
      />
    </div>
  );
}
