import type {
  ActiveTrap,
  ClientWSMessage,
  EmoteId,
  MatchModifiers,
  MatchType,
  NetworkRacerSync,
  RoomChatMessage,
  RoomStatePayload,
  ServerWSMessage,
  TrackId,
  WeatherKind,
  WorldTheme,
} from './types';

export interface MultiplayerHandlers {
  onConnected?: (clientId: string) => void;
  onDisconnected?: () => void;
  onRoomUpdated?: (room: RoomStatePayload) => void;
  onRoomLeft?: () => void;
  onRoomError?: (message: string) => void;
  onRoomChat?: (message: RoomChatMessage) => void;
  onRaceStarted?: (room: RoomStatePayload, startTimestamp: number) => void;
  onRemoteState?: (fromId: string, state: NetworkRacerSync) => void;
  onHit?: (payload: {
    targetId: string;
    attackerId: string;
    vx: number;
    vy: number;
    stun: number;
    damage: number;
    heavy: boolean;
    callout: string;
  }) => void;
  onTrapSpawn?: (trap: ActiveTrap) => void;
  onTrapTrigger?: (trapId: string, victimId: string) => void;
  onPlayerFinished?: (playerId: string, finishTime: number) => void;
  onRemoteEmote?: (playerId: string, emoteId: EmoteId) => void;
  onRematchUpdated?: (votes: string[]) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerHandlers = {};
  private reconnectTimer: number | null = null;
  private shouldReconnect = false;
  public clientId: string | null = null;

  public setHandlers(handlers: MultiplayerHandlers): void {
    this.handlers = handlers;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onmessage = (event) => {
        let msg: ServerWSMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerWSMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'connected':
            this.clientId = msg.clientId;
            this.handlers.onConnected?.(msg.clientId);
            break;
          case 'room:updated':
            this.handlers.onRoomUpdated?.(msg.room);
            break;
          case 'room:left':
            this.handlers.onRoomLeft?.();
            break;
          case 'room:error':
            this.handlers.onRoomError?.(msg.message);
            break;
          case 'room:chat':
            this.handlers.onRoomChat?.(msg.message);
            break;
          case 'race:started':
            this.handlers.onRaceStarted?.(msg.room, msg.startTimestamp);
            break;
          case 'race:remote_state':
            this.handlers.onRemoteState?.(msg.fromId, msg.state);
            break;
          case 'race:hit':
            this.handlers.onHit?.(msg);
            break;
          case 'race:trap_spawn':
            this.handlers.onTrapSpawn?.(msg.trap);
            break;
          case 'race:trap_trigger':
            this.handlers.onTrapTrigger?.(msg.trapId, msg.victimId);
            break;
          case 'race:player_finished':
            this.handlers.onPlayerFinished?.(msg.playerId, msg.finishTime);
            break;
          case 'race:emote':
            this.handlers.onRemoteEmote?.(msg.fromId, msg.emoteId);
            break;
          case 'race:rematch_updated':
            this.handlers.onRematchUpdated?.(msg.votes);
            break;
        }
      };

      socket.onclose = () => {
        this.ws = null;
        this.handlers.onDisconnected?.();
        if (this.shouldReconnect) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 1800);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    } catch {
      // Ignore connection setup error; reconnect timer will retry if needed
    }
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private send(msg: ClientWSMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(
    name: string,
    colorIndex: number,
    matchType: MatchType,
    trackId: TrackId,
    opts?: { worldTheme?: WorldTheme; weather?: WeatherKind; modifiers?: MatchModifiers },
  ): void {
    this.send({
      type: 'room:create',
      name,
      colorIndex,
      matchType,
      trackId,
      worldTheme: opts?.worldTheme,
      weather: opts?.weather,
      modifiers: opts?.modifiers,
    });
  }

  public joinRoom(code: string, name: string, colorIndex: number): void {
    this.send({ type: 'room:join', code, name, colorIndex });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public updateConfig(cfg: {
    matchType?: MatchType;
    trackId?: TrackId;
    worldTheme?: WorldTheme;
    weather?: WeatherKind;
    modifiers?: MatchModifiers;
    fillWithBots?: boolean;
    colorIndex?: number;
  }): void {
    this.send({ type: 'room:config', ...cfg });
  }

  public sendChat(text: string): void {
    this.send({ type: 'room:chat', text });
  }

  public sendEmote(emoteId: EmoteId): void {
    this.send({ type: 'race:emote', emoteId });
  }

  public sendRematchVote(): void {
    this.send({ type: 'race:rematch_vote' });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public startRace(): void {
    this.send({ type: 'room:start' });
  }

  public sendState(state: NetworkRacerSync): void {
    this.send({ type: 'race:state', state });
  }

  public sendHit(payload: {
    targetId: string;
    attackerId: string;
    vx: number;
    vy: number;
    stun: number;
    damage: number;
    heavy: boolean;
    callout: string;
  }): void {
    this.send({ type: 'race:hit', ...payload });
  }

  public sendTrapSpawn(trap: ActiveTrap): void {
    this.send({ type: 'race:trap_spawn', trap });
  }

  public sendTrapTrigger(trapId: string, victimId: string): void {
    this.send({ type: 'race:trap_trigger', trapId, victimId });
  }

  public sendFinish(finishTime: number): void {
    this.send({ type: 'race:finish', finishTime });
  }
}
