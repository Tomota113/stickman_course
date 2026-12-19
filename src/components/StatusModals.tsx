import { ArrowRight, Award, Crown, RotateCcw, Shield, Trophy } from 'lucide-react';
import { getCampaignMission } from '../game/campaign';
import { STICKMAN_APPEARANCES } from '../game/constants';
import type { MatchRewardSummary } from '../game/progression';
import type { TournamentState } from '../game/tournament';
import { ARENA_LIST, TRACK_LIST, VECTOR_LIST } from '../game/tracks';
import type { AudioSettings, CampaignMedal, RaceSummary } from '../game/types';
import { InkCoinIcon, StickmanAvatar } from './StickIcons';

interface PauseModalProps {
  canRestart: boolean;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  canRestart,
  audioSettings,
  onChangeAudioSettings,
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
        className="ink-card w-full max-w-sm rounded-lg p-5 flex flex-col gap-4 text-center"
      >
        <div>
          <h2 id="pause-title" className="font-display font-extrabold text-3xl text-[#141418]">
            Pause
          </h2>
          <p className="text-xs font-medium text-[#57534E] mt-0.5">
            Appuie sur Échap ou P pour reprendre la partie.
          </p>
        </div>

        {/* Independent Audio & Vibration Settings */}
        <div className="bg-[#F5EFE2] border-2 border-[#141418] rounded-md p-2.5 flex flex-col gap-1.5 text-left">
          <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#141418]">
            <span className="shrink-0">Musique ({Math.round(audioSettings.musicVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioSettings.musicVolume}
              onChange={(e) =>
                onChangeAudioSettings({ ...audioSettings, musicVolume: Number(e.target.value) })
              }
              className="w-28"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#141418]">
            <span className="shrink-0">Bruitages ({Math.round(audioSettings.sfxVolume * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={audioSettings.sfxVolume}
              onChange={(e) =>
                onChangeAudioSettings({ ...audioSettings, sfxVolume: Number(e.target.value) })
              }
              className="w-28"
            />
          </label>
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#141418]">
            <span>Vibration</span>
            <div className="flex gap-1">
              {([0, 1, 2] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onChangeAudioSettings({ ...audioSettings, vibrationLevel: lvl })}
                  className={`px-2 py-0.5 rounded border border-[#141418] text-[10px] font-extrabold cursor-pointer ${
                    audioSettings.vibrationLevel === lvl
                      ? 'bg-[#141418] text-[#FAF7F0]'
                      : 'bg-[#FAF7F0] text-[#141418]'
                  }`}
                >
                  {lvl === 0 ? 'Off' : lvl === 1 ? 'Doux' : 'Fort'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-base py-2.5 rounded-md cursor-pointer"
          >
            Reprendre
          </button>
          {canRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="ink-btn bg-[#FAF7F0] text-[#141418] font-bold text-sm py-2 rounded-md cursor-pointer"
            >
              Recommencer
            </button>
          )}
          <button
            type="button"
            onClick={onReturnTitle}
            className="ink-btn bg-[#EAE5DA] text-[#141418] font-bold text-sm py-2 rounded-md cursor-pointer"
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
  reward?: MatchRewardSummary | null;
  campaignResult?: { medal: CampaignMedal | null; bonusCoins: number } | null;
  tournament?: TournamentState | null;
  isOnline?: boolean;
  rematchState?: { votes: number; total: number; hasVoted: boolean } | null;
  onVoteRematch?: () => void;
  onNextTournamentRound?: () => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
}

export function ResultsModal({
  summary,
  reward = null,
  campaignResult = null,
  tournament = null,
  isOnline = false,
  rematchState = null,
  onVoteRematch,
  onNextTournamentRound,
  onPlayAgain,
  onReturnTitle,
}: ResultsModalProps) {
  const isArena = summary.matchType === 'arena';
  const isSurvival = summary.matchType === 'survival';
  const isRaid = summary.matchType === 'raid';
  const isVector = summary.matchType === 'vector';
  const campaignMission = summary.campaignMissionId
    ? getCampaignMission(summary.campaignMissionId)
    : undefined;
  const trackName =
    summary.trackId === 'custom'
      ? 'Map Personnalisée'
      : ([...TRACK_LIST, ...ARENA_LIST, ...VECTOR_LIST].find((t) => t.id === summary.trackId)?.name ??
        summary.trackId);
  const winner = summary.rankings[0];
  const playerRow = summary.rankings.find((r) => r.isHuman) ?? summary.rankings[0];
  const playerWon = playerRow && playerRow.rank === 1;
  const tournamentLeader = tournament?.entries[0] ?? null;
  const wonTournament = Boolean(tournament?.completed && tournamentLeader?.isHuman);

  const headline = wonTournament
    ? 'Champion du Tournoi !'
    : isRaid
      ? summary.raidWon
        ? 'RAID RÉUSSI !'
        : 'RAID ÉCHOUÉ'
      : isSurvival
        ? `Vague ${summary.survivalWaveReached ?? 1} Atteinte !`
        : isArena
          ? playerWon
            ? "Champion de l'Arène !"
            : 'Bagarre Terminée'
          : playerWon
            ? 'Victoire !'
            : 'Course Terminée';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="results-title"
        className="ink-card w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-lg p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#141418]/15 pb-3">
          <div>
            <h2 id="results-title" className="font-display font-extrabold text-2xl sm:text-3xl text-[#141418]">
              {headline}
            </h2>
            <p className="text-xs font-bold text-[#57534E] mt-0.5">
              {campaignMission
                ? `Campagne #${campaignMission.order} · ${campaignMission.title}`
                : tournament
                  ? `Tournoi · Manche ${tournament.currentRoundIndex + 1}/${tournament.stages.length} · ${trackName}`
                  : isRaid
                    ? `${trackName} · Raid Coop contre le Titan d’Encre`
                    : isSurvival
                      ? `${trackName} · Survie & Boss`
                      : `${trackName} · Vainqueur : ${winner?.name ?? 'Stickman'}`}
            </p>
          </div>
          {!isArena && !isSurvival && !isRaid && summary.isNewRecord && (
            <span className="font-display font-extrabold text-xs text-[#E11D48] bg-[#FFE4E6] border-2 border-[#141418] px-2.5 py-1 rounded-md shrink-0">
              Nouveau Record
            </span>
          )}
          {wonTournament && (
            <span className="inline-flex items-center gap-1 font-display font-extrabold text-xs text-[#141418] bg-[#FDE047] border-2 border-[#141418] px-2.5 py-1 rounded-md shrink-0">
              <Crown className="w-3.5 h-3.5" />
              Trophée
            </span>
          )}
          {campaignResult?.medal && (
            <span
              data-testid="campaign-medal-badge"
              className="inline-flex items-center gap-1 font-display font-extrabold text-xs text-[#141418] border-2 border-[#141418] px-2.5 py-1 rounded-md shrink-0"
              style={{
                backgroundColor:
                  campaignResult.medal === 'gold'
                    ? '#FDE047'
                    : campaignResult.medal === 'silver'
                      ? '#E2E8F0'
                      : '#FDBA74',
              }}
            >
              <Award className="w-3.5 h-3.5" />
              Médaille {campaignResult.medal === 'gold' ? 'Or' : campaignResult.medal === 'silver' ? 'Argent' : 'Bronze'}
              {campaignResult.bonusCoins > 0 ? ` (+${campaignResult.bonusCoins})` : ''}
            </span>
          )}
        </div>

        {/* Mastery Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          {isRaid ? (
            <>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Statut</div>
                <div
                  className={`font-display font-extrabold text-lg flex items-center justify-center gap-1 ${
                    summary.raidWon ? 'text-[#16A34A]' : 'text-[#E11D48]'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  {summary.raidWon ? 'Titan Vaincu' : 'Équipe K.O.'}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Temps</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {summary.duration.toFixed(1)}s
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Coups portés</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.hitsLanded ?? 0}
                </div>
              </div>
            </>
          ) : isSurvival ? (
            <>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Vague</div>
                <div className="font-mono-num font-extrabold text-xl text-[#E11D48]">
                  {summary.survivalWaveReached ?? 1}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Boss vaincus</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {summary.bossesDefeated ?? 0}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">K.O. réussis</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.kosScored ?? 0}
                </div>
              </div>
            </>
          ) : isArena ? (
            <>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">K.O. réussis</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.kosScored ?? 0}
                </div>
              </div>
              <div className="bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3 py-2 text-center">
                <div className="text-[11px] font-bold text-[#57534E]">Esquives</div>
                <div className="font-mono-num font-extrabold text-xl text-[#141418]">
                  {playerRow?.perfectDodges ?? 0}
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
                <div className="text-[11px] font-bold text-[#57534E]">
                  {isVector ? 'Score Flow' : 'Coups portés'}
                </div>
                <div className="font-mono-num font-extrabold text-xl text-[#0891B2]">
                  {isVector ? (summary.flowScore ?? 0) : (playerRow?.hitsLanded ?? 0)}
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

        {/* Tournament Cumulative Standings */}
        {tournament && tournament.entries.length > 0 && (
          <div
            data-testid="tournament-standings"
            className="bg-[#F5EFE2] border-2 border-[#141418] rounded-md p-3 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-[#141418]">
              <span>Classement Général Tournoi</span>
              <span>
                Manche {tournament.currentRoundIndex + 1}/{tournament.stages.length}
              </span>
            </div>
            {tournament.entries.map((entry, idx) => {
              const app = STICKMAN_APPEARANCES[entry.colorIndex % STICKMAN_APPEARANCES.length];
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded border-2 border-[#141418] ${
                    idx === 0 ? 'bg-[#FEF3C7]' : 'bg-[#FAF7F0]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num font-extrabold text-xs w-5 text-[#141418]">
                      #{idx + 1}
                    </span>
                    <StickmanAvatar
                      bodyColor={app.bodyColor}
                      scarfColor={app.scarfColor}
                      headStyle={app.headStyle}
                      className="w-5 h-5"
                    />
                    <span className="text-xs font-bold text-[#141418]">{entry.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono-num font-bold text-[#57534E]">
                      {entry.roundRanks.map((r) => `#${r}`).join(' · ')}
                    </span>
                    <span className="font-mono-num font-extrabold text-xs text-[#E11D48]">
                      {entry.points} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Ink Coins & Completed Challenges Reward Strip */}
        {reward && (
          <div
            data-testid="results-reward"
            className="bg-[#FEF3C7] border-2 border-[#141418] rounded-md px-3.5 py-2.5 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <InkCoinIcon className="w-5 h-5" />
                <span className="font-display font-extrabold text-sm text-[#141418]">
                  +{reward.coinsEarned + reward.challengeBonusCoins} pièces d’encre
                </span>
                {reward.xpEarned ? (
                  <span className="text-[11px] font-extrabold bg-[#DBEAFE] text-[#141418] border border-[#141418] px-1.5 py-0.5 rounded">
                    +{reward.xpEarned} XP
                  </span>
                ) : null}
              </div>
              <span className="text-xs font-mono-num font-bold text-[#57534E]">
                Solde : {reward.totalCoinsAfter}
              </span>
            </div>
            {reward.newlyCompletedChallenges.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {reward.newlyCompletedChallenges.map((ch) => (
                  <span
                    key={ch.id}
                    className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#DCFCE7] text-[#141418] border border-[#141418] px-2 py-0.5 rounded"
                  >
                    <Trophy className="w-3 h-3 text-[#16A34A]" />
                    Défi : {ch.title} (+{ch.rewardCoins})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Round Rankings Table (hidden in solo survival or when tournament summary already covers it cleanly) */}
        {!isSurvival && (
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
                    {row.maxCombo >= 2 && (
                      <span className="text-[#E11D48] font-extrabold">{row.maxCombo}x combo</span>
                    )}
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
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onReturnTitle}
            className="ink-btn bg-[#FAF7F0] text-[#141418] font-bold text-sm px-4 py-2.5 rounded-md cursor-pointer"
          >
            Menu
          </button>
          {isOnline && onVoteRematch && (
            <button
              type="button"
              data-testid="vote-rematch-btn"
              disabled={Boolean(rematchState?.hasVoted)}
              onClick={onVoteRematch}
              className="ink-btn bg-[#FDE047] hover:bg-[#FACC15] disabled:opacity-70 text-[#141418] font-display font-extrabold text-sm px-4 py-2.5 rounded-md flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {rematchState?.hasVoted
                  ? `Revanche votée (${rematchState.votes}/${rematchState.total})`
                  : `Voter Revanche${rematchState ? ` (${rematchState.votes}/${rematchState.total})` : ''}`}
              </span>
            </button>
          )}
          {tournament && !tournament.completed && onNextTournamentRound ? (
            <button
              type="button"
              data-testid="next-tournament-round-btn"
              onClick={onNextTournamentRound}
              className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-5 py-2.5 rounded-md flex items-center gap-1.5 cursor-pointer"
            >
              <span>Manche suivante</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2.5 rounded-md cursor-pointer"
            >
              {isOnline ? 'Retour Salon' : tournament?.completed ? 'Nouveau Tournoi' : 'Rejouer'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
