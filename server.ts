import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { DEFAULT_MATCH_MODIFIERS } from './src/game/constants.ts';
import type {
  ClientWSMessage,
  LobbyPlayer,
  MatchModifiers,
  MatchType,
  RoomStatePayload,
  ServerWSMessage,
  TrackId,
  WeatherKind,
  WorldTheme,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientConnection {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
}

interface GameRoom {
  code: string;
  matchType: MatchType;
  trackId: TrackId;
  worldTheme: WorldTheme;
  weather: WeatherKind;
  modifiers: MatchModifiers;
  fillWithBots: boolean;
  status: 'waiting' | 'racing' | 'finished';
  hostId: string;
  players: Map<string, LobbyPlayer>;
  rematchVotes: Set<string>;
  createdAt: number;
}

const rooms = new Map<string, GameRoom>();
const clients = new Map<string, ClientConnection>();

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `S${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function generateClientId(): string {
  return `p_${Math.random().toString(36).slice(2, 9)}`;
}

function serializeRoom(room: GameRoom): RoomStatePayload {
  return {
    code: room.code,
    matchType: room.matchType,
    trackId: room.trackId,
    worldTheme: room.worldTheme,
    weather: room.weather,
    modifiers: room.modifiers,
    fillWithBots: room.fillWithBots,
    status: room.status,
    hostId: room.hostId,
    players: Array.from(room.players.values()),
    rematchVotes: Array.from(room.rematchVotes),
  };
}

function sendMsg(ws: WebSocket, msg: ServerWSMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: GameRoom, msg: ServerWSMessage, excludeId?: string): void {
  const payload = JSON.stringify(msg);
  for (const playerId of room.players.keys()) {
    if (excludeId && playerId === excludeId) continue;
    const client = clients.get(playerId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function removeClientFromRoom(client: ClientConnection): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.players.delete(client.id);
  room.rematchVotes.delete(client.id);
  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
      nextHost.isHost = true;
    }
  }

  broadcastRoom(room, { type: 'room:updated', room: serializeRoom(room) });
}

function pickFreeColor(room: GameRoom, preferred: number): number {
  const used = new Set(Array.from(room.players.values()).map((p) => p.colorIndex));
  if (!used.has(preferred)) return preferred;
  for (let i = 0; i < 5; i++) {
    if (!used.has(i)) return i;
  }
  return preferred % 5;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, players: clients.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => r.status === 'waiting' && r.players.size < 4)
      .map((r) => ({
        code: r.code,
        matchType: r.matchType,
        trackId: r.trackId,
        playerCount: r.players.size,
        maxPlayers: 4,
      }));
    res.json({ rooms: publicRooms });
  });

  const server = http.createServer(app);

  // Attach WebSocket server in noServer mode so non-/ws upgrades (e.g. Vite HMR) are never aborted
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const clientId = generateClientId();
    const client: ClientConnection = { id: clientId, ws, roomCode: null };
    clients.set(clientId, client);

    sendMsg(ws, { type: 'connected', clientId });

    ws.on('message', (raw) => {
      let msg: ClientWSMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientWSMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:create') {
        removeClientFromRoom(client);
        const code = generateRoomCode();
        const cleanName = (msg.name || 'Stickman').trim().slice(0, 16) || 'Stickman';
        const allowedTypes: MatchType[] = ['race', 'arena', 'vector', 'survival', 'raid'];
        const matchType: MatchType = allowedTypes.includes(msg.matchType) ? msg.matchType : 'race';
        const defaultTrack: TrackId =
          matchType === 'arena' || matchType === 'survival' || matchType === 'raid'
            ? 'arene_cahier'
            : matchType === 'vector'
              ? 'vector_rooftops'
              : 'cahier';
        const room: GameRoom = {
          code,
          matchType,
          trackId: msg.trackId ?? defaultTrack,
          worldTheme: msg.worldTheme ?? 'classic',
          weather: msg.weather ?? 'clear',
          modifiers: { ...DEFAULT_MATCH_MODIFIERS, ...(msg.modifiers ?? {}) },
          fillWithBots: true,
          status: 'waiting',
          hostId: clientId,
          players: new Map(),
          rematchVotes: new Set(),
          createdAt: Date.now(),
        };
        room.players.set(clientId, {
          id: clientId,
          name: cleanName,
          colorIndex: Math.max(0, Math.min(4, msg.colorIndex || 0)),
          ready: true,
          isHost: true,
        });
        rooms.set(code, room);
        client.roomCode = code;
        sendMsg(ws, { type: 'room:updated', room: serializeRoom(room) });
        return;
      }

      if (msg.type === 'room:join') {
        const code = (msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, { type: 'room:error', message: `Salon "${code}" introuvable.` });
          return;
        }
        if (room.players.size >= 4) {
          sendMsg(ws, { type: 'room:error', message: 'Ce salon est complet (4/4).' });
          return;
        }
        if (room.status === 'racing') {
          sendMsg(ws, { type: 'room:error', message: 'Une partie est déjà en cours dans ce salon.' });
          return;
        }

        removeClientFromRoom(client);
        const cleanName = (msg.name || 'Combattant').trim().slice(0, 16) || 'Combattant';
        room.players.set(clientId, {
          id: clientId,
          name: cleanName,
          colorIndex: pickFreeColor(room, Math.max(0, Math.min(4, msg.colorIndex || 1))),
          ready: false,
          isHost: false,
        });
        client.roomCode = code;
        broadcastRoom(room, { type: 'room:updated', room: serializeRoom(room) });
        return;
      }

      if (msg.type === 'room:leave') {
        removeClientFromRoom(client);
        sendMsg(ws, { type: 'room:left' });
        return;
      }

      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room) return;

      if (msg.type === 'room:config') {
        if (room.hostId === clientId) {
          const allowedTypes: MatchType[] = ['race', 'arena', 'vector', 'survival', 'raid'];
          if (msg.matchType && allowedTypes.includes(msg.matchType)) {
            room.matchType = msg.matchType;
          }
          if (msg.trackId) room.trackId = msg.trackId;
          if (msg.worldTheme) room.worldTheme = msg.worldTheme;
          if (msg.weather) room.weather = msg.weather;
          if (msg.modifiers) {
            room.modifiers = { ...room.modifiers, ...msg.modifiers };
          }
          if (typeof msg.fillWithBots === 'boolean') room.fillWithBots = msg.fillWithBots;
        }
        if (typeof msg.colorIndex === 'number') {
          const me = room.players.get(clientId);
          if (me) me.colorIndex = Math.max(0, Math.min(4, msg.colorIndex));
        }
        broadcastRoom(room, { type: 'room:updated', room: serializeRoom(room) });
        return;
      }

      if (msg.type === 'room:chat') {
        const sender = room.players.get(clientId);
        const cleanText = String(msg.text || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
        if (sender && cleanText) {
          broadcastRoom(room, {
            type: 'room:chat',
            message: {
              id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderId: clientId,
              senderName: sender.name,
              text: cleanText,
              timestamp: Date.now(),
            },
          });
        }
        return;
      }

      if (msg.type === 'room:ready') {
        const me = room.players.get(clientId);
        if (me) {
          me.ready = Boolean(msg.ready);
          broadcastRoom(room, { type: 'room:updated', room: serializeRoom(room) });
        }
        return;
      }

      if (msg.type === 'room:start') {
        if (room.hostId !== clientId) return;
        room.status = 'racing';
        room.rematchVotes.clear();
        broadcastRoom(room, {
          type: 'race:started',
          room: serializeRoom(room),
          startTimestamp: Date.now() + 200,
        });
        return;
      }

      if (msg.type === 'race:state') {
        broadcastRoom(room, { type: 'race:remote_state', fromId: clientId, state: msg.state }, clientId);
        return;
      }

      if (msg.type === 'race:hit') {
        broadcastRoom(
          room,
          {
            type: 'race:hit',
            targetId: msg.targetId,
            attackerId: msg.attackerId,
            vx: msg.vx,
            vy: msg.vy,
            stun: msg.stun,
            damage: msg.damage,
            heavy: msg.heavy,
            callout: msg.callout,
          },
          clientId,
        );
        return;
      }

      if (msg.type === 'race:trap_spawn') {
        broadcastRoom(room, { type: 'race:trap_spawn', trap: msg.trap }, clientId);
        return;
      }

      if (msg.type === 'race:trap_trigger') {
        broadcastRoom(
          room,
          { type: 'race:trap_trigger', trapId: msg.trapId, victimId: msg.victimId },
          clientId,
        );
        return;
      }

      if (msg.type === 'race:emote') {
        broadcastRoom(room, { type: 'race:emote', fromId: clientId, emoteId: msg.emoteId });
        return;
      }

      if (msg.type === 'race:rematch_vote') {
        room.rematchVotes.add(clientId);
        const votes = Array.from(room.rematchVotes);
        broadcastRoom(room, { type: 'race:rematch_updated', votes, totalPlayers: room.players.size });
        if (votes.length >= room.players.size && room.players.size > 0) {
          room.rematchVotes.clear();
          room.status = 'racing';
          broadcastRoom(room, {
            type: 'race:started',
            room: serializeRoom(room),
            startTimestamp: Date.now() + 250,
          });
        }
        return;
      }

      if (msg.type === 'race:finish') {
        room.status = 'waiting';
        broadcastRoom(room, {
          type: 'race:player_finished',
          playerId: clientId,
          finishTime: msg.finishTime,
        });
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Stick Rush server running on http://localhost:${PORT}`);
  });
}

startServer();
