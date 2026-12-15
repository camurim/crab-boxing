import {
  createCpuController,
  type CpuControllerState,
  type CpuDifficulty,
  type DifficultyConfig,
} from './ai';
import type { FighterProfile, MapCoords } from './physics';

/** Lutador que atua como Chefe Final ("Grand Master") por padrão no Modo História. */
export const STORY_BOSS_ID = 'bigode';

export type StoryStageStatus = 'pending' | 'current' | 'defeated';

export interface StoryStageDifficulty {
  /** Índice do estágio (1 a 6). */
  stageIndex: number;
  title: string;
  baseDifficulty: CpuDifficulty;
  config: DifficultyConfig;
}

/**
 * Progressão gradual de dificuldade da CPU por estágio (1 a 6),
 * aumentando velocidade de reação, agressividade, esquiva e uso de especiais
 * até o Chefe Final / Grand Master no estágio 6.
 */
export const STORY_STAGE_DIFFICULTIES: readonly StoryStageDifficulty[] = [
  {
    stageIndex: 1,
    title: 'ESTREIA · INICIANTE',
    baseDifficulty: 'iniciante',
    config: {
      reactionInterval: 0.26,
      punchMinInterval: 0.78,
      punchProbability: 0.36,
      specialProbability: 0.25,
      aimOffsetRangeY: 16,
      aimDeadzoneY: 16,
      aimToleranceY: 25,
      preferredRangeMin: 102,
      preferredRangeMax: 148,
      retreatDurationMin: 0.44,
      retreatDurationMax: 0.72,
      escapeMargin: 50,
      escapeDuration: 0.24,
      dodgeChance: 0.05,
      strafeFrequency: 1.2,
    },
  },
  {
    stageIndex: 2,
    title: 'DESAFIANTE',
    baseDifficulty: 'iniciante',
    config: {
      reactionInterval: 0.21,
      punchMinInterval: 0.62,
      punchProbability: 0.45,
      specialProbability: 0.45,
      aimOffsetRangeY: 12,
      aimDeadzoneY: 13,
      aimToleranceY: 23,
      preferredRangeMin: 98,
      preferredRangeMax: 142,
      retreatDurationMin: 0.36,
      retreatDurationMax: 0.58,
      escapeMargin: 58,
      escapeDuration: 0.28,
      dodgeChance: 0.12,
      strafeFrequency: 1.5,
    },
  },
  {
    stageIndex: 3,
    title: 'AMADOR',
    baseDifficulty: 'amador',
    config: {
      reactionInterval: 0.16,
      punchMinInterval: 0.48,
      punchProbability: 0.54,
      specialProbability: 0.65,
      aimOffsetRangeY: 9,
      aimDeadzoneY: 11,
      aimToleranceY: 20,
      preferredRangeMin: 92,
      preferredRangeMax: 134,
      retreatDurationMin: 0.3,
      retreatDurationMax: 0.46,
      escapeMargin: 66,
      escapeDuration: 0.32,
      dodgeChance: 0.2,
      strafeFrequency: 1.8,
    },
  },
  {
    stageIndex: 4,
    title: 'VETERANO',
    baseDifficulty: 'amador',
    config: {
      reactionInterval: 0.12,
      punchMinInterval: 0.36,
      punchProbability: 0.65,
      specialProbability: 0.8,
      aimOffsetRangeY: 6.5,
      aimDeadzoneY: 8.5,
      aimToleranceY: 18,
      preferredRangeMin: 86,
      preferredRangeMax: 122,
      retreatDurationMin: 0.25,
      retreatDurationMax: 0.39,
      escapeMargin: 74,
      escapeDuration: 0.36,
      dodgeChance: 0.32,
      strafeFrequency: 2.2,
    },
  },
  {
    stageIndex: 5,
    title: 'ELITE MUNDIAL',
    baseDifficulty: 'profissional',
    config: {
      reactionInterval: 0.085,
      punchMinInterval: 0.26,
      punchProbability: 0.78,
      specialProbability: 0.92,
      aimOffsetRangeY: 4,
      aimDeadzoneY: 6.5,
      aimToleranceY: 16.5,
      preferredRangeMin: 79,
      preferredRangeMax: 112,
      retreatDurationMin: 0.21,
      retreatDurationMax: 0.33,
      escapeMargin: 82,
      escapeDuration: 0.39,
      dodgeChance: 0.48,
      strafeFrequency: 2.65,
    },
  },
  {
    stageIndex: 6,
    title: 'CHEFE FINAL · GRAND MASTER',
    baseDifficulty: 'profissional',
    config: {
      reactionInterval: 0.055,
      punchMinInterval: 0.18,
      punchProbability: 0.9,
      specialProbability: 1.0,
      aimOffsetRangeY: 2.5,
      aimDeadzoneY: 5,
      aimToleranceY: 15,
      preferredRangeMin: 74,
      preferredRangeMax: 104,
      retreatDurationMin: 0.18,
      retreatDurationMax: 0.3,
      escapeMargin: 88,
      escapeDuration: 0.42,
      dodgeChance: 0.62,
      strafeFrequency: 3.1,
    },
  },
];

export interface StoryOpponentEntry {
  fighter: FighterProfile;
  /** Número do estágio (1-based: 1..opponents.length). */
  stageNumber: number;
  countryName: string;
  mapCoords: MapCoords;
  isFinalBoss: boolean;
  status: StoryStageStatus;
}

export interface StoryState {
  playerFighter: FighterProfile;
  playerOriginCountry: string;
  playerOriginCoords: MapCoords;
  opponents: StoryOpponentEntry[];
  /** Índice 0-based do oponente atual (0 até opponents.length - 1). */
  currentStage: number;
  totalScore: number;
  wins: number;
  kos: number;
  continuesUsed: number;
  completed: boolean;
  lastMatchWon: boolean;
  animTime: number;
}

const FALLBACK_COORDS: readonly MapCoords[] = [
  { x: 0.2, y: 0.72 },
  { x: 0.39, y: 0.49 },
  { x: 0.56, y: 0.68 },
  { x: 0.58, y: 0.36 },
  { x: 0.79, y: 0.34 },
  { x: 0.8, y: 0.62 },
  { x: 0.18, y: 0.34 },
];

/** Ordem geográfica sugerida pela rota no mapa até o Chefe Final em Bigodestão. */
const PREFERRED_TOUR_ORDER: readonly string[] = [
  'murim',
  'papai',
  'tete',
  'nando',
  'momo',
  'juju',
  'bigode',
];

function resolveCountryName(fighter: FighterProfile): string {
  return fighter.countryName?.trim() || `Arena de ${fighter.name}`;
}

function resolveMapCoords(fighter: FighterProfile, fallbackIdx: number): MapCoords {
  if (fighter.mapCoords) {
    return {
      x: Math.max(0.05, Math.min(0.95, fighter.mapCoords.x)),
      y: Math.max(0.08, Math.min(0.92, fighter.mapCoords.y)),
    };
  }
  return FALLBACK_COORDS[fallbackIdx % FALLBACK_COORDS.length];
}

/**
 * Retorna a configuração de dificuldade da IA para o estágio informado (1-based).
 * O último estágio sempre utiliza o perfil de Chefe Final / Grand Master (estágio 6).
 */
export function getStoryStageDifficulty(
  stageNumber: number,
  totalStages = STORY_STAGE_DIFFICULTIES.length
): StoryStageDifficulty {
  const maxTierIndex = STORY_STAGE_DIFFICULTIES.length - 1;
  if (totalStages <= 1 || stageNumber >= totalStages) {
    return STORY_STAGE_DIFFICULTIES[maxTierIndex];
  }
  const clampedStage = Math.max(1, stageNumber);
  if (totalStages === STORY_STAGE_DIFFICULTIES.length) {
    return STORY_STAGE_DIFFICULTIES[Math.min(maxTierIndex, clampedStage - 1)];
  }
  const ratio = (clampedStage - 1) / Math.max(1, totalStages - 1);
  const tierIdx = Math.min(maxTierIndex, Math.round(ratio * maxTierIndex));
  return STORY_STAGE_DIFFICULTIES[tierIdx];
}

/**
 * Monta a campanha do Modo História a partir do lutador escolhido pelo jogador:
 * - Inclui todos os demais lutadores com país/mapa (ou todos os demais do elenco se customizado).
 * - Mantém o Bigode (Bigodestão) como Chefe Final por último (ou o último oponente caso o jogador escolha Bigode).
 */
export function createStoryState(
  playerFighter: FighterProfile,
  roster: readonly FighterProfile[]
): StoryState {
  const others = roster.filter((f) => f.id !== playerFighter.id);
  const worldWarriors = others.filter((f) => Boolean(f.countryName && f.mapCoords));
  const pool = worldWarriors.length >= 2 ? worldWarriors : others;

  const sorted = [...pool].sort((a, b) => {
    const aIsBoss = a.id === STORY_BOSS_ID;
    const bIsBoss = b.id === STORY_BOSS_ID;
    if (aIsBoss !== bIsBoss) {
      return aIsBoss ? 1 : -1;
    }
    const idxA = PREFERRED_TOUR_ORDER.indexOf(a.id);
    const idxB = PREFERRED_TOUR_ORDER.indexOf(b.id);
    if (idxA !== -1 && idxB !== -1) {
      return idxA - idxB;
    }
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return 0;
  });

  const opponents: StoryOpponentEntry[] = sorted.map((fighter, idx) => ({
    fighter,
    stageNumber: idx + 1,
    countryName: resolveCountryName(fighter),
    mapCoords: resolveMapCoords(fighter, idx),
    isFinalBoss: idx === sorted.length - 1,
    status: idx === 0 ? 'current' : 'pending',
  }));

  return {
    playerFighter,
    playerOriginCountry: resolveCountryName(playerFighter),
    playerOriginCoords: resolveMapCoords(playerFighter, 0),
    opponents,
    currentStage: 0,
    totalScore: 0,
    wins: 0,
    kos: 0,
    continuesUsed: 0,
    completed: opponents.length === 0,
    lastMatchWon: false,
    animTime: 0,
  };
}

export function getCurrentStoryOpponent(story: StoryState): StoryOpponentEntry | null {
  if (story.completed || story.currentStage < 0 || story.currentStage >= story.opponents.length) {
    return null;
  }
  return story.opponents[story.currentStage];
}

export function createStoryCpuController(story: StoryState): CpuControllerState {
  const current = getCurrentStoryOpponent(story);
  const stageNumber = current ? current.stageNumber : story.opponents.length;
  const stageDiff = getStoryStageDifficulty(stageNumber, story.opponents.length);
  return createCpuController(stageDiff.baseDifficulty, stageDiff.config);
}

/**
 * Registra vitória no estágio atual, acumula estatísticas e avança para o próximo país.
 */
export function recordStoryVictory(
  story: StoryState,
  pointsScored: number,
  wasKo: boolean
): { advanced: boolean; campaignCompleted: boolean } {
  const current = getCurrentStoryOpponent(story);
  if (!current) {
    return { advanced: false, campaignCompleted: story.completed };
  }

  current.status = 'defeated';
  story.totalScore += Math.max(0, pointsScored);
  story.wins += 1;
  if (wasKo) {
    story.kos += 1;
  }
  story.lastMatchWon = true;

  if (story.currentStage + 1 >= story.opponents.length) {
    story.completed = true;
    return { advanced: false, campaignCompleted: true };
  }

  story.currentStage += 1;
  story.opponents[story.currentStage].status = 'current';
  return { advanced: true, campaignCompleted: false };
}

/**
 * Registra uso de Continue após derrota ou empate no estágio atual (mantém o estágio para revanche).
 */
export function recordStoryContinue(story: StoryState): void {
  story.continuesUsed += 1;
  story.lastMatchWon = false;
}

export interface StoryMapTransitionState {
  fromCoords: MapCoords;
  fromCountry: string;
  toCoords: MapCoords;
  toCountry: string;
  flightDuration: number;
  arrivalBannerDuration: number;
  elapsed: number;
  landed: boolean;
  landingFlash: number;
}

export function createStoryMapTransition(story: StoryState): StoryMapTransitionState | null {
  const current = getCurrentStoryOpponent(story);
  if (!current) {
    return null;
  }
  const prevOpp = story.currentStage > 0 ? story.opponents[story.currentStage - 1] : null;
  return {
    fromCoords: prevOpp ? prevOpp.mapCoords : story.playerOriginCoords,
    fromCountry: prevOpp ? prevOpp.countryName : story.playerOriginCountry,
    toCoords: current.mapCoords,
    toCountry: current.countryName,
    flightDuration: 2.8,
    arrivalBannerDuration: 1.15,
    elapsed: 0,
    landed: false,
    landingFlash: 0,
  };
}

export interface StoryContinueState {
  /** Contagem regressiva contínua de 9.99 até 0. */
  countdown: number;
  /** Último dígito inteiro anunciado (para tocar efeito sonoro a cada segundo). */
  lastBeepDigit: number;
  gameOver: boolean;
  gameOverTimer: number;
  animTime: number;
}

export function createStoryContinueState(): StoryContinueState {
  return {
    countdown: 9.99,
    lastBeepDigit: 9,
    gameOver: false,
    gameOverTimer: 2.5,
    animTime: 0,
  };
}

export function getStoryRank(story: StoryState): { grade: 'S' | 'A' | 'B' | 'C'; title: string } {
  if (story.continuesUsed === 0 && story.kos >= Math.ceil(story.opponents.length / 2)) {
    return { grade: 'S', title: 'LENDA SUPREMA DOS RINGUES' };
  }
  if (story.continuesUsed === 0) {
    return { grade: 'A', title: 'CAMPEÃO INVICTO MUNDIAL' };
  }
  if (story.continuesUsed <= 2) {
    return { grade: 'B', title: 'GUERREIRO MUNDIAL' };
  }
  return { grade: 'C', title: 'DESAFIANTE PERSISTENTE' };
}
