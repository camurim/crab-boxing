import type { NemesisIntroReaction } from './nemesis';
import type { GameState, PostFightState } from './physics';
import type { BracketMatch, CampaignSummary, TournamentParticipant } from './tournament';

export type LanRole = 'host' | 'client';

export interface ServerInfo {
  ip: string;
  port: number;
  url: string;
  wsUrl: string;
}

export type NetMessage =
  | { type: 'room_created'; hostUrl: string }
  | { type: 'peer_joined' }
  | { type: 'peer_left' }
  | { type: 'error'; message: string }
  | {
      type: 'select_sync';
      p1Index: number;
      p2Index: number;
      p1Ready: boolean;
      p2Ready: boolean;
    }
  | {
      type: 'match_start';
      p1Index: number;
      p2Index: number;
      p1IntroReaction?: NemesisIntroReaction | null;
      p2IntroReaction?: NemesisIntroReaction | null;
    }
  | { type: 'state_sync'; state: GameState }
  | { type: 'post_fight_sync'; postFight: PostFightState }
  | { type: 'back_to_select' }
  | { type: 'client_select_action'; action: 'prev' | 'next' | 'toggle_ready' }
  | {
      type: 'client_input';
      moveX: number;
      moveY: number;
      punchPressed: boolean;
      specialPressed: boolean;
    };

export async function fetchServerInfo(): Promise<ServerInfo | null> {
  try {
    const res = await fetch('./api/info', { cache: 'no-store' });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    if (
      data &&
      typeof data === 'object' &&
      typeof (data as ServerInfo).url === 'string' &&
      typeof (data as ServerInfo).ip === 'string'
    ) {
      return data as ServerInfo;
    }
  } catch {
    // Sem backend Go ativo (ex.: arquivo estático puro)
  }
  return null;
}

export function buildWsUrl(role: LanRole, customAddress?: string): string {
  const trimmed = customAddress?.trim();
  if (trimmed) {
    let normalized = trimmed;
    if (normalized.startsWith('http://')) {
      normalized = `ws://${normalized.slice('http://'.length)}`;
    } else if (normalized.startsWith('https://')) {
      normalized = `wss://${normalized.slice('https://'.length)}`;
    } else if (!normalized.startsWith('ws://') && !normalized.startsWith('wss://')) {
      normalized = `ws://${normalized}`;
    }
    normalized = normalized.replace(/\/+$/, '');
    if (!normalized.endsWith('/ws')) {
      normalized = `${normalized}/ws`;
    }
    return `${normalized}?role=${role}`;
  }

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?role=${role}`;
}

export interface LanSessionHandlers {
  onMessage: (msg: NetMessage) => void;
  onClose: (reason: string) => void;
}

export class LanSession {
  private ws: WebSocket | null = null;
  public role: LanRole | null = null;

  public connect(
    role: LanRole,
    handlers: LanSessionHandlers,
    customAddress?: string
  ): void {
    this.disconnect();
    this.role = role;

    const url = buildWsUrl(role, customAddress);
    const socket = new WebSocket(url);
    this.ws = socket;

    let notifiedClose = false;
    const finish = (reason: string): void => {
      if (notifiedClose) return;
      notifiedClose = true;
      if (this.ws === socket) {
        this.ws = null;
        this.role = null;
      }
      handlers.onClose(reason);
    };

    socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as NetMessage;
        handlers.onMessage(msg);
      } catch {
        // Ignora pacotes inválidos
      }
    };

    socket.onerror = () => {
      finish('Não foi possível conectar ao servidor LAN.');
    };

    socket.onclose = () => {
      finish('Conexão LAN encerrada.');
    };
  }

  public send(msg: NetMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public disconnect(): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      this.role = null;
      old.onclose = null;
      old.onerror = null;
      old.onmessage = null;
      if (old.readyState === WebSocket.OPEN || old.readyState === WebSocket.CONNECTING) {
        old.close();
      }
    }
  }
}

export type TournamentNetMessage =
  | { type: 'tournament_created'; hostUrl: string }
  | { type: 'tournament_welcome'; peerId: string; hostUrl: string }
  | { type: 'tournament_peer_joined'; peerId: string }
  | { type: 'tournament_peer_left'; peerId: string }
  | { type: 'tournament_closed' }
  | { type: 'tournament_error'; message: string }
  | {
      type: 'tournament_sync';
      targetPeerId?: string;
      targetCount: number;
      phase: 'setup' | 'bracket' | 'champion';
      participants: TournamentParticipant[];
      rounds: BracketMatch[][];
      currentMatchId: string | null;
      lastFinishedMatchId: string | null;
      champion: TournamentParticipant | null;
      runnerUp: TournamentParticipant | null;
      championStats: CampaignSummary;
    }
  | {
      type: 'tournament_vs';
      matchId: string;
      matchNumber: number;
    }
  | {
      type: 'tournament_match_start';
      matchId: string;
      p1PeerId: string | null;
      p2PeerId: string | null;
      p1IntroReaction?: NemesisIntroReaction | null;
      p2IntroReaction?: NemesisIntroReaction | null;
    }
  | {
      type: 'tournament_match_state';
      state: GameState;
    }
  | {
      type: 'tournament_post_fight';
      postFight: PostFightState;
    }
  | {
      type: 'tournament_player_input';
      peerId?: string;
      moveX: number;
      moveY: number;
      punchPressed: boolean;
      specialPressed: boolean;
    }
  | {
      type: 'tournament_claim_slot';
      peerId?: string;
      slotIndex: number;
      name: string;
      fighterId: string;
      fighterIndex: number;
      ready: boolean;
    }
  | {
      type: 'tournament_release_slot';
      peerId?: string;
      slotIndex: number;
    };

export function buildTournamentWsUrl(role: LanRole, customAddress?: string): string {
  const trimmed = customAddress?.trim();
  if (trimmed) {
    let normalized = trimmed;
    if (normalized.startsWith('http://')) {
      normalized = `ws://${normalized.slice('http://'.length)}`;
    } else if (normalized.startsWith('https://')) {
      normalized = `wss://${normalized.slice('https://'.length)}`;
    } else if (!normalized.startsWith('ws://') && !normalized.startsWith('wss://')) {
      normalized = `ws://${normalized}`;
    }
    normalized = normalized.replace(/\/+$/, '');
    if (!normalized.endsWith('/ws/tournament')) {
      normalized = `${normalized}/ws/tournament`;
    }
    return `${normalized}?role=${role}`;
  }

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/tournament?role=${role}`;
}

export interface TournamentLanHandlers {
  onMessage: (msg: TournamentNetMessage) => void;
  onClose: (reason: string) => void;
}

export class TournamentLanSession {
  private ws: WebSocket | null = null;
  public role: LanRole | null = null;

  public connect(
    role: LanRole,
    handlers: TournamentLanHandlers,
    customAddress?: string
  ): void {
    this.disconnect();
    this.role = role;

    const url = buildTournamentWsUrl(role, customAddress);
    const socket = new WebSocket(url);
    this.ws = socket;

    let notifiedClose = false;
    const finish = (reason: string): void => {
      if (notifiedClose) return;
      notifiedClose = true;
      if (this.ws === socket) {
        this.ws = null;
        this.role = null;
      }
      handlers.onClose(reason);
    };

    socket.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') return;
      try {
        const msg = JSON.parse(event.data) as TournamentNetMessage;
        handlers.onMessage(msg);
      } catch {
        // Ignora pacotes inválidos
      }
    };

    socket.onerror = () => {
      finish('Não foi possível conectar ao campeonato LAN.');
    };

    socket.onclose = () => {
      finish('Conexão com o campeonato LAN encerrada.');
    };
  }

  public send(msg: TournamentNetMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public disconnect(): void {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      this.role = null;
      old.onclose = null;
      old.onerror = null;
      old.onmessage = null;
      if (old.readyState === WebSocket.OPEN || old.readyState === WebSocket.CONNECTING) {
        old.close();
      }
    }
  }
}
