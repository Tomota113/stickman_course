import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD, type HUDSnapshot } from './components/GameHUD';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { PauseModal, ResultsModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { soundFX } from './game/audio';
import { BEST_TIMES_STORAGE_KEY, PHYSICS, STICKMAN_APPEARANCES } from './game/constants';
import { InputHub } from './game/inputHub';
import { MultiplayerClient } from './game/multiplayerClient';
import { GameSimulation } from './game/simulation';
import { renderSimulation } from './game/stickmanRenderer';
import type { GameMode, GameScreenState, MatchType, RaceSummary, RoomStatePayload, TrackId } from './game/types';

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
  hp: 100,
  maxHp: 100,
  stocks: 3,
  kosScored: 0,
  aliveCount: 4,
  heldTrap: 'bomb',
  trapRegenProgress: 0,
  dashReadyRatio: 1,
  hitsLanded: 0,
  p2HeldTrap: null,
  pins: [],
};

export default function App() {
  const [screen, setScreen] = useState<GameScreenState>('title');
  const [mode, setMode] = useState<GameMode>('solo');
  const [matchType, setMatchType] = useState<MatchType>('race');
  const [trackId, setTrackId] = useState<TrackId>('cahier');
  const [colorIndex, setColorIndex] = useState<number>(0);
  const [playerName, setPlayerName] = useState<string>('Stickman');
  const [muted, setMuted] = useState<boolean>(false);
  const [bestTimes, setBestTimes] = useState<Partial<Record<TrackId, number>>>(() => loadBestTimes());
  const [hud, setHud] = useState<HUDSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RaceSummary | null>(null);

  // Multiplayer room state
  const [wsConnected, setWsConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomStatePayload | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const inputHubRef = useRef<InputHub>(new InputHub());
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const screenRef = useRef<GameScreenState>('title');
  const modeRef = useRef<GameMode>('solo');
  const matchTypeRef = useRef<MatchType>('race');
  const trackRef = useRef<TrackId>('cahier');
  const colorRef = useRef<number>(0);
  const nameRef = useRef<string>('Stickman');
  const roomRef = useRef<RoomStatePayload | null>(null);

  screenRef.current = screen;
  modeRef.current = mode;
  matchTypeRef.current = matchType;
  trackRef.current = trackId;
  colorRef.current = colorIndex;
  nameRef.current = playerName;
  roomRef.current = room;

  // Sync game state to document.body.dataset.state for reliable state inspection
  useEffect(() => {
    const bodyState = screen === 'lobby' ? 'title' : screen;
    document.body.dataset.state = bodyState;
  }, [screen]);

  const handleSound = useCallback(
    (
      kind:
        | 'jump'
        | 'double_jump'
        | 'dash'
        | 'swing'
        | 'hit_light'
        | 'hit_heavy'
        | 'trap_place'
        | 'spring'
        | 'snap'
        | 'explosion'
        | 'pickup'
        | 'countdown'
        | 'go'
        | 'victory',
    ) => {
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
      }
    },
    [],
  );

  const launchDemo = useCallback(
    (targetTrack: TrackId, targetMatchType?: MatchType) => {
      simRef.current = new GameSimulation({
        mode: 'solo',
        matchType: targetMatchType,
        trackId: targetTrack,
        demoMode: true,
      });
    },
    [],
  );

  const launchRace = useCallback(
    (opts?: {
      overrideMode?: GameMode;
      overrideMatchType?: MatchType;
      overrideTrack?: TrackId;
      onlineRoom?: RoomStatePayload;
    }) => {
      const activeMode = opts?.overrideMode ?? modeRef.current;
      const activeMatchType = opts?.overrideMatchType ?? matchTypeRef.current;
      const activeTrack = opts?.overrideTrack ?? trackRef.current;
      const activeRoom = opts?.onlineRoom ?? roomRef.current;

      inputHubRef.current.clear();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.body.dataset.state = 'playing';

      simRef.current = new GameSimulation({
        mode: activeMode,
        matchType: activeMatchType,
        trackId: activeTrack,
        demoMode: false,
        localPlayerId: mpClientRef.current?.clientId ?? 'p1',
        localPlayerName: nameRef.current || 'Stickman',
        localColorIndex: colorRef.current,
        onlinePlayers: activeMode === 'online' ? activeRoom?.players : undefined,
        fillWithBots: activeMode === 'online' ? activeRoom?.fillWithBots : true,
        callbacks: {
          onSound: handleSound,
          onNetworkHit: (payload) => mpClientRef.current?.sendHit(payload),
          onNetworkTrapSpawn: (trap) => mpClientRef.current?.sendTrapSpawn(trap),
          onNetworkTrapTrigger: (trapId, victimId) =>
            mpClientRef.current?.sendTrapTrigger(trapId, victimId),
          onNetworkFinish: (finishTime) => mpClientRef.current?.sendFinish(finishTime),
          onRaceFinished: (raceSummary) => {
            if (raceSummary.matchType === 'race') {
              const primaryRow = raceSummary.rankings.find((r) => r.isHuman);
              if (primaryRow && primaryRow.finishTime !== null) {
                const rec = saveBestTime(raceSummary.trackId, primaryRow.finishTime);
                raceSummary.isNewRecord = rec.isNew;
                raceSummary.bestTime = rec.best;
                setBestTimes(loadBestTimes());
              }
            }
            setSummary(raceSummary);
            setScreen('gameover');
          },
        },
      });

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
        setMatchType(updatedRoom.matchType);
        setTrackId(updatedRoom.trackId);
      },
      onRoomLeft: () => {
        setRoom(null);
        setRoomError(null);
      },
      onRoomError: (message) => {
        setRoomError(message);
      },
      onRaceStarted: (startedRoom) => {
        setRoom(startedRoom);
        setMode('online');
        setMatchType(startedRoom.matchType);
        setTrackId(startedRoom.trackId);
        launchRace({
          overrideMode: 'online',
          overrideMatchType: startedRoom.matchType,
          overrideTrack: startedRoom.trackId,
          onlineRoom: startedRoom,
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
    });

    client.connect();
    return () => {
      client.disconnect();
    };
  }, [launchRace]);

  // Mount Canvas & 60 FPS Simulation Loop once (decoupled from React HUD re-renders)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const wantsArena = params.get('match') === 'arena';
      if (wantsArena) {
        setMatchType('arena');
        setTrackId('arene_cahier');
        launchRace({ overrideMode: 'solo', overrideMatchType: 'arena', overrideTrack: 'arene_cahier' });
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
        const isModalScreen = curScreen === 'paused' || curScreen === 'lobby' || curScreen === 'gameover';
        if (isModalScreen) {
          if (!pausedFrameDrawn) {
            renderSimulation(ctx, sim, viewW, viewH);
            pausedFrameDrawn = true;
          }
        } else {
          pausedFrameDrawn = false;
          const inputs = inputHubRef.current.sampleAndFlush(sim.mode);
          sim.step(dt, inputs);
          renderSimulation(ctx, sim, viewW, viewH);
        }

        // Throttle React HUD state updates to ~10Hz to keep 60fps silky smooth
        hudTimer += dt;
        if (curScreen === 'playing' && hudTimer >= 0.1) {
          hudTimer = 0;
          const p1 = sim.getPrimaryRacer();
          const p2 = sim.racers.find((r) => r.controlSlot === 1);
          setHud({
            matchType: sim.matchType,
            rank: p1.rank,
            totalRacers: sim.racers.length,
            raceTime: sim.raceTime,
            arenaTimeRemaining: Math.max(0, sim.arenaTimeLimit - sim.raceTime),
            countdown: sim.countdownTimer,
            raceStarted: sim.raceStarted,
            hp: p1.hp,
            maxHp: p1.maxHp,
            stocks: p1.stocks,
            kosScored: p1.kosScored,
            aliveCount: sim.racers.filter((r) => !r.eliminated).length,
            heldTrap: p1.heldTrap,
            trapRegenProgress: Math.min(1, p1.trapRegenTimer / PHYSICS.TRAP_REGEN_TIME),
            dashReadyRatio: Math.max(0, 1 - p1.dashCooldown / PHYSICS.DASH_COOLDOWN),
            hitsLanded: p1.hitsLanded,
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

      if (!inInput && screenRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (modeRef.current === 'online') {
          setScreen('lobby');
        } else {
          launchRace();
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

  const handleSelectMatchType = (nextMatchType: MatchType) => {
    setMatchType(nextMatchType);
    const nextTrack: TrackId = nextMatchType === 'arena' ? 'arene_cahier' : 'cahier';
    setTrackId(nextTrack);
    if (screen === 'title') {
      launchDemo(nextTrack, nextMatchType);
    }
  };

  const handleSelectTrack = (nextTrack: TrackId) => {
    setTrackId(nextTrack);
    if (screen === 'title') {
      launchDemo(nextTrack, matchType);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundFX.setMuted(next);
    setMuted(next);
  };

  const handleReturnTitle = () => {
    inputHubRef.current.clear();
    if (room) {
      mpClientRef.current?.leaveRoom();
      setRoom(null);
    }
    setSummary(null);
    setScreen('title');
    launchDemo(trackId, matchType);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#F6F2E8]">
      {/* Isolated Full-Viewport 60FPS Stickman Animation Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full"
      />

      {screen === 'title' && (
        <TitleScreen
          mode={mode}
          matchType={matchType}
          trackId={trackId}
          colorIndex={colorIndex}
          bestTime={bestTimes[trackId] ?? null}
          onSelectMode={setMode}
          onSelectMatchType={handleSelectMatchType}
          onSelectTrack={handleSelectTrack}
          onSelectColor={setColorIndex}
          onStart={() => launchRace()}
          onOpenLobby={() => {
            setRoomError(null);
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'lobby' && (
        <OnlineLobbyModal
          connected={wsConnected}
          clientId={clientId}
          room={room}
          errorMessage={roomError}
          playerName={playerName}
          colorIndex={colorIndex}
          matchType={matchType}
          trackId={trackId}
          onChangeName={setPlayerName}
          onChangeColor={(idx) => {
            setColorIndex(idx);
            if (room) mpClientRef.current?.updateConfig({ colorIndex: idx });
          }}
          onCreateRoom={() => {
            setRoomError(null);
            mpClientRef.current?.createRoom(playerName, colorIndex, matchType, trackId);
          }}
          onJoinRoom={(code) => {
            setRoomError(null);
            mpClientRef.current?.joinRoom(code, playerName, colorIndex);
          }}
          onLeaveRoom={() => {
            mpClientRef.current?.leaveRoom();
            setRoom(null);
          }}
          onUpdateConfig={(cfg) => mpClientRef.current?.updateConfig(cfg)}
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
          onToggleMute={handleToggleMute}
          onPause={() => {
            inputHubRef.current.clear();
            setScreen('paused');
          }}
          onRestart={() => launchRace()}
          onVirtualInput={(action, active) => inputHubRef.current.setVirtualAction(action, active)}
        />
      )}

      {screen === 'paused' && (
        <PauseModal
          canRestart={mode !== 'online'}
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
          onPlayAgain={() => {
            if (mode === 'online' && room) {
              setSummary(null);
              setScreen('lobby');
            } else {
              launchRace();
            }
          }}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </div>
  );
}
