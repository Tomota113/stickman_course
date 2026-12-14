import { STICKMAN_APPEARANCES } from '../game/constants';
import { TRACK_LIST } from '../game/tracks';
import type { GameMode, TrackId } from '../game/types';
import { StickmanAvatar, StickRushLogo } from './StickIcons';

interface TitleScreenProps {
  mode: GameMode;
  trackId: TrackId;
  colorIndex: number;
  bestTime: number | null;
  onSelectMode: (mode: GameMode) => void;
  onSelectTrack: (track: TrackId) => void;
  onSelectColor: (index: number) => void;
  onStart: () => void;
  onOpenLobby: () => void;
}

export function TitleScreen({
  mode,
  trackId,
  colorIndex,
  bestTime,
  onSelectMode,
  onSelectTrack,
  onSelectColor,
  onStart,
  onOpenLobby,
}: TitleScreenProps) {
  const handlePrimaryAction = () => {
    if (mode === 'online') {
      onOpenLobby();
    } else {
      onStart();
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8 lg:p-10">
      {/* Subtle warm paper negative-space veil on the left third so text stays crisp over live AI canvas */}
      <div
        className="fixed inset-y-0 left-0 w-full sm:w-[460px] lg:w-[500px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(246,242,232,0.96) 0%, rgba(246,242,232,0.88) 72%, rgba(246,242,232,0) 100%)',
        }}
      />

      <main className="relative z-10 pointer-events-auto max-w-[400px] w-full flex flex-col gap-5 mt-1 sm:mt-4">
        {/* Bespoke SVG Title Lockup */}
        <div>
          <StickRushLogo className="w-[270px] sm:w-[320px] h-auto" />
          <p className="mt-1.5 text-sm sm:text-[15px] font-medium text-[#57534E] leading-snug max-w-[36ch]">
            Course parkour, coups de poing et pièges explosifs dans un cahier d&apos;animation vivant.
          </p>
        </div>

        {/* Mode Segmented Selector */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold tracking-wider text-[#57534E]">Mode de jeu</span>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EAE5DA] border-2 border-[#141418] rounded-md">
            {(
              [
                { id: 'solo', label: 'Solo vs IA' },
                { id: 'local2p', label: '2 Joueurs' },
                { id: 'online', label: 'En ligne' },
              ] as const
            ).map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectMode(opt.id)}
                  className={`py-2 px-2 text-xs sm:text-sm font-bold rounded whitespace-nowrap transition-colors cursor-pointer ${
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

        {/* Track Selector */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold tracking-wider text-[#57534E]">Parcours</span>
            {bestTime !== null && (
              <span className="text-xs font-mono-num font-bold text-[#57534E]">
                Record · {bestTime.toFixed(1)}s
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {TRACK_LIST.map((t) => {
              const active = trackId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTrack(t.id)}
                  className={`text-center px-2 py-2 rounded-md border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FAF7F0] border-[#141418] shadow-[3px_3px_0_#141418]'
                      : 'bg-[#FAF7F0]/70 border-[#141418]/30 hover:border-[#141418]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#141418] whitespace-nowrap">{t.name}</div>
                </button>
              );
            })}
          </div>
          <p className="text-xs font-medium text-[#57534E]">
            {TRACK_LIST.find((t) => t.id === trackId)?.subtitle}
          </p>
        </div>

        {/* Stickman Fighter Picker */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold tracking-wider text-[#57534E]">
            Ton Stickman · {STICKMAN_APPEARANCES[colorIndex].label}
          </span>
          <div className="flex items-center gap-2">
            {STICKMAN_APPEARANCES.map((app, idx) => {
              const selected = idx === colorIndex;
              return (
                <button
                  key={app.id}
                  type="button"
                  aria-label={`Choisir ${app.label}`}
                  onClick={() => onSelectColor(idx)}
                  className={`w-11 h-11 rounded-md border-2 flex items-center justify-center cursor-pointer transition-transform ${
                    selected
                      ? 'bg-[#FAF7F0] border-[#141418] shadow-[3px_3px_0_#141418] -translate-y-0.5'
                      : 'bg-[#FAF7F0]/70 border-[#141418]/30 hover:border-[#141418]'
                  }`}
                >
                  <StickmanAvatar
                    bodyColor={app.bodyColor}
                    scarfColor={app.scarfColor}
                    headStyle={app.headStyle}
                    className="w-8 h-8"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA */}
        <div className="pt-1 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={handlePrimaryAction}
            className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-base sm:text-lg px-7 py-3.5 rounded-md whitespace-nowrap cursor-pointer"
          >
            {mode === 'online' ? 'Salon Multijoueur' : 'Lancer la Course'}
          </button>
        </div>
      </main>

      {/* Bottom Safe-Margin Single-Line Borderless Control Hint */}
      <footer className="relative z-10 pointer-events-none">
        <p className="text-xs sm:text-[13px] font-semibold text-[#141418]/80 ink-stroke-text whitespace-nowrap overflow-hidden text-ellipsis">
          {mode === 'local2p'
            ? 'J1 : Q/D Courir · Z/Espace Saut · S Glisser · F Frapper · E Piège · Shift Dash   |   J2 : Flèches · K Frapper · L Piège'
            : 'Q/D ou Flèches Courir · Espace Saut / Double Saut · S Glisser · F ou J Frapper · E Piège · Shift Dash · P Pause'}
        </p>
      </footer>
    </div>
  );
}
