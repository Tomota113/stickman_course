import { STICKMAN_APPEARANCES } from '../game/constants';
import { ARENA_LIST, TRACK_LIST } from '../game/tracks';
import type { RaceSummary } from '../game/types';
import { StickmanAvatar } from './StickIcons';

interface PauseModalProps {
  canRestart: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  canRestart,
  onResume,
  onRestart,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="ink-card w-full max-w-sm rounded-lg p-6 flex flex-col gap-5 text-center"
      >
        <div>
          <h2 id="pause-title" className="font-display font-extrabold text-3xl text-[#141418]">
            Pause
          </h2>
          <p className="text-xs font-medium text-[#57534E] mt-1">
            Appuie sur Échap ou P pour reprendre la course.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-base py-3 rounded-md cursor-pointer"
          >
            Reprendre
          </button>
          {canRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn bg-[#FAF7F0] text-[#141418] font-bold text-sm py-2.5 rounded-md cursor-pointer"
            >
              Recommencer
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="ink-btn bg-[#EAE5DA] text-[#141418] font-bold text-sm py-2.5 rounded-md cursor-pointer"
          >
            Menu Principal
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultsModalProps {
  summary: RaceSummary;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function ResultsModal({
  summary,
  onPlayAgain,
  onReturnTitle,
}: ResultsModalProps) {
  const isArena = summary.matchType === 'arena';
  const trackName =
    [...TRACK_LIST, ...ARENA_LIST].find((t) => t.id === summary.trackId)?.name ?? summary.trackId;
  const winner = summary.rankings[0];
  const playerRow = summary.rankings.find((r) => r.isHuman) ?? summary.rankings[0];
  const playerWon = playerRow && playerRow.rank === 1;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="results-title"
        className="ink-card w-full max-w-lg rounded-lg p-6 flex flex-col gap-5"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#141418]/15 pb-3">
          <div>
            <h2 id="results-title" className="font-display font-extrabold text-3xl text-[#141418]">
              {isArena
                ? playerWon
                  ? "Champion de l'Arène !"
                  : 'Bagarre Terminée'
                : playerWon
                  ? 'Victoire !'
                  : 'Course Terminée'}
            </h2>
            <p className="text-xs font-bold text-[#57534E] mt-0.5">
              {trackName} · Vainqueur : {winner?.name ?? 'Stickman'}
            </p>
          </div>
          {!isArena && summary.isNewRecord && (
            <span className="font-display font-extrabold text-xs text-[#E11D48] bg-[#FFE4E6] border-2 border-[#141418] px-2.5 py-1 rounded-md">
              Nouveau Record
            </span>
          )}
        </div>

        {/* Mastery Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          {isArena ? (
            <>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">K.O. réussis</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.kosScored ?? 0}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Vies restantes</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.stocks ?? 0}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Coups portés</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.hitsLanded ?? 0}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Temps</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {(playerRow?.finishTime ?? summary.duration).toFixed(1)}s
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Coups portés</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.hitsLanded ?? 0}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Pièges réussis</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.trapsHit ?? 0}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Rankings Table */}
        <div className="flex flex-col gap-1.5">
          {summary.rankings.map((row) => {
            const app = STICKMAN_APPEARANCES[row.colorIndex % STICKMAN_APPEARANCES.length];
            return (
              <div
                key={row.id}
                className={`flex items-center justify-between px-3 py-2 rounded-md border-2 border-[#141418] ${
                  row.rank === 1 ? 'bg-[#FEF3C7]' : 'bg-[#FAF7F0]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-num font-extrabold text-sm w-6 text-[#141418]">
                    #{row.rank}
                  </span>
                  <StickmanAvatar
                    bodyColor={app.bodyColor}
                    scarfColor={app.scarfColor}
                    headStyle={app.headStyle}
                    className="w-6 h-6"
                  />
                  <span className="text-sm font-bold text-[#141418]">{row.name}</span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono-num font-bold text-[#57534E]">
                  {isArena ? (
                    <>
                      <span>{row.kosScored ?? 0} K.O.</span>
                      <span className="text-[#141418]">
                        {(row.stocks ?? 0) > 0 ? `${row.stocks} vie${(row.stocks ?? 0) > 1 ? 's' : ''}` : 'Éliminé'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{row.hitsLanded} coups</span>
                      <span className="text-[#141418]">
                        {row.finishTime !== null ? `${row.finishTime.toFixed(1)}s` : `${Math.round(row.progress * 100)}%`}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onReturnTitle}
            className="ink-btn bg-[#FAF7F0] text-[#141418] font-bold text-sm px-5 py-2.5 rounded-md cursor-pointer"
          >
            Menu
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2.5 rounded-md cursor-pointer"
          >
            Rejouer
          </button>
        </div>
      </div>
    </div>
  );
}
