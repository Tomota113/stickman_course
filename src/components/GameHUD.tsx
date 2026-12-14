import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { STICKMAN_APPEARANCES, TRAP_META } from '../game/constants';
import type { GameMode, MatchType, TrapKind } from '../game/types';
import { TrapIcon } from './StickIcons';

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
  hp: number;
  maxHp: number;
  stocks: number;
  kosScored: number;
  aliveCount: number;
  heldTrap: TrapKind | null;
  trapRegenProgress: number;
  dashReadyRatio: number;
  hitsLanded: number;
  p2HeldTrap: TrapKind | null;
  pins: HUDProgressPin[];
}

interface GameHUDProps {
  mode: GameMode;
  hud: HUDSnapshot;
  muted: boolean;
  onToggleMute: () => void;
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

export function GameHUD({
  mode,
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onVirtualInput,
}: GameHUDProps) {
  const trapInfo = hud.heldTrap ? TRAP_META[hud.heldTrap] : null;
  const p2TrapInfo = hud.p2HeldTrap ? TRAP_META[hud.p2HeldTrap] : null;
  const isArena = hud.matchType === 'arena';
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: Placement/Progress or Arena Vitality (Left) + Timer & Utilities (Right) */}
      <div className="flex items-start justify-between gap-4">
        {isArena ? (
          /* Arena Mode Top-Left: Stock Sockets + HP Bar + K.O.s */
          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                  Vies
                </span>
                <div className="flex items-center gap-1.5" data-testid="hud-stocks">
                  {[0, 1, 2].map((idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full border-2 border-[#141418] ${
                        idx < hud.stocks ? 'bg-[#E11D48]' : 'bg-[#FAF7F0]/70'
                      }`}
                    />
                  ))}
                </div>
                <span
                  data-testid="hud-hp"
                  className="text-xs font-mono-num font-extrabold text-[#141418] ink-stroke-text ml-1"
                >
                  {hpPct} PV
                </span>
              </div>
              <div className="w-44 sm:w-52 h-3.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-sm overflow-hidden">
                <div
                  className="h-full transition-none"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 50 ? '#16A34A' : hpPct > 25 ? '#F59E0B' : '#E11D48',
                  }}
                />
              </div>
            </div>

            <div className="flex items-baseline gap-4 pt-0.5">
              <div className="flex flex-col leading-none">
                <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                  K.O.
                </span>
                <span
                  data-testid="hud-kos"
                  className="font-display font-extrabold text-3xl text-[#141418] ink-stroke-text font-mono-num"
                >
                  {hud.kosScored}
                </span>
              </div>
              <div className="hidden sm:flex flex-col leading-none">
                <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                  En lice
                </span>
                <span className="font-display font-extrabold text-2xl text-[#141418] ink-stroke-text font-mono-num">
                  {hud.aliveCount}/{hud.totalRacers}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Race Mode Top-Left: Placement & Sketchbook Race Track Bar */
          <div className="flex items-center gap-4">
            <div className="flex flex-col leading-none">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
                Rang
              </span>
              <div className="flex items-baseline gap-1">
                <span
                  data-testid="hud-rank"
                  className="font-display font-extrabold text-3xl sm:text-4xl text-[#141418] ink-stroke-text font-mono-num"
                >
                  {formatOrdinal(hud.rank)}
                </span>
                <span className="text-sm font-bold text-[#57534E] ink-stroke-text font-mono-num">
                  /{hud.totalRacers}
                </span>
              </div>
            </div>

            {/* Live Race Progress Line */}
            <div className="hidden sm:flex flex-col gap-1 w-52 md:w-64 pt-1">
              <div className="flex justify-between text-[11px] font-bold text-[#57534E] ink-stroke-text">
                <span>Départ</span>
                <span>Arrivée</span>
              </div>
              <div className="relative h-3.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-sm">
                {/* Checkered finish marker */}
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
          </div>
        )}

        {/* Top-Right Cluster: Timer + Square Utility Buttons */}
        <div className="flex items-center gap-2 sm:gap-3 pointer-events-auto">
          <div className="flex flex-col items-end leading-none mr-1">
            <span className="text-[11px] font-bold tracking-wider uppercase text-[#57534E] ink-stroke-text">
              {isArena ? 'Temps' : 'Chrono'}
            </span>
            <span
              data-testid="hud-timer"
              className={`font-mono-num font-bold text-2xl sm:text-3xl ink-stroke-text ${
                isArena && hud.arenaTimeRemaining <= 15 ? 'text-[#E11D48]' : 'text-[#141418]'
              }`}
            >
              {isArena ? formatCountdownClock(hud.arenaTimeRemaining) : formatTimer(hud.raceTime)}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Activer le son (M)' : 'Couper le son (M)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="ink-btn w-10 h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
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
              className="ink-btn w-10 h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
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
            className="ink-btn w-10 h-10 bg-[#FAF7F0] text-[#141418] rounded-md flex items-center justify-center cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Transient Center Countdown */}
      {!hud.raceStarted && hud.countdown > 0 && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="font-display font-extrabold text-7xl sm:text-8xl text-[#E11D48] ink-stroke-text">
            {Math.ceil(hud.countdown)}
          </div>
        </div>
      )}

      {/* Bottom Row: Held Trap & Dash Socket (Left) + Optional P2 Trap (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Primary Player Equipment Cluster */}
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

          {/* Dash Meter + Hits */}
          <div className="hidden sm:flex flex-col gap-1 bg-[#FAF7F0] border-2 border-[#141418] shadow-[3px_3px_0_#141418] rounded-md px-3 py-2 min-w-[116px]">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#141418]">
              <span>Dash</span>
              <span className="font-mono-num text-[10px] text-[#57534E]">SHIFT</span>
            </div>
            <div className="h-2.5 bg-[#EAE5DA] border border-[#141418] rounded-xs overflow-hidden">
              <div
                className="h-full transition-none"
                style={{
                  width: `${Math.round(hud.dashReadyRatio * 100)}%`,
                  backgroundColor: hud.dashReadyRatio >= 1 ? '#E11D48' : '#57534E',
                }}
              />
            </div>
            <div className="text-[11px] font-bold text-[#57534E] font-mono-num">
              Coups · {hud.hitsLanded}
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

        {/* Mobile Touch Controls (only rendered below md breakpoint) */}
        {mode !== 'local2p' && (
          <div className="flex md:hidden items-center gap-2 pointer-events-auto">
            <button
              type="button"
              aria-label="Sauter"
              onPointerDown={() => onVirtualInput('v_jump', true)}
              onPointerUp={() => onVirtualInput('v_jump', false)}
              onPointerLeave={() => onVirtualInput('v_jump', false)}
              className="ink-btn w-12 h-12 bg-[#FAF7F0] text-[#141418] font-display font-extrabold text-xs rounded-md"
            >
              Saut
            </button>
            <button
              type="button"
              aria-label="Frapper"
              onPointerDown={() => onVirtualInput('v_attack', true)}
              onPointerUp={() => onVirtualInput('v_attack', false)}
              onPointerLeave={() => onVirtualInput('v_attack', false)}
              className="ink-btn w-12 h-12 bg-[#E11D48] text-[#FAF7F0] font-display font-extrabold text-xs rounded-md"
            >
              Coup
            </button>
            <button
              type="button"
              aria-label="Lancer un piège"
              onPointerDown={() => onVirtualInput('v_trap', true)}
              onPointerUp={() => onVirtualInput('v_trap', false)}
              onPointerLeave={() => onVirtualInput('v_trap', false)}
              className="ink-btn w-12 h-12 bg-[#F59E0B] text-[#141418] font-display font-extrabold text-xs rounded-md"
            >
              Piège
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export { STICKMAN_APPEARANCES };
