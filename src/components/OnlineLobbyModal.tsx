import { useEffect, useState } from 'react';
import { Check, Copy, Users, X } from 'lucide-react';
import { STICKMAN_APPEARANCES } from '../game/constants';
import { ARENA_LIST, TRACK_LIST } from '../game/tracks';
import type { MatchType, RoomStatePayload, TrackId } from '../game/types';
import { StickmanAvatar } from './StickIcons';

const ALL_STAGES = [...TRACK_LIST, ...ARENA_LIST];

interface PublicRoomItem {
  code: string;
  matchType: MatchType;
  trackId: TrackId;
  playerCount: number;
  maxPlayers: number;
}

interface OnlineLobbyModalProps {
  connected: boolean;
  clientId: string | null;
  room: RoomStatePayload | null;
  errorMessage: string | null;
  playerName: string;
  colorIndex: number;
  matchType: MatchType;
  trackId: TrackId;
  onChangeName: (name: string) => void;
  onChangeColor: (idx: number) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateConfig: (cfg: { matchType?: MatchType; trackId?: TrackId; fillWithBots?: boolean; colorIndex?: number }) => void;
  onToggleReady: (ready: boolean) => void;
  onStartOnlineRace: () => void;
  onClose: () => void;
}

export function OnlineLobbyModal({
  connected,
  clientId,
  room,
  errorMessage,
  playerName,
  colorIndex,
  onChangeName,
  onChangeColor,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateConfig,
  onToggleReady,
  onStartOnlineRace,
  onClose,
}: OnlineLobbyModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomItem[]>([]);

  useEffect(() => {
    if (room) return;
    let cancelled = false;
    const loadRooms = () => {
      fetch('/api/rooms')
        .then((r) => r.json())
        .then((data: { rooms?: PublicRoomItem[] }) => {
          if (!cancelled && Array.isArray(data.rooms)) {
            setPublicRooms(data.rooms);
          }
        })
        .catch(() => {});
    };
    loadRooms();
    const id = window.setInterval(loadRooms, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [room]);

  const isHost = Boolean(room && clientId && room.hostId === clientId);
  const me = room?.players.find((p) => p.id === clientId);

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lobby-title"
        className="ink-card w-full max-w-lg rounded-lg p-6 flex flex-col gap-5 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#141418]/15 pb-3">
          <div>
            <h2 id="lobby-title" className="font-display font-extrabold text-2xl text-[#141418]">
              Multijoueur en Ligne
            </h2>
            <p className="text-xs font-medium text-[#57534E]">
              {connected ? 'Connecté au serveur temps réel' : 'Connexion au serveur...'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Fermer le salon"
            onClick={() => {
              if (room) onLeaveRoom();
              onClose();
            }}
            className="ink-btn w-9 h-9 bg-[#FAF7F0] rounded-md flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="bg-[#FEE2E2] border-2 border-[#B91C1C] text-[#991B1B] px-3 py-2 rounded-md text-xs font-bold">
            {errorMessage}
          </div>
        )}

        {!room ? (
          <>
            {/* Player identity */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="player-pseudo" className="text-xs font-bold text-[#57534E]">
                  Ton pseudo
                </label>
                <input
                  id="player-pseudo"
                  type="text"
                  maxLength={16}
                  value={playerName}
                  onChange={(e) => onChangeName(e.target.value)}
                  placeholder="Ex: EncreNoire"
                  className="w-full px-3 py-2 text-sm font-bold bg-[#FAF7F0] border-2 border-[#141418] rounded-md focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#57534E]">Couleur du Stickman</span>
                <div className="flex items-center gap-2">
                  {STICKMAN_APPEARANCES.map((app, idx) => (
                    <button
                      key={app.id}
                      type="button"
                      aria-label={`Couleur ${app.label}`}
                      onClick={() => onChangeColor(idx)}
                      className={`w-10 h-10 rounded-md border-2 flex items-center justify-center cursor-pointer ${
                        colorIndex === idx
                          ? 'bg-[#FAF7F0] border-[#141418] shadow-[2px_2px_0_#141418]'
                          : 'bg-[#EAE5DA]/60 border-[#141418]/30'
                      }`}
                    >
                      <StickmanAvatar
                        bodyColor={app.bodyColor}
                        scarfColor={app.scarfColor}
                        headStyle={app.headStyle}
                        className="w-7 h-7"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Create or Join */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={!connected}
                onClick={onCreateRoom}
                className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-[#FAF7F0] font-display font-extrabold text-sm px-4 py-3 rounded-md cursor-pointer"
              >
                Créer un Salon
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim().length >= 3) {
                    onJoinRoom(joinCode.trim().toUpperCase());
                  }
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  aria-label="Code du salon"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  className="w-full px-3 py-2 text-sm font-mono-num font-bold uppercase bg-[#FAF7F0] border-2 border-[#141418] rounded-md"
                />
                <button
                  type="submit"
                  disabled={!connected || joinCode.trim().length < 3}
                  className="ink-btn bg-[#141418] text-[#FAF7F0] disabled:opacity-45 font-bold text-xs px-3.5 rounded-md whitespace-nowrap cursor-pointer"
                >
                  Rejoindre
                </button>
              </form>
            </div>

            {/* Open Public Rooms */}
            {publicRooms.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t-2 border-[#141418]/15">
                <span className="text-xs font-bold text-[#57534E]">Salons ouverts</span>
                <div className="flex flex-col gap-1.5">
                  {publicRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between px-3 py-2 bg-[#EAE5DA] border-2 border-[#141418] rounded-md"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span className="font-mono-num text-sm">{r.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{r.matchType === 'arena' ? 'Bagarre' : 'Course'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ALL_STAGES.find((t) => t.id === r.trackId)?.name ?? r.trackId}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{r.playerCount}/{r.maxPlayers}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoom(r.code)}
                        className="ink-btn bg-[#FAF7F0] text-[#141418] text-xs font-bold px-3 py-1 rounded cursor-pointer"
                      >
                        Entrer
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Active Room Header & Invite Code */}
            <div className="flex items-center justify-between bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-4 py-3">
              <div>
                <div className="text-[11px] font-bold text-[#57534E]">Code d&apos;invitation</div>
                <div
                  data-testid="room-code"
                  className="font-mono-num font-extrabold text-2xl tracking-widest text-[#141418]"
                >
                  {room.code}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="ink-btn bg-[#FAF7F0] text-[#141418] text-xs font-bold px-3 py-2 rounded-md flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>

            {/* Roster */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#57534E]">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Joueurs ({room.players.length}/4)
                </span>
                <span>{room.fillWithBots ? 'Places libres : Bots IA' : 'Humains uniquement'}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {room.players.map((p) => {
                  const app = STICKMAN_APPEARANCES[p.colorIndex % STICKMAN_APPEARANCES.length];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-3 py-2 bg-[#FAF7F0] border-2 border-[#141418] rounded-md"
                    >
                      <div className="flex items-center gap-2.5">
                        <StickmanAvatar
                          bodyColor={app.bodyColor}
                          scarfColor={app.scarfColor}
                          headStyle={app.headStyle}
                          className="w-7 h-7"
                        />
                        <span className="text-sm font-bold text-[#141418]">
                          {p.name}
                          {p.id === clientId ? ' (Toi)' : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-[11px] font-bold text-[#E11D48]">· Hôte</span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          p.ready ? 'text-[#059669]' : 'text-[#57534E]'
                        }`}
                      >
                        {p.ready ? 'Prêt' : 'En attente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Host Match Type, Stage & Bot Options */}
            {isHost && (
              <div className="flex flex-col gap-2.5 border-t-2 border-[#141418]/15 pt-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'race', label: 'Course Parkour', defaultTrack: 'cahier' },
                      { id: 'arena', label: 'Bagarre Arène', defaultTrack: 'arene_cahier' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          matchType: opt.id,
                          trackId: opt.defaultTrack,
                        })
                      }
                      className={`px-2 py-1.5 text-xs font-bold rounded border-2 cursor-pointer ${
                        room.matchType === opt.id
                          ? 'bg-[#E11D48] text-[#FAF7F0] border-[#141418]'
                          : 'bg-[#FAF7F0] text-[#141418] border-[#141418]/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(room.matchType === 'arena' ? ARENA_LIST : TRACK_LIST).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateConfig({ trackId: t.id })}
                      className={`px-2 py-1.5 text-xs font-bold rounded border-2 cursor-pointer truncate ${
                        room.trackId === t.id
                          ? 'bg-[#141418] text-[#FAF7F0] border-[#141418]'
                          : 'bg-[#FAF7F0] text-[#141418] border-[#141418]/40'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#141418] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={room.fillWithBots}
                    onChange={(e) => onUpdateConfig({ fillWithBots: e.target.checked })}
                    className="w-4 h-4 accent-[#E11D48]"
                  />
                  Compléter les places libres avec des Bots IA
                </label>
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="ink-btn bg-[#FAF7F0] text-[#141418] text-xs font-bold px-4 py-2.5 rounded-md cursor-pointer"
              >
                Quitter le salon
              </button>

              {isHost ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartOnlineRace}
                  className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2.5 rounded-md cursor-pointer"
                >
                  {room.matchType === 'arena' ? 'Démarrer la Bagarre' : 'Démarrer la Course'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!me?.ready)}
                  className="ink-btn bg-[#141418] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2.5 rounded-md cursor-pointer"
                >
                  {me?.ready ? 'Pas prêt' : 'Je suis prêt'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
