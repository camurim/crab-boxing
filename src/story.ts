import {
  createCpuController,
  type CpuControllerState,
  type CpuDifficulty,
  type DifficultyConfig,
} from './ai';
import type { FighterProfile, MapCoords } from './physics';

/** Número fixo máximo de lutas regulares por campanha do Modo História. */
export const MAX_REGULAR_STAGES = 6;

/** Lutador que atua como Chefe Final ("Grand Master") por padrão no Modo História. */
export const STORY_BOSS_ID = 'bigode';

/** Ordem canônica dos 3 Chefes Secretos do Underworld. */
export const UNDERWORLD_BOSS_ORDER: readonly string[] = ['elprimo', 'imoraes', 'jararaca'];

export type StoryStageStatus = 'pending' | 'current' | 'defeated' | 'skipped';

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

/**
 * Progressão crescente de dificuldade da IA dos 3 Chefes do Underworld
 * (mais desafiadores que os lutadores regulares, do El Primo até o Jararaca).
 */
export const UNDERWORLD_BOSS_DIFFICULTIES: readonly StoryStageDifficulty[] = [
  {
    stageIndex: 1,
    title: 'UNDERWORLD I · PRIMEIRA CALDEIRA',
    baseDifficulty: 'profissional',
    config: {
      reactionInterval: 0.048,
      punchMinInterval: 0.16,
      punchProbability: 0.92,
      specialProbability: 1.0,
      aimOffsetRangeY: 2.0,
      aimDeadzoneY: 4.5,
      aimToleranceY: 14,
      preferredRangeMin: 70,
      preferredRangeMax: 100,
      retreatDurationMin: 0.15,
      retreatDurationMax: 0.25,
      escapeMargin: 92,
      escapeDuration: 0.44,
      dodgeChance: 0.66,
      strafeFrequency: 3.35,
    },
  },
  {
    stageIndex: 2,
    title: 'UNDERWORLD II · SALÕES DA INJUSTIÇA',
    baseDifficulty: 'profissional',
    config: {
      reactionInterval: 0.04,
      punchMinInterval: 0.14,
      punchProbability: 0.95,
      specialProbability: 1.0,
      aimOffsetRangeY: 1.4,
      aimDeadzoneY: 4.0,
      aimToleranceY: 13.5,
      preferredRangeMin: 68,
      preferredRangeMax: 96,
      retreatDurationMin: 0.13,
      retreatDurationMax: 0.22,
      escapeMargin: 96,
      escapeDuration: 0.46,
      dodgeChance: 0.72,
      strafeFrequency: 3.65,
    },
  },
  {
    stageIndex: 3,
    title: 'CHEFE SUPREMO · TRONO DA INIQUIDADE',
    baseDifficulty: 'profissional',
    config: {
      reactionInterval: 0.032,
      punchMinInterval: 0.12,
      punchProbability: 0.98,
      specialProbability: 1.0,
      aimOffsetRangeY: 0.8,
      aimDeadzoneY: 3.2,
      aimToleranceY: 13,
      preferredRangeMin: 64,
      preferredRangeMax: 92,
      retreatDurationMin: 0.11,
      retreatDurationMax: 0.19,
      escapeMargin: 100,
      escapeDuration: 0.48,
      dodgeChance: 0.78,
      strafeFrequency: 4.0,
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
  /** Índice 0-based do oponente regular atual (0 até opponents.length - 1). */
  currentStage: number;
  /** Verdadeiro quando o portal do Underworld foi desbloqueado pela regra do Dobro de Pontos. */
  inUnderworld: boolean;
  /** Sinalizador transitório para disparar flash/trovão e banner de abertura do portal na entrada do Underworld. */
  underworldTriggeredJustNow: boolean;
  /** Os 3 chefes secretos do Underworld em ordem fixa: El Primo -> Imoraes -> Jararaca. */
  underworldBosses: StoryOpponentEntry[];
  /** Índice 0-based do chefe atual em underworldBosses (-1 enquanto fora do Underworld). */
  underworldStage: number;
  underworldOriginCoords: MapCoords;
  /** Verdadeiro quando o jogador derrotou Jararaca no Trono da Iniquidade (Final Real). */
  realEndingUnlocked: boolean;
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

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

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
 * - Sorteia aleatoriamente a ordem dos desafiantes (estilo Street Fighter II),
 *   mantendo o Bigode (Bigodestão) como Chefe Final por último (ou o último sorteado caso o jogador escolha Bigode).
 */
const UNDERWORLD_FALLBACK_COORDS: Record<string, MapCoords> = {
  elprimo: { x: 0.2, y: 0.7 },
  imoraes: { x: 0.77, y: 0.58 },
  jararaca: { x: 0.5, y: 0.25 },
};

export function createStoryState(
  playerFighter: FighterProfile,
  roster: readonly FighterProfile[],
  allFighters?: readonly FighterProfile[]
): StoryState {
  const others = roster.filter(
    (f) => !f.secret && !f.konamiUnlock && f.id !== playerFighter.id
  );
  const worldWarriors = others.filter((f) => Boolean(f.countryName && f.mapCoords));
  const pool = worldWarriors.length >= 2 ? worldWarriors : others;

  const boss = pool.find((f) => f.id === STORY_BOSS_ID);
  const challengers = shuffleArray(pool.filter((f) => f.id !== STORY_BOSS_ID));
  const ordered = boss
    ? [...challengers.slice(0, Math.max(0, MAX_REGULAR_STAGES - 1)), boss]
    : challengers.slice(0, MAX_REGULAR_STAGES);

  const opponents: StoryOpponentEntry[] = ordered.map((fighter, idx) => ({
    fighter,
    stageNumber: idx + 1,
    countryName: resolveCountryName(fighter),
    mapCoords: resolveMapCoords(fighter, idx),
    isFinalBoss: idx === ordered.length - 1,
    status: idx === 0 ? 'current' : 'pending',
  }));

  const sourceForBosses = allFighters ?? roster;
  const secretList: FighterProfile[] = [];
  for (const bossId of UNDERWORLD_BOSS_ORDER) {
    const found = sourceForBosses.find((f) => f.id === bossId);
    if (found) {
      secretList.push(found);
    }
  }
  const underworldBosses: StoryOpponentEntry[] = secretList.map((fighter, idx) => ({
    fighter,
    stageNumber: idx + 1,
    countryName: resolveCountryName(fighter),
    mapCoords:
      fighter.mapCoords ??
      UNDERWORLD_FALLBACK_COORDS[fighter.id] ??
      FALLBACK_COORDS[idx % FALLBACK_COORDS.length],
    isFinalBoss: idx === secretList.length - 1,
    status: 'pending',
  }));

  return {
    playerFighter,
    playerOriginCountry: resolveCountryName(playerFighter),
    playerOriginCoords: resolveMapCoords(playerFighter, 0),
    opponents,
    currentStage: 0,
    inUnderworld: false,
    underworldTriggeredJustNow: false,
    underworldBosses,
    underworldStage: -1,
    underworldOriginCoords: { x: 0.48, y: 0.9 },
    realEndingUnlocked: false,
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
  if (story.completed) {
    return null;
  }
  if (story.inUnderworld) {
    if (story.underworldStage < 0 || story.underworldStage >= story.underworldBosses.length) {
      return null;
    }
    return story.underworldBosses[story.underworldStage];
  }
  if (story.currentStage < 0 || story.currentStage >= story.opponents.length) {
    return null;
  }
  return story.opponents[story.currentStage];
}

export function getCurrentStoryStageDifficulty(story: StoryState): StoryStageDifficulty {
  if (story.inUnderworld) {
    const idx = Math.max(
      0,
      Math.min(UNDERWORLD_BOSS_DIFFICULTIES.length - 1, story.underworldStage)
    );
    return UNDERWORLD_BOSS_DIFFICULTIES[idx];
  }
  const current = getCurrentStoryOpponent(story);
  const stageNumber = current ? current.stageNumber : story.opponents.length;
  return getStoryStageDifficulty(stageNumber, story.opponents.length);
}

export function createStoryCpuController(story: StoryState): CpuControllerState {
  const stageDiff = getCurrentStoryStageDifficulty(story);
  return createCpuController(stageDiff.baseDifficulty, stageDiff.config);
}

/**
 * Registra vitória no estágio atual, avalia a regra secreta do "Dobro de Pontos" para o Underworld
 * e avança para o próximo país ou chefe secreto.
 */
export function recordStoryVictory(
  story: StoryState,
  playerScore: number,
  opponentScore: number,
  wasKo: boolean
): { advanced: boolean; campaignCompleted: boolean; unlockedUnderworld: boolean } {
  const current = getCurrentStoryOpponent(story);
  if (!current) {
    return { advanced: false, campaignCompleted: story.completed, unlockedUnderworld: false };
  }

  current.status = 'defeated';
  story.totalScore += Math.max(0, playerScore);
  story.wins += 1;
  if (wasKo) {
    story.kos += 1;
  }
  story.lastMatchWon = true;

  // Já dentro do Underworld: avança El Primo -> Imoraes -> Jararaca
  if (story.inUnderworld) {
    story.underworldTriggeredJustNow = false;
    if (current.fighter.id === 'jararaca') {
      story.realEndingUnlocked = true;
    }
    if (story.underworldStage + 1 >= story.underworldBosses.length) {
      story.completed = true;
      return { advanced: false, campaignCompleted: true, unlockedUnderworld: false };
    }
    story.underworldStage += 1;
    story.underworldBosses[story.underworldStage].status = 'current';
    return { advanced: true, campaignCompleted: false, unlockedUnderworld: false };
  }

  // Regra do Dobro de Pontos (playerScore >= opponentScore * 2) nos 3 últimos oponentes regulares
  const totalRegular = story.opponents.length;
  const idx = story.currentStage;
  const hasDoubleScore = playerScore > 0 && playerScore >= opponentScore * 2;
  if (hasDoubleScore && story.underworldBosses.length > 0) {
    let startBossIdx = -1;
    if (idx === totalRegular - 3) {
      // Antepenúltimo -> enfrenta os 3 chefes: [El Primo, Imoraes, Jararaca]
      startBossIdx = 0;
    } else if (idx === totalRegular - 2) {
      // Penúltimo -> enfrenta 2 chefes: [Imoraes, Jararaca]
      startBossIdx = Math.min(1, story.underworldBosses.length - 1);
    } else if (idx === totalRegular - 1) {
      // Último regular -> enfrenta apenas o chefe final: [Jararaca]
      startBossIdx = story.underworldBosses.length - 1;
    }

    if (startBossIdx >= 0) {
      story.inUnderworld = true;
      story.underworldTriggeredJustNow = true;
      story.underworldStage = startBossIdx;
      for (let i = 0; i < story.underworldBosses.length; i++) {
        if (i < startBossIdx) {
          story.underworldBosses[i].status = 'skipped';
        } else if (i === startBossIdx) {
          story.underworldBosses[i].status = 'current';
        } else {
          story.underworldBosses[i].status = 'pending';
        }
      }
      return { advanced: true, campaignCompleted: false, unlockedUnderworld: true };
    }
  }

  if (story.currentStage + 1 >= totalRegular) {
    story.completed = true;
    return { advanced: false, campaignCompleted: true, unlockedUnderworld: false };
  }

  story.currentStage += 1;
  story.opponents[story.currentStage].status = 'current';
  return { advanced: true, campaignCompleted: false, unlockedUnderworld: false };
}

/**
 * Registra uso de Continue após derrota ou empate no estágio atual (mantém o estágio para revanche).
 */
export function recordStoryContinue(story: StoryState): void {
  story.continuesUsed += 1;
  story.lastMatchWon = false;
}

export interface StoryMapTransitionState {
  isUnderworld: boolean;
  portalIntro: boolean;
  fromCoords: MapCoords;
  fromCountry: string;
  toCoords: MapCoords;
  toCountry: string;
  /** Verdadeiro quando o Atari participa da luta (animação de Portal Temporal + DeLorean). */
  isTimeTravel?: boolean;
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

  if (story.inUnderworld) {
    const portalIntro = story.underworldTriggeredJustNow;
    story.underworldTriggeredJustNow = false;
    const prevBoss =
      !portalIntro && story.underworldStage > 0
        ? story.underworldBosses[story.underworldStage - 1]
        : null;
    return {
      isUnderworld: true,
      portalIntro,
      fromCoords: prevBoss ? prevBoss.mapCoords : story.underworldOriginCoords,
      fromCountry: prevBoss ? prevBoss.countryName : 'Portal do Underworld',
      toCoords: current.mapCoords,
      toCountry: current.countryName,
      flightDuration: portalIntro ? 3.2 : 2.8,
      arrivalBannerDuration: 1.25,
      elapsed: 0,
      landed: false,
      landingFlash: 0,
    };
  }

  const prevOpp = story.currentStage > 0 ? story.opponents[story.currentStage - 1] : null;
  const isTimeTravel = story.playerFighter.id === 'atari' || current.fighter.id === 'atari';
  return {
    isUnderworld: false,
    portalIntro: false,
    isTimeTravel,
    fromCoords: prevOpp ? prevOpp.mapCoords : story.playerOriginCoords,
    fromCountry: prevOpp ? prevOpp.countryName : story.playerOriginCountry,
    toCoords: current.mapCoords,
    toCountry: current.countryName,
    flightDuration: isTimeTravel ? 2.4 : 2.8,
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

export function getDefeatedUnderworldBossNames(story: StoryState): string[] {
  return story.underworldBosses
    .filter((b) => b.status === 'defeated')
    .map((b) => b.fighter.name);
}

/**
 * Helper de depuração (DEV): cria um estado do Modo História já pronto na abertura
 * do portal do Underworld a partir do chefe desejado (0 = El Primo, 1 = Imoraes, 2 = Jararaca).
 */
export function createUnderworldWarpStoryState(
  playerFighter: FighterProfile,
  roster: readonly FighterProfile[],
  allFighters: readonly FighterProfile[],
  startBossIndex: 0 | 1 | 2
): StoryState {
  const story = createStoryState(playerFighter, roster, allFighters);
  const clampedStart = Math.max(0, Math.min(story.underworldBosses.length - 1, startBossIndex));
  const regularDefeatedCount = Math.max(
    1,
    story.opponents.length - (story.underworldBosses.length - clampedStart)
  );

  for (let i = 0; i < story.opponents.length; i++) {
    story.opponents[i].status = i < regularDefeatedCount ? 'defeated' : 'pending';
  }
  story.currentStage = Math.min(story.opponents.length - 1, regularDefeatedCount - 1);
  story.wins = regularDefeatedCount;
  story.kos = Math.min(regularDefeatedCount, 2);
  story.totalScore = regularDefeatedCount * 100;
  story.inUnderworld = true;
  story.underworldTriggeredJustNow = true;
  story.underworldStage = clampedStart;
  story.completed = false;
  story.realEndingUnlocked = false;

  for (let i = 0; i < story.underworldBosses.length; i++) {
    if (i < clampedStart) {
      story.underworldBosses[i].status = 'skipped';
    } else if (i === clampedStart) {
      story.underworldBosses[i].status = 'current';
    } else {
      story.underworldBosses[i].status = 'pending';
    }
  }

  return story;
}

/**
 * Helper de depuração (DEV): cria um estado finalizado para testar diretamente
 * a tela de Final Real ("Salvador do Mundo") ou a tela de Final Comum (Campeão Mundial).
 */
export function createEndingPreviewStoryState(
  playerFighter: FighterProfile,
  roster: readonly FighterProfile[],
  allFighters: readonly FighterProfile[],
  realEnding: boolean
): StoryState {
  const story = createStoryState(playerFighter, roster, allFighters);
  for (const opp of story.opponents) {
    opp.status = 'defeated';
  }
  story.currentStage = Math.max(0, story.opponents.length - 1);
  story.completed = true;
  story.lastMatchWon = true;

  if (realEnding) {
    story.inUnderworld = true;
    story.underworldTriggeredJustNow = false;
    story.underworldStage = Math.max(0, story.underworldBosses.length - 1);
    for (const boss of story.underworldBosses) {
      boss.status = 'defeated';
    }
    story.realEndingUnlocked = true;
    story.wins = story.opponents.length + story.underworldBosses.length;
    story.kos = 5;
    story.totalScore = 760;
    story.continuesUsed = 0;
  } else {
    story.inUnderworld = false;
    story.realEndingUnlocked = false;
    story.wins = story.opponents.length;
    story.kos = 3;
    story.totalScore = 540;
    story.continuesUsed = 1;
  }

  return story;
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
