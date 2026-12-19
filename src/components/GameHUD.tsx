import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudLightning,
  Crown,
  Flame,
  Gamepad2,
  Maximize2,
  MessageCircle,
  Pause,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_TOUCH_LAYOUT,
  EMOTE_BUBBLES,
  STICKMAN_APPEARANCES,
  TRAP_META,
  WEATHER_OPTIONS,
  WEAPON_META,
} from '../game/constants';
import { getComboRankLabel } from '../game/simulation';
import type {
  AudioSettings,
  EmoteId,
  GameMode,
  MatchModifiers,
  MatchType,
  TouchLayoutConfig,
  TrapKind,
  WeaponKind,
  WeatherKind,
} from '../game/types';
import { requestLandscapeFullscreen } from './LandscapeGuard';
import { TrapIcon, WeaponIcon } from './StickIcons';

export interface HUDProgressPin {
  id: string;
  color: string;
  progress: number;
  isPrimary: boolean;
}

export interface HUDSnapshot {
  matchType: MatchType;
  rank: number;
  totalRacers: number;
  raceTime: number;
  arenaTimeRemaining: number;
  countdown: number;
  raceStarted: boolean;
  combatTruceTimer: number;
  survivalWave: number;
  bossesDefeated: number;
  survivalWaveBannerTimer: number;
  activeBossName: string | null;
  activeBossHpRatio: number;
  tournamentLabel: string | null;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  exhausted: boolean;
  flowCombo: number;
  flowScore: number;
  weather: WeatherKind;
  modifiers: MatchModifiers;
  equippedEmote: EmoteId;
  stocks: number;
  kosScored: number;
  aliveCount: number;
  heldTrap: TrapKind | null;
  heldWeapon: WeaponKind | null;
  weaponAmmo: number;
  weaponMaxAmmo: number;
  trapRegenProgress: number;
  dashReadyRatio: number;
  ultimateEnergy: number;
  shieldCharges: number;
  attackCharge: number;
  jetpackFuel: number;
  jetpackMaxFuel: number;
  jetpackActive: boolean;
  hitsLanded: number;
  comboCount: number;
  comboTimerRatio: number;
  maxCombo: number;
  p2HeldTrap: null | TrapKind;
  pins: HUDProgressPin[];
}

interface GameHUDProps {
  mode: GameMode;
  hud: HUDSnapshot;
  muted: boolean;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  touchLayout: TouchLayoutConfig;
  onChangeTouchLayout: (next: TouchLayoutConfig) => void;
  onToggleMute: () => void;
  onTriggerEmote: () => void;
  onPause: () => void;
  onRestart: () => void;
  onVirtualInput: (action: string, active: boolean) => void;
}

function formatOrdinal(rank: number): string {
  return rank === 1 ? '1er' : `${rank}e`;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe * 10) % 10);
  const mStr = mins > 0 ? `${String(mins).padStart(2, '0')}:` : '';
  return `${mStr}${String(secs).padStart(2, '0')}.${tenths}`;
}

function formatCountdownClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function detectTouchControlsDefault(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const touchPoints = (navigator.maxTouchPoints ?? 0) > 0;
  return coarse || touchPoints || window.innerWidth < 1024 || window.innerHeight < 540;
}

function triggerHaptic(ms = 10, level: 0 | 1 | 2 = 1): void {
  if (level === 0) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const scaled = level === 2 ? Math.round(ms * 1.8) : ms;
      navigator.vibrate(scaled);
    } catch {
      // Ignore platforms that block vibration
    }
  }
}

interface TouchPadButtonProps {
  action: string;
  label: string;
  className: string;
  pressedClassName?: string;
  hapticMs?: number;
  vibrationLevel?: 0 | 1 | 2;
  disabled?: boolean;
  onVirtualInput: (action: string, active: boolean) => void;
  children: ReactNode;
}

function TouchPadButton({
  action,
  label,
  className,
  pressedClassName = '',
  hapticMs = 12,
  vibrationLevel = 1,
  disabled = false,
  onVirtualInput,
  children,
}: TouchPadButtonProps) {
  const [pressed, setPressed] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const onVirtualInputRef = useRef(onVirtualInput);
  onVirtualInputRef.current = onVirtualInput;

  useEffect(() => {
    return () => {
      if (activePointerId.current !== null) {
        activePointerId.current = null;
        onVirtualInputRef.current(action, false);
      }
    };
  }, [action]);

  const release = (pointerId?: number) => {
    if (activePointerId.current === null) return;
    if (pointerId !== undefined && activePointerId.current !== pointerId) return;
    activePointerId.current = null;
    setPressed(false);
    onVirtualInputRef.current(action, false);
  };

  return (
    <button
      type="button"
      tabIndex={-1}
      data-touch-action={action}
      data-pressed={pressed ? 'true' : 'false'}
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (activePointerId.current !== null) return;
        activePointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic events without pointer capture support still work cleanly
        }
        setPressed(true);
        triggerHaptic(hapticMs, vibrationLevel);
        onVirtualInputRef.current(action, true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        release(e.pointerId);
      }}
      onPointerCancel={(e) => {
        release(e.pointerId);
      }}
      onLostPointerCapture={(e) => {
        release(e.pointerId);
      }}
      className={`touch-pad-btn flex flex-col items-center justify-center rounded-full cursor-pointer pointer-events-auto ${className} ${
        pressed ? pressedClassName : ''
      }`}
    >
      {children}
    </button>
  );
}

interface TouchDirectionPadProps {
  touchLayout: TouchLayoutConfig;
  safeScale: number;
  vibrationLevel: 0 | 1 | 2;
  dragMode: boolean;
  onDragPosition: (key: string, pos: { x: number; y: number }) => void;
  onVirtualInput: (action: string, active: boolean) => void;
}

/**
 * Oversized Left/Right directional pad for mobile & Android:
 * - Zero fiddly floating center: big tactile ◀ / ▶ targets right under the left thumb.
 * - Supports seamless thumb sliding between Left and Right via pointer capture!
 */
function TouchDirectionPad({
  touchLayout,
  safeScale,
  vibrationLevel,
  dragMode,
  onDragPosition,
  onVirtualInput,
}: TouchDirectionPadProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const draggingRef = useRef<boolean>(false);
  const dirRef = useRef<'left' | 'right' | null>(null);
  const onVirtualInputRef = useRef(onVirtualInput);
  onVirtualInputRef.current = onVirtualInput;
  const [activeDir, setActiveDir] = useState<'left' | 'right' | null>(null);

  const setDir = (next: 'left' | 'right' | null) => {
    const prev = dirRef.current;
    if (prev === next) return;
    if (prev === 'left') onVirtualInputRef.current('v_left', false);
    if (prev === 'right') onVirtualInputRef.current('v_right', false);
    if (next === 'left') onVirtualInputRef.current('v_left', true);
    if (next === 'right') onVirtualInputRef.current('v_right', true);
    dirRef.current = next;
    setActiveDir(next);
    if (next) triggerHaptic(8, vibrationLevel);
  };

  useEffect(() => {
    return () => {
      if (dirRef.current === 'left') onVirtualInputRef.current('v_left', false);
      if (dirRef.current === 'right') onVirtualInputRef.current('v_right', false);
      dirRef.current = null;
      pointerIdRef.current = null;
      draggingRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (dragMode) setDir(null);
  }, [dragMode]);

  const updateFromClientX = (clientX: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mid = rect.left + rect.width * 0.5;
    setDir(clientX < mid ? 'left' : 'right');
  };

  const emitDrag = (clientX: number, clientY: number) => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const x = Math.max(8, Math.min(92, Math.round((clientX / w) * 1000) / 10));
    const y = Math.max(16, Math.min(92, Math.round((clientY / h) * 1000) / 10));
    onDragPosition('dpad', { x, y });
  };

  const release = (pointerId?: number) => {
    if (pointerIdRef.current === null) return;
    if (pointerId !== undefined && pointerIdRef.current !== pointerId) return;
    pointerIdRef.current = null;
    draggingRef.current = false;
    setDir(null);
  };

  const customPos = touchLayout.customPositions?.dpad;
  const posStyle = customPos
    ? {
        left: `${customPos.x}%`,
        top: `${customPos.y}%`,
        transform: `translate(-50%, -50%) scale(${safeScale})`,
        transformOrigin: 'center center',
        opacity: touchLayout.opacity,
      }
    : {
        left: 'max(10px, env(safe-area-inset-left) + 8px)',
        bottom: `calc(max(16px, env(safe-area-inset-bottom) + 10px) + ${Math.round(touchLayout.offsetY)}px)`,
        transform: `scale(${safeScale})`,
        transformOrigin: 'bottom left',
        opacity: touchLayout.opacity,
      };

  return (
    <div
      ref={padRef}
      data-testid="touch-dpad"
      data-active-dir={activeDir ?? 'none'}
      aria-label="Croix directionnelle Gauche Droite"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic events without pointer capture still work
        }
        if (dragMode) {
          draggingRef.current = true;
          emitDrag(e.clientX, e.clientY);
        } else {
          updateFromClientX(e.clientX);
        }
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        if (draggingRef.current) {
          emitDrag(e.clientX, e.clientY);
        } else {
          updateFromClientX(e.clientX);
        }
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        release(e.pointerId);
      }}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      style={posStyle}
      className={`fixed z-20 flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto touch-none select-none ${
        dragMode ? 'cursor-move p-1 rounded-2xl border-2 border-dashed border-[#E11D48] bg-[#E11D48]/10' : ''
      }`}
    >
      {dragMode && (
        <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#E11D48] text-[#FAF7F0] text-[9px] font-display font-extrabold uppercase whitespace-nowrap pointer-events-none">
          Glisser
        </span>
      )}
      <div
        data-touch-action="v_left"
        data-pressed={activeDir === 'left' ? 'true' : 'false'}
        className={`w-[62px] h-[62px] sm:w-[76px] sm:h-[76px] rounded-2xl border-[3px] border-[#141418] shadow-[4px_4px_0_#141418] flex flex-col items-center justify-center transition-transform ${
          activeDir === 'left'
            ? 'bg-[#E11D48] text-[#FAF7F0] translate-y-1 shadow-[1px_1px_0_#141418]'
            : 'bg-[#FAF7F0]/90 text-[#141418]'
        }`}
      >
        <ChevronLeft className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3.2]" />
      </div>
      <div
        data-touch-action="v_right"
        data-pressed={activeDir === 'right' ? 'true' : 'false'}
        className={`w-[62px] h-[62px] sm:w-[76px] sm:h-[76px] rounded-2xl border-[3px] border-[#141418] shadow-[4px_4px_0_#141418] flex flex-col items-center justify-center transition-transform ${
          activeDir === 'right'
            ? 'bg-[#E11D48] text-[#FAF7F0] translate-y-1 shadow-[1px_1px_0_#141418]'
            : 'bg-[#FAF7F0]/90 text-[#141418]'
        }`}
      >
        <ChevronRight className="w-8 h-8 sm:w-9 sm:h-9 stroke-[3.2]" />
      </div>
    </div>
  );
}

export function GameHUD({
  mode,
  hud,
  muted,
  audioSettings,
  onChangeAudioSettings,
  touchLayout,
  onChangeTouchLayout,
  onToggleMute,
  onTriggerEmote,
  onPause,
  onRestart,
  onVirtualInput,
}: GameHUDProps) {
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => detectTouchControlsDefault());
  const [showTouchConfig, setShowTouchConfig] = useState<boolean>(false);
  const [dragMode, setDragMode] = useState<boolean>(false);
  const clusterDragPtrRef = useRef<number | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024,
  );
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 768,
  );

  const handleDragPosition = (key: string, pos: { x: number; y: number }) => {
    onChangeTouchLayout({
      ...touchLayout,
      customPositions: {
        ...(touchLayout.customPositions ?? {}),
        [key]: pos,
      },
    });
  };

  useEffect(() => {
    const onResize = () => {
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchPoints = (navigator.maxTouchPoints ?? 0) > 0;
      if (coarse || touchPoints || window.innerWidth < 1024 || window.innerHeight < 540) {
        setShowTouchPad(true);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const trapInfo = hud.heldTrap ? TRAP_META[hud.heldTrap] : null;
  const weaponInfo = hud.heldWeapon ? WEAPON_META[hud.heldWeapon] : null;
  const p2TrapInfo = hud.p2HeldTrap ? TRAP_META[hud.p2HeldTrap] : null;
  const isArena = hud.matchType === 'arena';
  const isSurvival = hud.matchType === 'survival';
  const isTraining = hud.matchType === 'training';
  const isRaid = hud.matchType === 'raid';
  const isCombatHUD = isArena || isSurvival || isTraining || isRaid;
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const staminaPct = Math.max(0, Math.min(100, Math.round((hud.stamina / Math.max(1, hud.maxStamina)) * 100)));
  const weatherMeta = WEATHER_OPTIONS.find((w) => w.id === hud.weather);
  const activeModifiersLabels = [
    hud.modifiers.lowGravity ? 'Gravité -' : null,
    hud.modifiers.infiniteWeapons ? 'Armes ∞' : null,
    hud.modifiers.oneHitKO ? '1 Coup K.O.' : null,
  ].filter(Boolean) as string[];
  const touchEnabled = showTouchPad && mode !== 'local2p';
  const isShortLandscape = viewportWidth > viewportHeight && viewportHeight <= 540;
  // Prevent mobile button overlap on narrow screens (< 415px) or compact landscape phones
  const maxSafeScale = viewportWidth < 415 || isShortLandscape ? 1.05 : 1.25;
  const safeTouchScale = Math.max(0.8, Math.min(maxSafeScale, touchLayout.scale));

  return (
    <div
      className={`fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none ${
        isShortLandscape ? 'p-2 px-3' : 'p-3 sm:p-5'
      }`}
    >
      {/* Top Area: Elevated to z-30 so utility buttons always sit above full-half touch zones */}
      <div className="relative z-30 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          {isCombatHUD ? (
            /* Arena / Survival / Training Top-Left: Stock Sockets + HP Bar + K.O.s / Wave */
            <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                    Vies
                  </span>
                  <div className="flex items-center gap-1" data-testid="hud-stocks">
                    {[0, 1, 2].map((idx) => (
                      <span
                        key={idx}
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border-2 border-[#141418] ${
                          idx < hud.stocks ? 'bg-[#E11D48]' : 'bg-[#FAF7F0]/70'
                        }`}
                      />
                    ))}
                  </div>
                  <span
                    data-testid="hud-hp"
                    className="text-xs font-mono-num font-extrabold text-[#141418] ink-stroke-text ml-0.5"
                  >
                    {hpPct} PV
                  </span>
                </div>
                <div className="w-28 sm:w-52 h-3 sm:h-3.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-none"
                    style={{
                      width: `${hpPct}%`,
                      backgroundColor: hpPct > 50 ? '#16A34A' : hpPct > 25 ? '#F59E0B' : '#E11D48',
                    }}
                  />
                </div>
                {/* Tactical Endurance / Stamina Bar */}
                <div className="flex items-center gap-1.5" data-testid="hud-stamina">
                  <div className="w-24 sm:w-40 h-2 bg-[#FAF7F0] border border-[#141418] rounded-xs overflow-hidden">
                    <div
                      className="h-full transition-none"
                      style={{
                        width: `${staminaPct}%`,
                        backgroundColor: hud.exhausted ? '#EF4444' : staminaPct < 30 ? '#F59E0B' : '#0EA5E9',
                      }}
                    />
                  </div>
                  <span
                    className={`text-[9px] font-display font-extrabold uppercase ink-stroke-text ${
                      hud.exhausted ? 'text-[#E11D48] animate-pulse' : 'text-[#57534E]'
                    }`}
                  >
                    {hud.exhausted ? 'ÉPUISÉ !' : `END ${staminaPct}%`}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline gap-3 pt-0.5">
                {isSurvival && (
                  <div className="flex flex-col leading-none" data-testid="hud-wave">
                    <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                      Vague
                    </span>
                    <span className="font-display font-extrabold text-2xl sm:text-3xl text-[#E11D48] ink-stroke-text font-mono-num">
                      {hud.survivalWave}
                    </span>
                  </div>
                )}
                <div className="flex flex-col leading-none">
                  <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                    K.O.
                  </span>
                  <span
                    data-testid="hud-kos"
                    className="font-display font-extrabold text-2xl sm:text-3xl text-[#141418] ink-stroke-text font-mono-num"
                  >
                    {hud.kosScored}
                  </span>
                </div>
                {!isTraining && (
                  <div className="hidden sm:flex flex-col leading-none">
                    <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                      {isSurvival ? 'Boss' : 'En lice'}
                    </span>
                    <span className="font-display font-extrabold text-2xl text-[#141418] ink-stroke-text font-mono-num">
                      {isSurvival ? hud.bossesDefeated : `${hud.aliveCount}/${hud.totalRacers}`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Race Mode Top-Left: Placement & Inline Progress Bar on >= sm */
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="flex flex-col leading-none shrink-0">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                  Rang
                </span>
                <div className="flex items-baseline gap-1">
                  <span
                    data-testid="hud-rank"
                    className="font-display font-extrabold text-2xl sm:text-4xl text-[#141418] ink-stroke-text font-mono-num"
                  >
                    {formatOrdinal(hud.rank)}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-[#57534E] ink-stroke-text font-mono-num">
                    /{hud.totalRacers}
                  </span>
                </div>
              </div>

              {/* Inline Progress Line + Compact Endurance on Landscape / Tablet / Desktop */}
              <div className="flex flex-col gap-1 pt-0.5">
                <div className="hidden sm:flex flex-col gap-1 w-48 md:w-64">
                  <div className="flex justify-between text-[11px] font-bold text-[#57534E] ink-stroke-text">
                    <span>Départ</span>
                    <span>Arrivée</span>
                  </div>
                  <div className="relative h-3.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-sm">
                    <div className="absolute right-0 top-0 bottom-0 w-2 bg-[#E11D48]" />
                    {hud.pins.map((pin) => (
                      <div
                        key={pin.id}
                        style={{
                          left: `${Math.min(96, Math.max(2, pin.progress * 100))}%`,
                          backgroundColor: pin.color,
                        }}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-[#141418] ${
                          pin.isPrimary ? 'w-4 h-4 z-10' : 'w-2.5 h-2.5 opacity-85'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5" data-testid="hud-stamina">
                  <div className="w-24 sm:w-36 h-2 bg-[#FAF7F0] border border-[#141418] rounded-xs overflow-hidden">
                    <div
                      className="h-full transition-none"
                      style={{
                        width: `${staminaPct}%`,
                        backgroundColor: hud.exhausted ? '#EF4444' : staminaPct < 30 ? '#F59E0B' : '#0EA5E9',
                      }}
                    />
                  </div>
                  <span
                    className={`text-[9px] font-display font-extrabold uppercase ink-stroke-text ${
                      hud.exhausted ? 'text-[#E11D48] animate-pulse' : 'text-[#57534E]'
                    }`}
                  >
                    {hud.exhausted ? 'ÉPUISÉ !' : `END ${staminaPct}%`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Top-Right Cluster: Timer + Square Utility Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto shrink-0">
            <div className="flex flex-col items-end leading-none mr-0.5 sm:mr-1">
              <span className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                {isArena ? 'Temps' : 'Chrono'}
              </span>
              <span
                data-testid="hud-timer"
                className={`font-mono-num font-bold text-lg sm:text-3xl ink-stroke-text ${
                  isArena && hud.arenaTimeRemaining <= 15 ? 'text-[#E11D48]' : 'text-[#141418]'
                }`}
              >
                {isArena ? formatCountdownClock(hud.arenaTimeRemaining) : formatTimer(hud.raceTime)}
              </span>
            </div>

            {mode !== 'local2p' && (
              <>
                {touchEnabled && (
                  <>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="landscape-fullscreen-btn"
                      aria-label="Mode plein écran paysage"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        void requestLandscapeFullscreen();
                      }}
                      className="ink-btn w-8 h-8 sm:w-10 sm:h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="touch-customize-btn"
                      aria-label="Personnaliser les touches mobiles"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setShowTouchConfig((prev) => !prev);
                      }}
                      className={`ink-btn w-8 h-8 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer ${
                        showTouchConfig ? 'bg-[#E11D48] text-[#FAF7F0]' : 'bg-[#FAF7F0] text-[#141418]'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={touchEnabled ? 'Masquer les touches tactiles' : 'Afficher les touches tactiles'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setShowTouchPad((prev) => !prev);
                  }}
                  className={`ink-btn w-8 h-8 sm:w-10 sm:h-10 rounded-md flex items-center justify-center cursor-pointer ${
                    touchEnabled ? 'bg-[#141418] text-[#FAF7F0]' : 'bg-[#FAF7F0] text-[#141418]'
                  }`}
                >
                  <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-emote-btn"
              title={`Émote (T) : ${EMOTE_BUBBLES[hud.equippedEmote].badge}`}
              aria-label="Lancer une émote (T)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerEmote();
              }}
              className="ink-btn w-8 h-8 sm:w-10 sm:h-10 bg-[#FEF3C7] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Activer le son (M)' : 'Couper le son (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="ink-btn w-8 h-8 sm:w-10 sm:h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>

            {mode !== 'online' && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Recommencer (R)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="ink-btn w-8 h-8 sm:w-10 sm:h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="ink-btn w-8 h-8 sm:w-10 sm:h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Dedicated Slim Progress Line on Narrow Portrait Phones (< 640px) */}
        {!isCombatHUD && (
          <div className="flex sm:hidden items-center gap-2">
            <span className="text-[10px] font-bold text-[#57534E] ink-stroke-text shrink-0">Départ</span>
            <div className="relative flex-1 h-2.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-sm">
              <div className="absolute right-0 top-0 bottom-0 w-2 bg-[#E11D48]" />
              {hud.pins.map((pin) => (
                <div
                  key={pin.id}
                  style={{
                    left: `${Math.min(96, Math.max(2, pin.progress * 100))}%`,
                    backgroundColor: pin.color,
                  }}
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-[#141418] ${
                    pin.isPrimary ? 'w-3.5 h-3.5 z-10' : 'w-2 h-2 opacity-85'
                  }`}
                />
              ))}
            </div>
            <span className="text-[10px] font-bold text-[#57534E] ink-stroke-text shrink-0">Arrivée</span>
          </div>
        )}

        {/* Active Jetpack Fuel Bar (Visible on Desktop & Mobile whenever carrying a Jetpack!) */}
        {hud.jetpackFuel > 0 && (
          <div
            data-testid="hud-jetpack"
            className="self-start mt-1 bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-2.5 py-1 flex items-center gap-2 min-w-[144px] pointer-events-none"
          >
            <Flame
              className={`w-4 h-4 shrink-0 ${
                hud.jetpackActive ? 'text-[#E11D48] scale-110' : 'text-[#F59E0B]'
              }`}
            />
            <div className="flex-1 flex flex-col gap-0.5">
              <div className="flex items-center justify-between leading-none">
                <span className="text-[10px] font-display font-extrabold uppercase text-[#141418]">
                  Jetpack
                </span>
                <span className="text-[9px] font-mono-num font-bold text-[#57534E]">
                  {Math.round((hud.jetpackFuel / Math.max(0.1, hud.jetpackMaxFuel)) * 100)}%
                </span>
              </div>
              <div className="h-2 bg-[#EAE5DA] border border-[#141418] rounded-xs overflow-hidden">
                <div
                  className="h-full transition-none"
                  style={{
                    width: `${Math.min(100, Math.round((hud.jetpackFuel / Math.max(0.1, hud.jetpackMaxFuel)) * 100))}%`,
                    backgroundColor: hud.jetpackActive ? '#E11D48' : '#38BDF8',
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Transient Consecutive-Hit Combo Counter (Arena & Race) */}
        {hud.comboCount >= 2 && (
          <div
            data-testid="hud-combo"
            className={`self-start mt-1 -rotate-2 border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-2.5 py-1.5 min-w-[122px] sm:min-w-[144px] pointer-events-none ${
              hud.comboCount >= 4 ? 'bg-[#FFE4E6]' : 'bg-[#FEF3C7]'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2 leading-none">
              <span className="font-display font-extrabold text-2xl sm:text-3xl text-[#E11D48] font-mono-num">
                {hud.comboCount}x
              </span>
              <span className="font-display font-extrabold text-[11px] sm:text-xs uppercase tracking-wider text-[#141418]">
                {getComboRankLabel(hud.comboCount)}
              </span>
            </div>
            <div className="mt-1 h-1.5 bg-[#FAF7F0] border border-[#141418] rounded-xs overflow-hidden">
              <div
                className="h-full transition-none"
                style={{
                  width: `${Math.round(hud.comboTimerRatio * 100)}%`,
                  backgroundColor: hud.comboCount >= 4 ? '#E11D48' : '#F59E0B',
                }}
              />
            </div>
          </div>
        )}
        {/* Contextual Top Strip: 3s Opening Truce, Tournament Round, Active Boss HP Bar, or Training Dojo Hint */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-none">
          {hud.raceStarted && hud.combatTruceTimer > 0 && (
            <div
              data-testid="hud-truce"
              className="inline-flex items-center gap-1.5 bg-[#DBEAFE] border-2 border-[#141418] shadow-[2px_2px_0_#141418] rounded-md px-2.5 py-1 text-xs font-display font-extrabold text-[#141418]"
            >
              <Shield className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Trêve · {hud.combatTruceTimer.toFixed(1)}s</span>
            </div>
          )}

          {hud.tournamentLabel && (
            <div
              data-testid="hud-tournament"
              className="inline-flex items-center gap-1.5 bg-[#FEF3C7] border-2 border-[#141418] shadow-[2px_2px_0_#141418] rounded-md px-2.5 py-1 text-xs font-display font-extrabold text-[#141418]"
            >
              <span>{hud.tournamentLabel}</span>
            </div>
          )}

          {hud.activeBossName && (
            <div
              data-testid="hud-boss-bar"
              className="flex items-center gap-2 bg-[#FFE4E6] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-2.5 py-1 min-w-[200px]"
            >
              <Crown className="w-4 h-4 text-[#DC2626] shrink-0" />
              <div className="flex-1 flex flex-col gap-0.5">
                <span className="text-[10px] font-display font-extrabold uppercase text-[#141418] leading-none">
                  {hud.activeBossName}
                </span>
                <div className="h-2 bg-[#FAF7F0] border border-[#141418] rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-[#DC2626] transition-none"
                    style={{ width: `${Math.max(0, Math.min(100, Math.round(hud.activeBossHpRatio * 100)))}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {hud.matchType === 'vector' && (hud.flowCombo > 0 || hud.flowScore > 0) && (
            <div
              data-testid="hud-flow"
              className="inline-flex items-center gap-1.5 bg-[#CCFBF1] border-2 border-[#141418] shadow-[2px_2px_0_#141418] rounded-md px-2.5 py-1 text-xs font-display font-extrabold text-[#141418]"
            >
              <Zap className="w-3.5 h-3.5 text-[#0891B2]" />
              <span>
                FLOW {hud.flowCombo > 1 ? `x${hud.flowCombo} · ` : ''}
                {hud.flowScore}
              </span>
            </div>
          )}

          {(hud.weather !== 'clear' || activeModifiersLabels.length > 0) && (
            <div
              data-testid="hud-weather-mods"
              className="inline-flex items-center gap-1.5 bg-[#FAF7F0]/95 border-2 border-[#141418] rounded-md px-2 py-0.5 text-[10px] font-extrabold text-[#141418]"
            >
              {hud.weather !== 'clear' && (
                <span className="inline-flex items-center gap-1 text-[#2563EB]">
                  <CloudLightning className="w-3 h-3" />
                  {weatherMeta?.label ?? hud.weather}
                </span>
              )}
              {activeModifiersLabels.length > 0 && (
                <span className="text-[#E11D48]">{activeModifiersLabels.join(' · ')}</span>
              )}
            </div>
          )}

          {isTraining && (
            <div
              data-testid="hud-training-tip"
              className="bg-[#FAF7F0]/95 border-2 border-[#141418] shadow-[2px_2px_0_#141418] rounded-md px-2.5 py-1 text-[11px] font-bold text-[#141418]"
            >
              Dojo · Teste Endurance, Parade (G), Esquive (Shift), Grappin (Tenir Saut) et les 4 Armes
            </div>
          )}
        </div>
      </div>

      {/* Transient Center Countdown OR Survival Wave Announcement */}
      {!hud.raceStarted && hud.countdown > 0 && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
          <div className="font-display font-extrabold text-7xl sm:text-8xl text-[#E11D48] ink-stroke-text">
            {Math.ceil(hud.countdown)}
          </div>
        </div>
      )}

      {isSurvival && hud.raceStarted && hud.survivalWaveBannerTimer > 0 && (
        <div className="fixed inset-x-0 top-24 z-30 flex items-center justify-center pointer-events-none">
          <div className="font-display font-extrabold text-3xl sm:text-5xl text-[#E11D48] ink-stroke-text">
            {hud.survivalWave % 3 === 0 ? `VAGUE ${hud.survivalWave} · BOSS !` : `VAGUE ${hud.survivalWave}`}
          </div>
        </div>
      )}

      {/* Mobile Touch Layout Customizer Popover */}
      {touchEnabled && showTouchConfig && (
        <div
          data-testid="touch-customizer"
          className={`fixed right-3 z-40 w-64 max-h-[calc(100dvh-56px)] overflow-y-auto bg-[#FAF7F0] border-2 border-[#141418] shadow-[4px_4px_0_#141418] rounded-lg p-3 flex flex-col gap-2 pointer-events-auto ${
            isShortLandscape ? 'top-12' : 'top-16'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-display font-extrabold text-xs uppercase text-[#141418]">
              Touches Mobiles
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeTouchLayout({ ...DEFAULT_TOUCH_LAYOUT, customPositions: undefined })
              }
              className="text-[11px] font-bold text-[#E11D48] underline cursor-pointer"
            >
              Réinitialiser
            </button>
          </div>
          <label className="flex flex-col gap-0.5 text-[11px] font-bold text-[#141418]">
            <span>Taille ({Math.round(touchLayout.scale * 100)}%)</span>
            <input
              type="range"
              min={0.8}
              max={1.25}
              step={0.05}
              value={touchLayout.scale}
              onChange={(e) =>
                onChangeTouchLayout({ ...touchLayout, scale: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[11px] font-bold text-[#141418]">
            <span>Hauteur (+{Math.round(touchLayout.offsetY)}px)</span>
            <input
              type="range"
              min={0}
              max={64}
              step={4}
              value={touchLayout.offsetY}
              onChange={(e) =>
                onChangeTouchLayout({ ...touchLayout, offsetY: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[11px] font-bold text-[#141418]">
            <span>Opacité ({Math.round(touchLayout.opacity * 100)}%)</span>
            <input
              type="range"
              min={0.55}
              max={1}
              step={0.05}
              value={touchLayout.opacity}
              onChange={(e) =>
                onChangeTouchLayout({ ...touchLayout, opacity: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex items-center justify-between text-[11px] font-bold text-[#141418] cursor-pointer">
            <span>Auto-Sprint (Course / Vector)</span>
            <input
              type="checkbox"
              checked={Boolean(touchLayout.autoSprint)}
              onChange={(e) =>
                onChangeTouchLayout({ ...touchLayout, autoSprint: e.target.checked })
              }
            />
          </label>
          <label className="flex items-center justify-between text-[11px] font-bold text-[#141418] cursor-pointer">
            <span>Glisser-déposer libre</span>
            <input
              type="checkbox"
              checked={dragMode}
              onChange={(e) => setDragMode(e.target.checked)}
            />
          </label>
          <div className="border-t border-[#141418]/15 pt-1.5 flex flex-col gap-1">
            <label className="flex items-center justify-between text-[10px] font-bold text-[#141418]">
              <span>Musique {Math.round(audioSettings.musicVolume * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioSettings.musicVolume}
                onChange={(e) =>
                  onChangeAudioSettings({ ...audioSettings, musicVolume: Number(e.target.value) })
                }
                className="w-24"
              />
            </label>
            <label className="flex items-center justify-between text-[10px] font-bold text-[#141418]">
              <span>SFX {Math.round(audioSettings.sfxVolume * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioSettings.sfxVolume}
                onChange={(e) =>
                  onChangeAudioSettings({ ...audioSettings, sfxVolume: Number(e.target.value) })
                }
                className="w-24"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              setDragMode(false);
              setShowTouchConfig(false);
            }}
            className="ink-btn bg-[#141418] text-[#FAF7F0] text-xs font-bold py-1.5 rounded cursor-pointer"
          >
            Valider
          </button>
        </div>
      )}

      {/* Mobile Touch Ergonomics: Sliding ◀ / ▶ Pad + Clean 5-Button Action Cluster (SAUT, COUP, BAS, DASH, PIÈGE) */}
      {touchEnabled ? (
        <div data-testid="mobile-gamepad" className="pointer-events-none">
          {/* Bottom-Left: Oversized Sliding Left / Right Directional Pad */}
          <TouchDirectionPad
            touchLayout={touchLayout}
            safeScale={safeTouchScale}
            vibrationLevel={audioSettings.vibrationLevel}
            dragMode={dragMode}
            onDragPosition={handleDragPosition}
            onVirtualInput={onVirtualInput}
          />

          {/* Bottom-Right: Ergonomic Action Cluster (supports free drag-and-drop when dragMode active) */}
          <div
            data-testid="mobile-action-cluster"
            onPointerDown={(e) => {
              if (!dragMode) return;
              e.preventDefault();
              e.stopPropagation();
              clusterDragPtrRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              const w = Math.max(1, window.innerWidth);
              const h = Math.max(1, window.innerHeight);
              handleDragPosition('cluster', {
                x: Math.max(12, Math.min(90, Math.round((e.clientX / w) * 1000) / 10)),
                y: Math.max(18, Math.min(90, Math.round((e.clientY / h) * 1000) / 10)),
              });
            }}
            onPointerMove={(e) => {
              if (!dragMode || clusterDragPtrRef.current !== e.pointerId) return;
              e.preventDefault();
              const w = Math.max(1, window.innerWidth);
              const h = Math.max(1, window.innerHeight);
              handleDragPosition('cluster', {
                x: Math.max(12, Math.min(90, Math.round((e.clientX / w) * 1000) / 10)),
                y: Math.max(18, Math.min(90, Math.round((e.clientY / h) * 1000) / 10)),
              });
            }}
            onPointerUp={(e) => {
              if (clusterDragPtrRef.current === e.pointerId) clusterDragPtrRef.current = null;
            }}
            onPointerCancel={() => {
              clusterDragPtrRef.current = null;
            }}
            className={`fixed z-20 ${
              dragMode
                ? 'pointer-events-auto cursor-move p-1 rounded-2xl border-2 border-dashed border-[#E11D48] bg-[#E11D48]/10'
                : 'pointer-events-none'
            }`}
            style={
              touchLayout.customPositions?.cluster
                ? {
                    left: `${touchLayout.customPositions.cluster.x}%`,
                    top: `${touchLayout.customPositions.cluster.y}%`,
                    transform: `translate(-50%, -50%) scale(${safeTouchScale})`,
                    transformOrigin: 'center center',
                    opacity: touchLayout.opacity,
                  }
                : {
                    right: 'max(10px, env(safe-area-inset-right) + 8px)',
                    bottom: `calc(max(14px, env(safe-area-inset-bottom) + 8px) + ${Math.round(touchLayout.offsetY)}px)`,
                    transform: `scale(${safeTouchScale})`,
                    transformOrigin: 'bottom right',
                    opacity: touchLayout.opacity,
                  }
            }
          >
            {dragMode && (
              <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#E11D48] text-[#FAF7F0] text-[9px] font-display font-extrabold uppercase whitespace-nowrap pointer-events-none">
                Glisser
              </span>
            )}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 items-end justify-items-center pointer-events-none">
              {/* Row 1, Col 1: Piège */}
              <TouchPadButton
                action="v_trap"
                label={trapInfo ? `Utiliser ${trapInfo.name}` : 'Piège en recharge'}
                hapticMs={14}
                vibrationLevel={audioSettings.vibrationLevel}
                disabled={dragMode}
                onVirtualInput={onVirtualInput}
                className={`w-[48px] h-[48px] sm:w-[54px] sm:h-[54px] relative overflow-hidden ${
                  trapInfo ? 'bg-[#F59E0B]/95 text-[#141418]' : 'bg-[#EAE5DA]/90 text-[#57534E]'
                }`}
                pressedClassName="!bg-[#141418] !text-[#FAF7F0]"
              >
                {trapInfo ? (
                  <>
                    <TrapIcon kind={trapInfo.kind} className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="text-[8px] font-display font-extrabold uppercase leading-none mt-0.5">
                      Piège
                    </span>
                  </>
                ) : (
                  <>
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-[#141418]/18"
                      style={{ height: `${Math.round(hud.trapRegenProgress * 100)}%` }}
                    />
                    <span className="relative text-[8px] sm:text-[9px] font-display font-extrabold uppercase leading-none">
                      Piège
                    </span>
                  </>
                )}
              </TouchPadButton>

              {/* Row 1, Col 2: Dash */}
              <TouchPadButton
                action="v_dash"
                label="Dash"
                hapticMs={14}
                vibrationLevel={audioSettings.vibrationLevel}
                disabled={dragMode}
                onVirtualInput={onVirtualInput}
                className={`w-[48px] h-[48px] sm:w-[54px] sm:h-[54px] ${
                  hud.dashReadyRatio >= 1
                    ? 'bg-[#141418]/94 text-[#FAF7F0]'
                    : 'bg-[#141418]/48 text-[#FAF7F0]/75'
                }`}
                pressedClassName="!bg-[#E11D48] !text-[#FAF7F0]"
              >
                <Zap className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.6]" />
                <span className="text-[8px] font-display font-extrabold uppercase leading-none mt-0.5">
                  Dash
                </span>
              </TouchPadButton>

              {/* Row 1, Col 3: Compact ULT / PARADE stacked cleanly above SAUT */}
              <div className="flex flex-col gap-1 pointer-events-none">
                <TouchPadButton
                  action="v_ult"
                  label="Ultime"
                  hapticMs={18}
                  vibrationLevel={audioSettings.vibrationLevel}
                  disabled={dragMode}
                  onVirtualInput={onVirtualInput}
                  className={`w-[42px] h-[24px] !rounded-md text-[8px] font-display font-extrabold uppercase ${
                    hud.ultimateEnergy >= 100
                      ? 'bg-[#9333EA] text-[#FAF7F0] border-2 border-[#141418]'
                      : 'bg-[#EAE5DA]/85 text-[#57534E]'
                  }`}
                  pressedClassName="!bg-[#7E22CE] !text-[#FAF7F0]"
                >
                  <span>ULT {Math.floor(hud.ultimateEnergy)}%</span>
                </TouchPadButton>
                <TouchPadButton
                  action="v_parry"
                  label="Parade"
                  hapticMs={12}
                  vibrationLevel={audioSettings.vibrationLevel}
                  disabled={dragMode}
                  onVirtualInput={onVirtualInput}
                  className="w-[42px] h-[24px] !rounded-md bg-[#FEF3C7]/95 text-[#141418] text-[8px] font-display font-extrabold uppercase"
                  pressedClassName="!bg-[#F59E0B] !text-[#FAF7F0]"
                >
                  <span>PAR</span>
                </TouchPadButton>
              </div>

              {/* Row 2, Col 1: Dedicated BAS / Gliss / Descendre Tunnel */}
              <TouchPadButton
                action="v_down"
                label="Descendre ou glisser"
                hapticMs={10}
                vibrationLevel={audioSettings.vibrationLevel}
                disabled={dragMode}
                onVirtualInput={onVirtualInput}
                className="w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] bg-[#DBEAFE]/95 text-[#141418]"
                pressedClassName="!bg-[#2563EB] !text-[#FAF7F0]"
              >
                <ChevronDown className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
                <span className="text-[8px] sm:text-[9px] font-display font-extrabold uppercase leading-none">
                  Bas
                </span>
              </TouchPadButton>

              {/* Row 2, Col 2: COUP / Arme / Shoryuken */}
              <TouchPadButton
                action="v_attack"
                label={weaponInfo ? `Attaquer avec ${weaponInfo.name}` : 'Frapper (maintenir pour Shoryuken)'}
                hapticMs={16}
                vibrationLevel={audioSettings.vibrationLevel}
                disabled={dragMode}
                onVirtualInput={onVirtualInput}
                className={`w-[56px] h-[56px] sm:w-[62px] sm:h-[62px] relative overflow-hidden ${
                  hud.attackCharge >= 0.55
                    ? 'bg-[#F59E0B] text-[#141418]'
                    : weaponInfo
                      ? 'bg-[#141418] text-[#FAF7F0]'
                      : 'bg-[#E11D48]/96 text-[#FAF7F0]'
                }`}
                pressedClassName="!bg-[#9F1239]"
              >
                {hud.attackCharge > 0 && (
                  <div
                    data-testid="mobile-charge-fill"
                    className="absolute bottom-0 left-0 right-0 bg-[#F59E0B]/95 pointer-events-none"
                    style={{ height: `${Math.round(hud.attackCharge * 100)}%` }}
                  />
                )}
                {weaponInfo && hud.attackCharge < 0.55 ? (
                  <>
                    <div className="relative bg-[#FAF7F0] rounded-full p-0.5 border border-[#141418]">
                      <WeaponIcon kind={weaponInfo.kind} className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <span className="relative text-[8px] font-display font-extrabold uppercase leading-none mt-0.5">
                      {weaponInfo.shortName} {hud.weaponAmmo}
                    </span>
                  </>
                ) : (
                  <>
                    <Swords className="relative w-5 h-5 sm:w-6 sm:h-6 stroke-[2.6]" />
                    <span className="relative text-[8px] sm:text-[9px] font-display font-extrabold uppercase leading-none mt-0.5">
                      {hud.attackCharge >= 0.55 ? 'Shoryu' : 'Coup'}
                    </span>
                  </>
                )}
              </TouchPadButton>

              {/* Row 2, Col 3: Primary Large SAUT / Jetpack / Grappin */}
              <TouchPadButton
                action="v_jump"
                label="Sauter, Jetpack ou Grappin"
                hapticMs={12}
                vibrationLevel={audioSettings.vibrationLevel}
                disabled={dragMode}
                onVirtualInput={onVirtualInput}
                className={`w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] ${
                  hud.jetpackActive
                    ? 'bg-[#F97316] text-[#FAF7F0]'
                    : 'bg-[#16A34A]/95 text-[#FAF7F0]'
                }`}
                pressedClassName="!bg-[#15803D]"
              >
                <ChevronUp className="w-7 h-7 sm:w-8 sm:h-8 stroke-[3.2] -mb-0.5" />
                <span className="text-[9px] sm:text-[10px] font-display font-extrabold uppercase leading-none">
                  {hud.jetpackFuel > 0 ? 'Vol' : 'Saut'}
                </span>
              </TouchPadButton>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-end justify-between gap-4">
          {/* Bottom-Left: Primary Player Equipment Cluster (Desktop) */}
          <div className="flex items-end gap-3">
            {/* Trap Socket */}
            <div className="bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-3 py-2 flex items-center gap-3 min-w-[205px]">
              <div className="w-10 h-10 rounded border-2 border-[#141418] bg-[#EAE5DA] flex items-center justify-center shrink-0 relative overflow-hidden">
                {trapInfo ? (
                  <TrapIcon kind={trapInfo.kind} className="w-7 h-7" />
                ) : (
                  <div
                    className="absolute bottom-0 left-0 right-0 bg-[#141418]/18"
                    style={{ height: `${Math.round(hud.trapRegenProgress * 100)}%` }}
                  />
                )}
                {!trapInfo && (
                  <span className="relative text-xs font-mono-num font-bold text-[#57534E]">...</span>
                )}
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-[#141418] truncate">
                    {trapInfo ? trapInfo.name : 'Recharge piège'}
                  </span>
                  <span className="text-[10px] font-mono-num font-bold text-[#FAF7F0] bg-[#141418] px-1.5 py-0.5 rounded-sm">
                    E
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#57534E] truncate">
                  {trapInfo ? trapInfo.role : 'Touche une caisse ?'}
                </span>
              </div>
            </div>

            {/* Active Weapon Socket (Desktop) */}
            {weaponInfo && (
              <div
                data-testid="hud-weapon"
                className="bg-[#FEF3C7] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-3 py-2 flex items-center gap-2.5 min-w-[178px]"
              >
                <div className="w-10 h-10 rounded border-2 border-[#141418] bg-[#FAF7F0] flex items-center justify-center shrink-0">
                  <WeaponIcon kind={weaponInfo.kind} className="w-7 h-7" />
                </div>
                <div className="flex flex-col leading-tight min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-[#141418] truncate">
                      {weaponInfo.name}
                    </span>
                    <span className="text-[10px] font-mono-num font-bold text-[#FAF7F0] bg-[#E11D48] px-1.5 py-0.5 rounded-sm">
                      F
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    {Array.from({ length: Math.max(1, hud.weaponMaxAmmo) }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-2 flex-1 max-w-[14px] rounded-xs border border-[#141418] ${
                          idx < hud.weaponAmmo ? 'bg-[#E11D48]' : 'bg-[#FAF7F0]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Dash + Ultimate Meter + Hits */}
            <div className="hidden sm:flex flex-col gap-1 bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-3 py-2 min-w-[138px]">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#141418]">
                <span>Dash</span>
                <span className="font-mono-num text-[#57534E]">SHIFT</span>
              </div>
              <div className="h-2 bg-[#EAE5DA] border border-[#141418] rounded-xs overflow-hidden">
                <div
                  className="h-full transition-none"
                  style={{
                    width: `${Math.round(hud.dashReadyRatio * 100)}%`,
                    backgroundColor: hud.dashReadyRatio >= 1 ? '#E11D48' : '#57534E',
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold text-[#141418] mt-0.5">
                <span>Ultime {Math.floor(hud.ultimateEnergy)}%</span>
                <span className="font-mono-num text-[#9333EA]">U</span>
              </div>
              <div className="h-2 bg-[#EAE5DA] border border-[#141418] rounded-xs overflow-hidden">
                <div
                  className="h-full transition-none"
                  style={{
                    width: `${Math.min(100, Math.round(hud.ultimateEnergy))}%`,
                    backgroundColor: hud.ultimateEnergy >= 100 ? '#9333EA' : '#38BDF8',
                  }}
                />
              </div>
              <div className="text-[10px] font-bold text-[#57534E] font-mono-num">
                G Parade · {hud.hitsLanded} coups
              </div>
            </div>
          </div>

          {/* Bottom-Right: Local 2P Trap Display */}
          {mode === 'local2p' && (
            <div className="bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-3 py-2 flex items-center gap-2.5">
              <div className="flex flex-col items-end leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono-num font-bold text-[#FAF7F0] bg-[#DC2626] px-1.5 py-0.5 rounded-sm">
                    L
                  </span>
                  <span className="text-xs font-extrabold text-[#141418]">
                    J2 · {p2TrapInfo ? p2TrapInfo.name : 'Vide'}
                  </span>
                </div>
                <span className="text-[11px] text-[#57534E]">K Frapper · Shift Dash</span>
              </div>
              <div className="w-9 h-9 rounded border-2 border-[#141418] bg-[#EAE5DA] flex items-center justify-center shrink-0">
                {p2TrapInfo ? <TrapIcon kind={p2TrapInfo.kind} className="w-6 h-6" /> : <span className="text-xs">-</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export { STICKMAN_APPEARANCES };
