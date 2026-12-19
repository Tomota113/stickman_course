import { useEffect, useState } from 'react';
import { Check, Copy, MessageSquare, Send, Users, X } from 'lucide-react';
import {
  QUICK_CHAT_PRESETS,
  STICKMAN_APPEARANCES,
  WEATHER_OPTIONS,
  WORLD_THEMES,
} from '../game/constants';
import { ARENA_LIST, TRACK_LIST, VECTOR_LIST } from '../game/tracks';
import type {
  MatchModifiers,
  MatchType,
  RoomChatMessage,
  RoomStatePayload,
  TrackId,
  WeatherKind,
  WorldTheme,
} from '../game/types';
import { StickmanAvatar } from './StickIcons';

const ALL_STAGES = [...TRACK_LIST, ...ARENA_LIST, ...VECTOR_LIST];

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
  chatMessages: RoomChatMessage[];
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
  onUpdateConfig: (cfg: {
    matchType?: MatchType;
    trackId?: TrackId;
    worldTheme?: WorldTheme;
    weather?: WeatherKind;
    modifiers?: MatchModifiers;
    fillWithBots?: boolean;
    colorIndex?: number;
  }) => void;
  onSendChat: (text: string) => void;
  onToggleReady: (ready: boolean) => void;
  onStartOnlineRace: () => void;
  onClose: () => void;
}

const MATCH_TYPE_LABELS: Record<MatchType, string> = {
  race: 'Course',
  arena: 'Arène',
  vector: 'Vector',
  survival: 'Survie',
  raid: 'Raid Boss',
  training: 'Dojo',
};

export function OnlineLobbyModal({
  connected,
  clientId,
  room,
  chatMessages,
  errorMessage,
  playerName,
  colorIndex,
  onChangeName,
  onChangeColor,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateConfig,
  onSendChat,
  onToggleReady,
  onStartOnlineRace,
  onClose,
}: OnlineLobbyModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [chatText, setChatText] = useState('');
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

  const stageOptions =
    room?.matchType === 'vector'
      ? VECTOR_LIST
      : room?.matchType === 'arena' || room?.matchType === 'survival' || room?.matchType === 'raid'
        ? ARENA_LIST
        : TRACK_LIST;

  const activeModifiers: MatchModifiers = room?.modifiers ?? {
    lowGravity: false,
    infiniteWeapons: false,
    oneHitKO: false,
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#141418]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lobby-title"
        className="ink-card w-full max-w-xl rounded-lg p-4 sm:p-5 flex flex-col gap-3.5 max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#141418]/15 pb-2.5">
          <div>
            <h2 id="lobby-title" className="font-display font-extrabold text-xl sm:text-2xl text-[#141418]">
              Multijoueur en Ligne
            </h2>
            <p className="text-xs font-medium text-[#57534E]">
              {connected ? 'Connecté au serveur temps réel · Tous modes + Coop Raid' : 'Connexion au serveur...'}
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
                        <span>{MATCH_TYPE_LABELS[r.matchType] ?? r.matchType}</span>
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
            <div className="flex items-center justify-between bg-[#EAE5DA] border-2 border-[#141418] rounded-md px-3.5 py-2.5">
              <div>
                <div className="text-[10px] font-bold text-[#57534E]">Code d&apos;invitation</div>
                <div
                  data-testid="room-code"
                  className="font-mono-num font-extrabold text-2xl tracking-widest text-[#141418]"
                >
                  {room.code}
                </div>
              </div>
              <div className="text-right text-[11px] font-bold text-[#57534E]">
                <div className="text-[#141418] font-extrabold">
                  {MATCH_TYPE_LABELS[room.matchType]} ·{' '}
                  {ALL_STAGES.find((s) => s.id === room.trackId)?.name ?? room.trackId}
                </div>
                <div>
                  Météo : {WEATHER_OPTIONS.find((w) => w.id === (room.weather ?? 'clear'))?.label ?? 'Clair'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="ink-btn bg-[#FAF7F0] text-[#141418] text-xs font-bold px-2.5 py-1.5 rounded-md flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#059669]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>

            {/* Roster */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#57534E]">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Joueurs ({room.players.length}/4)
                </span>
                <span>{room.fillWithBots ? 'Places libres : Bots IA' : 'Humains uniquement'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {room.players.map((p) => {
                  const app = STICKMAN_APPEARANCES[p.colorIndex % STICKMAN_APPEARANCES.length];
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#FAF7F0] border-2 border-[#141418] rounded-md"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StickmanAvatar
                          bodyColor={app.bodyColor}
                          scarfColor={app.scarfColor}
                          headStyle={app.headStyle}
                          className="w-6 h-6 shrink-0"
                        />
                        <span className="text-xs font-bold text-[#141418] truncate">
                          {p.name}
                          {p.id === clientId ? ' (Toi)' : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-[10px] font-bold text-[#E11D48] shrink-0">Hôte</span>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-bold shrink-0 ${
                          p.ready ? 'text-[#059669]' : 'text-[#57534E]'
                        }`}
                      >
                        {p.ready ? 'Prêt' : 'Attente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Host Configuration: All 5 Online Modes + Stage + Theme + Weather + Modifiers */}
            {isHost && (
              <div className="flex flex-col gap-2 border-t-2 border-[#141418]/15 pt-2.5">
                <div className="grid grid-cols-5 gap-1">
                  {(
                    [
                      { id: 'race', label: 'Course', defaultTrack: 'cahier' },
                      { id: 'arena', label: 'Arène', defaultTrack: 'arene_cahier' },
                      { id: 'vector', label: 'Vector', defaultTrack: 'vector_rooftops' },
                      { id: 'survival', label: 'Survie', defaultTrack: 'arene_cahier' },
                      { id: 'raid', label: 'Raid Boss', defaultTrack: 'arene_cahier' },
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
                      className={`px-1.5 py-1.5 text-[11px] font-bold rounded border-2 cursor-pointer truncate ${
                        room.matchType === opt.id
                          ? 'bg-[#E11D48] text-[#FAF7F0] border-[#141418]'
                          : 'bg-[#FAF7F0] text-[#141418] border-[#141418]/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {stageOptions.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdateConfig({ trackId: t.id })}
                      className={`px-2 py-1 text-[11px] font-bold rounded border-2 cursor-pointer truncate ${
                        room.trackId === t.id
                          ? 'bg-[#141418] text-[#FAF7F0] border-[#141418]'
                          : 'bg-[#FAF7F0] text-[#141418] border-[#141418]/40'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#EAE5DA] border border-[#141418] rounded">
                    {WORLD_THEMES.map((wt) => (
                      <button
                        key={wt.id}
                        type="button"
                        onClick={() => onUpdateConfig({ worldTheme: wt.id })}
                        className={`py-1 text-[9px] font-bold rounded truncate cursor-pointer ${
                          (room.worldTheme ?? 'classic') === wt.id
                            ? 'bg-[#141418] text-[#FAF7F0]'
                            : 'text-[#141418]'
                        }`}
                      >
                        {wt.label.slice(0, 5)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#EAE5DA] border border-[#141418] rounded">
                    {WEATHER_OPTIONS.map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onUpdateConfig({ weather: w.id })}
                        className={`py-1 text-[9px] font-bold rounded truncate cursor-pointer ${
                          (room.weather ?? 'clear') === w.id
                            ? 'bg-[#2563EB] text-[#FAF7F0]'
                            : 'text-[#141418]'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { key: 'lowGravity', label: 'Gravité -' },
                        { key: 'infiniteWeapons', label: 'Armes ∞' },
                        { key: 'oneHitKO', label: '1 Coup K.O.' },
                      ] as const
                    ).map((mod) => (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({
                            modifiers: { ...activeModifiers, [mod.key]: !activeModifiers[mod.key] },
                          })
                        }
                        className={`px-1.5 py-0.5 text-[10px] font-extrabold rounded border border-[#141418] cursor-pointer ${
                          activeModifiers[mod.key]
                            ? 'bg-[#E11D48] text-[#FAF7F0]'
                            : 'bg-[#FAF7F0] text-[#141418]'
                        }`}
                      >
                        {mod.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#141418] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={room.fillWithBots}
                      onChange={(e) => onUpdateConfig({ fillWithBots: e.target.checked })}
                      className="w-3.5 h-3.5 accent-[#E11D48]"
                    />
                    Compléter avec Bots IA
                  </label>
                </div>
              </div>
            )}

            {/* Quick Chat Box */}
            <div className="border-t-2 border-[#141418]/15 pt-2 flex flex-col gap-1.5" data-testid="lobby-chat">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-[#57534E] flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat Rapide
                </span>
                <div className="flex flex-wrap gap-1">
                  {QUICK_CHAT_PRESETS.slice(0, 4).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSendChat(preset)}
                      className="px-1.5 py-0.5 text-[10px] font-bold bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#141418] rounded cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-20 overflow-y-auto bg-[#FAF7F0] border-2 border-[#141418] rounded p-1.5 flex flex-col gap-1">
                {chatMessages.length === 0 ? (
                  <span className="text-[11px] text-[#78716C] italic">
                    Dis bonjour ou choisis un message rapide !
                  </span>
                ) : (
                  chatMessages.map((msg) => (
                    <div key={msg.id} className="text-[11px] leading-tight">
                      <span className="font-extrabold text-[#E11D48]">{msg.senderName} : </span>
                      <span className="font-medium text-[#141418]">{msg.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = chatText.trim();
                  if (!clean) return;
                  onSendChat(clean);
                  setChatText('');
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  maxLength={90}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Écrire un message..."
                  aria-label="Message de chat du salon"
                  className="flex-1 px-2.5 py-1 text-xs font-medium bg-[#FAF7F0] border-2 border-[#141418] rounded"
                />
                <button
                  type="submit"
                  className="ink-btn bg-[#141418] text-[#FAF7F0] px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="ink-btn bg-[#FAF7F0] text-[#141418] text-xs font-bold px-4 py-2 rounded-md cursor-pointer"
              >
                Quitter le salon
              </button>

              {isHost ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartOnlineRace}
                  className="ink-btn bg-[#E11D48] hover:bg-[#BE123C] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2 rounded-md cursor-pointer"
                >
                  Démarrer · {MATCH_TYPE_LABELS[room.matchType]}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!me?.ready)}
                  className="ink-btn bg-[#141418] text-[#FAF7F0] font-display font-extrabold text-sm px-6 py-2 rounded-md cursor-pointer"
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

