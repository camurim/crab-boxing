import {
  FIGHTER_CONSTANTS,
  RING,
  type Fighter,
  type FighterInput,
  type GameState,
} from './physics';

export type CpuDifficulty = 'iniciante' | 'amador' | 'profissional';

export const CPU_DIFFICULTIES: readonly CpuDifficulty[] = [
  'iniciante',
  'amador',
  'profissional',
];

export interface DifficultyConfig {
  reactionInterval: number;
  punchMinInterval: number;
  punchProbability: number;
  specialProbability: number;
  aimOffsetRangeY: number;
  aimDeadzoneY: number;
  aimToleranceY: number;
  preferredRangeMin: number;
  preferredRangeMax: number;
  retreatDurationMin: number;
  retreatDurationMax: number;
  escapeMargin: number;
  escapeDuration: number;
  dodgeChance: number;
  strafeFrequency: number;
}

const DIFFICULTY_CONFIGS: Record<CpuDifficulty, DifficultyConfig> = {
  iniciante: {
    reactionInterval: 0.28,
    punchMinInterval: 0.85,
    punchProbability: 0.32,
    specialProbability: 0.25,
    aimOffsetRangeY: 18,
    aimDeadzoneY: 18,
    aimToleranceY: 26,
    preferredRangeMin: 104,
    preferredRangeMax: 152,
    retreatDurationMin: 0.48,
    retreatDurationMax: 0.78,
    escapeMargin: 48,
    escapeDuration: 0.22,
    dodgeChance: 0.04,
    strafeFrequency: 1.1,
  },
  amador: {
    reactionInterval: 0.14,
    punchMinInterval: 0.42,
    punchProbability: 0.58,
    specialProbability: 0.85,
    aimOffsetRangeY: 8,
    aimDeadzoneY: 10,
    aimToleranceY: 20,
    preferredRangeMin: 92,
    preferredRangeMax: 134,
    retreatDurationMin: 0.28,
    retreatDurationMax: 0.44,
    escapeMargin: 68,
    escapeDuration: 0.34,
    dodgeChance: 0.2,
    strafeFrequency: 1.8,
  },
  profissional: {
    reactionInterval: 0.05,
    punchMinInterval: 0.17,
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
    dodgeChance: 0.65,
    strafeFrequency: 3.1,
  },
};

export interface CpuControllerState {
  difficulty: CpuDifficulty;
  configOverride?: DifficultyConfig;
  reactionTimer: number;
  punchDecisionCooldown: number;
  retreatTimer: number;
  escapeTimer: number;
  escapeDirY: -1 | 1;
  strafePhase: number;
  aimOffsetY: number;
  cachedMoveX: number;
  cachedMoveY: number;
  wasPunching: boolean;
}

export function createCpuController(
  difficulty: CpuDifficulty,
  configOverride?: DifficultyConfig
): CpuControllerState {
  return {
    difficulty,
    configOverride,
    reactionTimer: 0,
    punchDecisionCooldown: 0.25,
    retreatTimer: 0,
    escapeTimer: 0,
    escapeDirY: 1,
    strafePhase: 0,
    aimOffsetY: 0,
    cachedMoveX: 0,
    cachedMoveY: 0,
    wasPunching: false,
  };
}

function isNearRopes(fighter: Fighter, margin: number): boolean {
  return (
    fighter.x <= RING.left + FIGHTER_CONSTANTS.ropeMarginX + margin ||
    fighter.x >= RING.right - FIGHTER_CONSTANTS.ropeMarginX - margin ||
    fighter.y <= RING.top + FIGHTER_CONSTANTS.ropeMarginY + margin * 0.7 ||
    fighter.y >= RING.bottom - FIGHTER_CONSTANTS.ropeMarginY - margin * 0.7
  );
}

function isCorneredBehind(cpu: Fighter, player: Fighter, margin: number): boolean {
  const nearLeft = cpu.x <= RING.left + FIGHTER_CONSTANTS.ropeMarginX + margin;
  const nearRight = cpu.x >= RING.right - FIGHTER_CONSTANTS.ropeMarginX - margin;
  const playerPressingFromRight = nearLeft && player.x > cpu.x && player.x - cpu.x < 170;
  const playerPressingFromLeft = nearRight && player.x < cpu.x && cpu.x - player.x < 170;
  return playerPressingFromRight || playerPressingFromLeft || cpu.cornered;
}

export function computeCpuInput(
  ai: CpuControllerState,
  state: GameState,
  dt: number
): FighterInput {
  const config = ai.configOverride ?? DIFFICULTY_CONFIGS[ai.difficulty];
  const player = state.fighters[0];
  const cpu = state.fighters[1];

  ai.strafePhase += dt * config.strafeFrequency;

  if (ai.punchDecisionCooldown > 0) {
    ai.punchDecisionCooldown = Math.max(0, ai.punchDecisionCooldown - dt);
  }
  if (ai.retreatTimer > 0) {
    ai.retreatTimer = Math.max(0, ai.retreatTimer - dt);
  }
  if (ai.escapeTimer > 0) {
    ai.escapeTimer = Math.max(0, ai.escapeTimer - dt);
  }

  // Detecta final de soco para iniciar breve recuo ("dança" de ringue)
  if (ai.wasPunching && !cpu.punch.active) {
    const span = config.retreatDurationMax - config.retreatDurationMin;
    ai.retreatTimer = config.retreatDurationMin + Math.random() * span;
  }
  ai.wasPunching = cpu.punch.active;

  // Se estiver atordoada, não gera ações
  if (cpu.stunTimer > 0 || state.status !== 'playing') {
    return { moveX: 0, moveY: 0, punchPressed: false };
  }

  const dx = player.x - cpu.x;
  const dy = player.y - cpu.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);
  const dist = Math.hypot(dx, dy);

  // Atualiza decisões de movimentação conforme taxa de reação da dificuldade
  ai.reactionTimer -= dt;
  if (ai.reactionTimer <= 0) {
    ai.reactionTimer = config.reactionInterval;

    // Ruído vertical proporcional à dificuldade para humanizar a mira da CPU
    ai.aimOffsetY = (Math.random() * 2 - 1) * config.aimOffsetRangeY;

    // 1. Escape das cordas se encurralada
    if (ai.escapeTimer <= 0 && isCorneredBehind(cpu, player, config.escapeMargin)) {
      const spaceUp = cpu.y - (RING.top + FIGHTER_CONSTANTS.ropeMarginY);
      const spaceDown = RING.bottom - FIGHTER_CONSTANTS.ropeMarginY - cpu.y;
      ai.escapeDirY = spaceUp > spaceDown ? -1 : 1;
      ai.escapeTimer = config.escapeDuration;
      ai.retreatTimer = 0;
    }

    let moveX = 0;
    let moveY = 0;

    if (ai.escapeTimer > 0) {
      // Sai das cordas em diagonal rumo ao centro do ringue
      const ringCenterX = RING.left + RING.width * 0.5;
      moveX = cpu.x < ringCenterX ? 1 : -1;
      moveY = ai.escapeDirY;
    } else if (ai.retreatTimer > 0 && !isNearRopes(cpu, config.escapeMargin * 0.6)) {
      // Dança de ringue: recua levemente após socar e oscila no eixo Y
      moveX = -cpu.facing;
      const strafe = Math.sin(ai.strafePhase);
      moveY = Math.abs(strafe) > 0.25 ? (strafe > 0 ? 1 : -1) : 0;
    } else {
      // Aproximação / manutenção de distância ideal
      if (absDx > config.preferredRangeMax) {
        moveX = dx > 0 ? 1 : -1;
      } else if (absDx < config.preferredRangeMin && !isNearRopes(cpu, config.escapeMargin)) {
        moveX = dx > 0 ? -1 : 1;
      } else {
        // Leve vai-e-vem de guarda
        const bob = Math.sin(ai.strafePhase * 1.2);
        moveX = bob > 0.55 ? cpu.facing : bob < -0.55 ? -cpu.facing : 0;
      }

      // Alinhamento com o nariz do jogador no eixo Y
      const targetY = player.y + ai.aimOffsetY;
      const diffY = targetY - cpu.y;
      if (Math.abs(diffY) > config.aimDeadzoneY) {
        moveY = diffY > 0 ? 1 : -1;
      } else if (
        player.punch.active &&
        absDx < 115 &&
        Math.random() < config.dodgeChance
      ) {
        // Esquiva lateral rápida quando o jogador tenta socar
        moveY = cpu.y > RING.top + RING.height * 0.5 ? -1 : 1;
      }
    }

    ai.cachedMoveX = moveX;
    ai.cachedMoveY = moveY;
  }

  // Decisão de Especial ou soco normal quando está no alcance e alinhada com o nariz do jogador
  let punchPressed = false;
  let specialPressed = false;

  const specialReach = FIGHTER_CONSTANTS.specialPunchReach + FIGHTER_CONSTANTS.noseOffsetX + 16;
  const alignedForSpecial = absDy <= config.aimToleranceY + 10;
  if (
    cpu.isSpecialReady &&
    state.activeSpecialPlayerId === 0 &&
    !cpu.specialActive &&
    dist <= specialReach &&
    alignedForSpecial &&
    (config.specialProbability >= 1 || ai.punchDecisionCooldown <= 0)
  ) {
    if (Math.random() <= config.specialProbability) {
      specialPressed = true;
      ai.punchDecisionCooldown = config.punchMinInterval;
    } else {
      ai.punchDecisionCooldown = config.reactionInterval;
    }
  }

  const maxEffectiveReach =
    FIGHTER_CONSTANTS.longPunchReach + FIGHTER_CONSTANTS.noseOffsetX + 12;
  const inRange = dist <= maxEffectiveReach && absDx <= maxEffectiveReach;
  const alignedWithNose = absDy <= config.aimToleranceY;

  if (
    !specialPressed &&
    inRange &&
    alignedWithNose &&
    !cpu.punch.active &&
    cpu.punchCooldownTimer <= 0 &&
    ai.punchDecisionCooldown <= 0
  ) {
    // Em distância curta (soco de 2 pts), a CPU fica ainda mais inclinada a golpear
    const closeBonus = dist <= FIGHTER_CONSTANTS.shortPunchThreshold ? 0.15 : 0;
    if (Math.random() <= Math.min(1, config.punchProbability + closeBonus)) {
      punchPressed = true;
      ai.punchDecisionCooldown = config.punchMinInterval * (0.85 + Math.random() * 0.35);
    } else {
      ai.punchDecisionCooldown = config.reactionInterval;
    }
  }

  return {
    moveX: ai.cachedMoveX,
    moveY: ai.cachedMoveY,
    punchPressed,
    specialPressed,
  };
}
