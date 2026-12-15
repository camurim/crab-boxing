import type { FighterProfile } from './physics';

export type TournamentMode = 'local' | 'lan_host' | 'lan_client';
export type ParticipantKind = 'human' | 'cpu' | 'lan';

export interface TournamentParticipant {
  id: string;
  slotIndex: number;
  name: string;
  kind: ParticipantKind;
  fighterId: string;
  fighterIndex: number;
  peerId?: string;
  ready: boolean;
}

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  roundLabel: string;
  playerA: TournamentParticipant | null;
  playerB: TournamentParticipant | null;
  isBye: boolean;
  winner: TournamentParticipant | null;
  scoreA: number;
  scoreB: number;
  endedByKo: boolean;
  status: 'pending' | 'ready' | 'playing' | 'finished';
  nextMatchId: string | null;
  nextSlot: 'A' | 'B' | null;
}

export interface CampaignSummary {
  wins: number;
  kos: number;
}

export interface TournamentState {
  mode: TournamentMode;
  phase: 'setup' | 'bracket' | 'champion';
  targetCount: number; // 4..8
  participants: TournamentParticipant[];
  selectedSlot: number;
  editingName: boolean;
  rounds: BracketMatch[][];
  currentMatchId: string | null;
  lastFinishedMatchId: string | null;
  matchCounter: number;
  champion: TournamentParticipant | null;
  runnerUp: TournamentParticipant | null;
  championStats: CampaignSummary;
  podiumSelectedButton: number; // 0: Ver Chaves, 1: Novo Campeonato (Mesmos), 2: Menu
  hostUrl: string;
  myPeerId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  animTime: number;
}

export const MIN_TOURNAMENT_PLAYERS = 4;
export const MAX_TOURNAMENT_PLAYERS = 8;

const DEFAULT_NAMES = [
  'Jogador 1',
  'Jogador 2',
  'Jogador 3',
  'Jogador 4',
  'Jogador 5',
  'Jogador 6',
  'Jogador 7',
  'Jogador 8',
];

const ALT_GLOVE_COLORS = ['#06d6a0', '#a855f7', '#f97316', '#ec4899'];

export function createParticipantSlot(
  slotIndex: number,
  roster: readonly FighterProfile[],
  mode: TournamentMode
): TournamentParticipant {
  const fighterIndex = slotIndex % Math.max(1, roster.length);
  const fighter = roster[fighterIndex];
  const isDefaultCpu = mode === 'local' && slotIndex >= 2;
  const isOpenLan = mode === 'lan_host' && slotIndex >= 1;

  return {
    id: `slot-${slotIndex + 1}`,
    slotIndex,
    name: isDefaultCpu
      ? `CPU ${slotIndex + 1}`
      : isOpenLan
        ? `Vaga LAN ${slotIndex + 1}`
        : DEFAULT_NAMES[slotIndex] || `Jogador ${slotIndex + 1}`,
    kind: isDefaultCpu ? 'cpu' : isOpenLan ? 'lan' : 'human',
    fighterId: fighter ? fighter.id : 'bigode',
    fighterIndex,
    ready: slotIndex === 0 || isDefaultCpu,
  };
}

export function createTournamentState(
  mode: TournamentMode,
  roster: readonly FighterProfile[],
  hostUrl: string,
  targetCount = 4
): TournamentState {
  const clamped = Math.max(MIN_TOURNAMENT_PLAYERS, Math.min(MAX_TOURNAMENT_PLAYERS, targetCount));
  const participants: TournamentParticipant[] = [];
  for (let i = 0; i < clamped; i++) {
    participants.push(createParticipantSlot(i, roster, mode));
  }

  return {
    mode,
    phase: 'setup',
    targetCount: clamped,
    participants,
    selectedSlot: 0,
    editingName: false,
    rounds: [],
    currentMatchId: null,
    lastFinishedMatchId: null,
    matchCounter: 0,
    champion: null,
    runnerUp: null,
    championStats: { wins: 0, kos: 0 },
    podiumSelectedButton: 1,
    hostUrl,
    myPeerId: null,
    statusMessage: null,
    errorMessage: null,
    animTime: 0,
  };
}

export function resizeTournamentSlots(
  state: TournamentState,
  newCount: number,
  roster: readonly FighterProfile[]
): void {
  const clamped = Math.max(MIN_TOURNAMENT_PLAYERS, Math.min(MAX_TOURNAMENT_PLAYERS, newCount));
  state.targetCount = clamped;

  while (state.participants.length < clamped) {
    state.participants.push(
      createParticipantSlot(state.participants.length, roster, state.mode)
    );
  }
  if (state.participants.length > clamped) {
    state.participants.length = clamped;
  }
  if (state.selectedSlot >= clamped) {
    state.selectedSlot = clamped - 1;
  }
}

export function countFighterDuplicates(
  participants: readonly TournamentParticipant[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of participants) {
    counts.set(p.fighterId, (counts.get(p.fighterId) ?? 0) + 1);
  }
  return counts;
}

export function getByeCountForPlayers(playerCount: number): number {
  const bracketSize = playerCount <= 4 ? 4 : 8;
  return Math.max(0, bracketSize - playerCount);
}

function shuffleCopy<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getRoundLabel(totalRounds: number, roundIndex: number): string {
  const remaining = totalRounds - roundIndex;
  if (remaining === 1) return 'Grande Final';
  if (remaining === 2) return 'Semifinal';
  return 'Quartas de Final';
}

/**
 * Gera árvore de eliminação simples para 4 a 8 participantes.
 * Distribui BYEs de forma equilibrada entre a metade superior e inferior da chave
 * quando o número de inscritos não é potência de 2 (5, 6 ou 7).
 */
export function generateBracket(
  participants: readonly TournamentParticipant[],
  rng: () => number = Math.random
): BracketMatch[][] {
  if (participants.length < MIN_TOURNAMENT_PLAYERS || participants.length > MAX_TOURNAMENT_PLAYERS) {
    throw new Error(`Número inválido de participantes: ${participants.length} (use 4 a 8).`);
  }

  const shuffled = shuffleCopy(participants, rng);
  const bracketSize = shuffled.length <= 4 ? 4 : 8;
  const totalRounds = bracketSize === 4 ? 2 : 3;
  const firstRoundMatchCount = bracketSize / 2;
  const byeCount = bracketSize - shuffled.length;

  // Ordem equilibrada para distribuir BYEs entre topo/base da chave
  const byeMatchOrder = firstRoundMatchCount === 4 ? [0, 3, 1, 2] : [0, 1];
  const byeMatches = new Set<number>(byeMatchOrder.slice(0, byeCount));

  const rounds: BracketMatch[][] = [];

  // Cria todas as rodadas estruturalmente
  for (let r = 0; r < totalRounds; r++) {
    const matchCount = firstRoundMatchCount / Math.pow(2, r);
    const label = getRoundLabel(totalRounds, r);
    const roundMatches: BracketMatch[] = [];
    for (let m = 0; m < matchCount; m++) {
      const nextRound = r + 1;
      const hasNext = nextRound < totalRounds;
      roundMatches.push({
        id: `r${r}-m${m}`,
        roundIndex: r,
        matchIndex: m,
        roundLabel: label,
        playerA: null,
        playerB: null,
        isBye: false,
        winner: null,
        scoreA: 0,
        scoreB: 0,
        endedByKo: false,
        status: 'pending',
        nextMatchId: hasNext ? `r${nextRound}-m${Math.floor(m / 2)}` : null,
        nextSlot: hasNext ? (m % 2 === 0 ? 'A' : 'B') : null,
      });
    }
    rounds.push(roundMatches);
  }

  // Preenche Rodada 0 com os participantes embaralhados + BYEs equilibrados
  let cursor = 0;
  for (let m = 0; m < firstRoundMatchCount; m++) {
    const match = rounds[0][m];
    if (byeMatches.has(m)) {
      const player = shuffled[cursor++] ?? null;
      match.playerA = player;
      match.playerB = null;
      match.isBye = true;
      match.winner = player;
      match.status = 'finished';

      // Avança automaticamente para a próxima fase
      if (player && match.nextMatchId && match.nextSlot) {
        const nextMatch = findMatchById(rounds, match.nextMatchId);
        if (nextMatch) {
          if (match.nextSlot === 'A') nextMatch.playerA = player;
          else nextMatch.playerB = player;
        }
      }
    } else {
      match.playerA = shuffled[cursor++] ?? null;
      match.playerB = shuffled[cursor++] ?? null;
      match.isBye = false;
      match.status = match.playerA && match.playerB ? 'ready' : 'pending';
    }
  }

  // Atualiza status de partidas da Rodada 1 que já receberam 2 vencedores de BYE
  for (let r = 1; r < rounds.length; r++) {
    for (const match of rounds[r]) {
      if (match.playerA && match.playerB && match.status === 'pending') {
        match.status = 'ready';
      }
    }
  }

  return rounds;
}

export function findMatchById(
  rounds: readonly BracketMatch[][],
  matchId: string | null
): BracketMatch | null {
  if (!matchId) return null;
  for (const round of rounds) {
    for (const match of round) {
      if (match.id === matchId) return match;
    }
  }
  return null;
}

export function getNextReadyMatch(rounds: readonly BracketMatch[][]): BracketMatch | null {
  for (const round of rounds) {
    for (const match of round) {
      if (match.status === 'ready') {
        return match;
      }
    }
  }
  return null;
}

export function startTournamentBracket(
  state: TournamentState,
  rng: () => number = Math.random
): void {
  // Garante que vagas LAN não reivindicadas virem CPU para não travar o campeonato
  for (const p of state.participants) {
    if (p.kind === 'lan' && !p.peerId) {
      p.kind = 'cpu';
      p.name = `CPU ${p.slotIndex + 1}`;
      p.ready = true;
    }
  }

  state.rounds = generateBracket(state.participants, rng);
  state.phase = 'bracket';
  state.editingName = false;
  state.champion = null;
  state.runnerUp = null;
  state.championStats = { wins: 0, kos: 0 };
  state.podiumSelectedButton = 1;
  state.lastFinishedMatchId = null;
  state.matchCounter = 0;
  const next = getNextReadyMatch(state.rounds);
  state.currentMatchId = next ? next.id : null;
}

export function isGrandFinalMatch(
  rounds: readonly BracketMatch[][],
  matchId: string | null
): boolean {
  const match = findMatchById(rounds, matchId);
  return Boolean(match && match.nextMatchId === null);
}

export function computeParticipantCampaign(
  rounds: readonly BracketMatch[][],
  participantId: string
): CampaignSummary {
  let wins = 0;
  let kos = 0;
  for (const round of rounds) {
    for (const match of round) {
      if (
        !match.isBye &&
        match.status === 'finished' &&
        match.winner &&
        match.winner.id === participantId
      ) {
        wins++;
        if (match.endedByKo) {
          kos++;
        }
      }
    }
  }
  return { wins, kos };
}

export function getDisplayMatchNumber(
  rounds: readonly BracketMatch[][],
  matchId: string | null
): number {
  if (!matchId) return 1;
  let num = 0;
  for (const round of rounds) {
    for (const match of round) {
      if (match.isBye) continue;
      num++;
      if (match.id === matchId) return num;
    }
  }
  return Math.max(1, num);
}

export function recordTournamentMatchResult(
  state: TournamentState,
  matchId: string,
  winnerSlot: 1 | 2,
  scoreA: number,
  scoreB: number,
  endedByKo = false
): void {
  const match = findMatchById(state.rounds, matchId);
  if (!match) return;

  const winner = winnerSlot === 1 ? match.playerA : match.playerB;
  const loser = winnerSlot === 1 ? match.playerB : match.playerA;
  if (!winner) return;

  match.scoreA = scoreA;
  match.scoreB = scoreB;
  match.endedByKo = endedByKo;
  match.winner = winner;
  match.status = 'finished';
  state.lastFinishedMatchId = match.id;
  state.matchCounter++;

  if (match.nextMatchId && match.nextSlot) {
    const nextMatch = findMatchById(state.rounds, match.nextMatchId);
    if (nextMatch) {
      if (match.nextSlot === 'A') nextMatch.playerA = winner;
      else nextMatch.playerB = winner;

      if (nextMatch.playerA && nextMatch.playerB && nextMatch.status === 'pending') {
        nextMatch.status = 'ready';
      }
    }
    const upcoming = getNextReadyMatch(state.rounds);
    state.currentMatchId = upcoming ? upcoming.id : null;
    state.phase = 'bracket';
  } else {
    // Grande Final concluída!
    state.champion = winner;
    state.runnerUp = loser;
    state.championStats = computeParticipantCampaign(state.rounds, winner.id);
    state.currentMatchId = null;
    state.podiumSelectedButton = 1;
    state.phase = 'champion';
  }
}

/**
 * Se dois participantes escolheram o mesmo lutador, alterna a cor da luva do P2
 * para manter contraste claro dentro do ringue.
 */
export function resolveMatchFighterProfiles(
  roster: readonly FighterProfile[],
  pA: TournamentParticipant,
  pB: TournamentParticipant
): [FighterProfile, FighterProfile] {
  const baseA =
    roster.find((f) => f.id === pA.fighterId) ?? roster[pA.fighterIndex % roster.length];
  const baseB =
    roster.find((f) => f.id === pB.fighterId) ?? roster[pB.fighterIndex % roster.length];

  const profileA: FighterProfile = {
    ...baseA,
    name: pA.name,
    visualStyle: { ...baseA.visualStyle },
  };

  let altGlove = baseB.visualStyle.gloveColor;
  if (baseA.id === baseB.id) {
    altGlove =
      ALT_GLOVE_COLORS.find((c) => c.toLowerCase() !== baseA.visualStyle.gloveColor.toLowerCase()) ??
      '#06d6a0';
  }

  const profileB: FighterProfile = {
    ...baseB,
    name: pB.name,
    visualStyle: {
      ...baseB.visualStyle,
      gloveColor: altGlove,
    },
  };

  return [profileA, profileB];
}
