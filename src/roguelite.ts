import {
  createCpuController,
  type CpuControllerState,
  type CpuDifficulty,
  type DifficultyConfig,
} from './ai';
import { getNemesisReaction } from './nemesis';
import {
  applyFighterCombatMods,
  type FighterCombatMods,
  type FighterProfile,
  type GameState,
} from './physics';
import {
  loadFighterRogueliteProfile,
  saveFighterRogueliteProfile,
  type FighterRogueliteProfile,
  type PermanentUpgrades,
} from './storage';

export type TempUpgradeStatKey =
  | 'moveSpeedBonus'
  | 'punchSpeedBonus'
  | 'specialDamageBonus'
  | 'normalDamageBonus'
  | 'roundShieldHits'
  | 'stunReduction'
  | 'specialGainBonus'
  | 'reachBonus'
  | 'spicyPower'
  | 'counterHitBonus';

export interface TempUpgradeDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: string;
  statKey: TempUpgradeStatKey;
  value: number;
  maxStacks: number;
  /** Opcional para itens de risco/recompensa (ex.: Pimenta Malagueta). */
  penaltyStatKey?: TempUpgradeStatKey;
  penaltyValue?: number;
  isRiskReward?: boolean;
}

/**
 * Catálogo de melhorias temporárias compráveis com `runPoints` durante uma run Rogue-Lite.
 * Todas são resetadas ao fim da run (vitória ou derrota sem Continue).
 */
export const TEMP_UPGRADES: readonly TempUpgradeDef[] = [
  {
    id: 'cafe',
    name: 'Café',
    description: '+8% velocidade de movimento',
    cost: 90,
    icon: '☕',
    statKey: 'moveSpeedBonus',
    value: 0.08,
    maxStacks: 4,
  },
  {
    id: 'bluebull',
    name: 'BlueBull',
    description: '+10% frequência de socos (menor cooldown)',
    cost: 100,
    icon: '⚡',
    statKey: 'punchSpeedBonus',
    value: 0.1,
    maxStacks: 4,
  },
  {
    id: 'caldo_mocoto',
    name: 'Caldo de Mocotó',
    description: '+2 de dano no Golpe Especial',
    cost: 110,
    icon: '🍲',
    statKey: 'specialDamageBonus',
    value: 2,
    maxStacks: 4,
  },
  {
    id: 'feijoada',
    name: 'Feijoada',
    description: '+1 de dano nos socos normais',
    cost: 150,
    icon: '🫘',
    statKey: 'normalDamageBonus',
    value: 1,
    maxStacks: 2,
  },
  {
    id: 'agua_coco',
    name: 'Água de Coco',
    description: '1º golpe recebido no round não pontua (escudo)',
    cost: 120,
    icon: '🥥',
    statKey: 'roundShieldHits',
    value: 1,
    maxStacks: 2,
  },
  {
    id: 'rapadura_queijo',
    name: 'Rapadura com Queijo',
    description: '-15% duração do stun ao levar golpe',
    cost: 95,
    icon: '🧀',
    statKey: 'stunReduction',
    value: 0.15,
    maxStacks: 3,
  },
  {
    id: 'gengibre_mel',
    name: 'Gengibre com Mel',
    description: '+15% ganho de barra de especial ao acertar',
    cost: 105,
    icon: '🍯',
    statKey: 'specialGainBonus',
    value: 0.15,
    maxStacks: 3,
  },
  {
    id: 'suco_beterraba',
    name: 'Suco de Beterraba',
    description: '+6% alcance dos braços',
    cost: 115,
    icon: '🧃',
    statKey: 'reachBonus',
    value: 0.06,
    maxStacks: 3,
  },
  {
    id: 'pimenta_malagueta',
    name: 'Pimenta Malagueta',
    description: '+1 dano em todos os socos, mas -5% velocidade',
    cost: 140,
    icon: '🌶️',
    statKey: 'spicyPower',
    value: 1,
    maxStacks: 1,
    penaltyStatKey: 'moveSpeedBonus',
    penaltyValue: -0.05,
    isRiskReward: true,
  },
  {
    id: 'bala_menta',
    name: 'Bala de Menta',
    description: '+20% janela e bônus de Counter Hit',
    cost: 100,
    icon: '🍬',
    statKey: 'counterHitBonus',
    value: 0.2,
    maxStacks: 2,
  },
];

export type PermanentUpgradeKey = keyof PermanentUpgrades;

export interface PermanentUpgradeDef {
  key: PermanentUpgradeKey;
  name: string;
  description: string;
  icon: string;
  maxLevel: number;
  /** Custo em `permanentCredits` por nível (índice 0 = nível 1). */
  costs: readonly number[];
}

export const PERMANENT_UPGRADES: readonly PermanentUpgradeDef[] = [
  {
    key: 'extraShopSlots',
    name: 'Prateleira Extra',
    description: '+1 item disponível na loja temporária (3 até 6)',
    icon: '🛒',
    maxLevel: 3,
    costs: [120, 240, 400],
  },
  {
    key: 'shopDiscountLevel',
    name: 'Cartão Fidelidade',
    description: '5% de desconto por nível na loja temporária',
    icon: '🏷️',
    maxLevel: 3,
    costs: [100, 220, 380],
  },
  {
    key: 'rerollUnlocked',
    name: 'Dado da Sorte (Reroll)',
    description: 'Libera botão para sortear novos itens na loja',
    icon: '🎲',
    maxLevel: 1,
    costs: [180],
  },
  {
    key: 'startingSpecialMeterLevel',
    name: 'Aquecimento Turbo',
    description: 'Comece lutas com 15% / 25% / 35% da barra de Especial',
    icon: '🔋',
    maxLevel: 3,
    costs: [140, 280, 460],
  },
  {
    key: 'creditConversionLevel',
    name: 'Câmbio de Campeão',
    description: 'Aumenta a conversão de pontos da run em créditos permanentes',
    icon: '💰',
    maxLevel: 3,
    costs: [120, 260, 420],
  },
  {
    key: 'secondChanceUnlocked',
    name: 'Segunda Chance',
    description: 'Libera 1 Continue por run em caso de derrota',
    icon: '❤️',
    maxLevel: 1,
    costs: [320],
  },
  {
    key: 'secondSpecialUnlocked',
    name: 'Segundo Especial',
    description: 'Upgrade lendário: desbloqueia 2º Golpe Especial na run',
    icon: '🌟',
    maxLevel: 1,
    costs: [650],
  },
];

export const STARTING_SPECIAL_METER_BY_LEVEL: readonly number[] = [0, 15, 25, 35];
export const CREDIT_CONVERSION_RATE_BY_LEVEL: readonly number[] = [0.2, 0.3, 0.4, 0.55];
export const DEFAULT_REROLL_COST = 45;
export const ROGUELITE_TOTAL_STAGES = 10;

export interface RogueliteStageConfig {
  stage: number;
  label: string;
  isBoss: boolean;
  baseDifficulty: CpuDifficulty;
  aiConfig: DifficultyConfig;
  cpuMods: Partial<FighterCombatMods>;
  cpuStartingSpecialMeter: number;
}

/**
 * Escalonamento progressivo de IA e buffs da CPU nas 10 fases do modo Rogue-Lite:
 * - Fases 1–2: Amador padrão
 * - Fases 3–5: Profissional com reação mais rápida e fuga melhor das cordas
 * - Fases 6–8: CPU agressiva com especiais + buffs equivalentes aos da loja (+10% vel., +15% especial)
 * - Fases 9–10 (Chefão): Modo Mestre com barra de especial acelerada e resistência a stun
 */
export function getRogueliteStageConfig(stage: number): RogueliteStageConfig {
  const s = Math.max(1, Math.min(ROGUELITE_TOTAL_STAGES, Math.floor(stage)));

  if (s <= 2) {
    return {
      stage: s,
      label: `FASE ${s} · AMADOR`,
      isBoss: false,
      baseDifficulty: 'amador',
      aiConfig: {
        reactionInterval: s === 1 ? 0.14 : 0.125,
        punchMinInterval: s === 1 ? 0.42 : 0.37,
        punchProbability: s === 1 ? 0.58 : 0.64,
        specialProbability: s === 1 ? 0.8 : 0.85,
        aimOffsetRangeY: s === 1 ? 8 : 6.5,
        aimDeadzoneY: 10,
        aimToleranceY: 20,
        preferredRangeMin: 92,
        preferredRangeMax: 134,
        retreatDurationMin: 0.28,
        retreatDurationMax: 0.44,
        escapeMargin: 68,
        escapeDuration: 0.34,
        dodgeChance: s === 1 ? 0.2 : 0.28,
        strafeFrequency: s === 1 ? 1.8 : 2.1,
      },
      cpuMods: {},
      cpuStartingSpecialMeter: 0,
    };
  }

  if (s <= 5) {
    const t = (s - 3) / 2; // 0..1
    return {
      stage: s,
      label: `FASE ${s} · PROFISSIONAL`,
      isBoss: false,
      baseDifficulty: 'profissional',
      aiConfig: {
        reactionInterval: 0.064 - t * 0.016,
        punchMinInterval: 0.21 - t * 0.04,
        punchProbability: 0.84 + t * 0.07,
        specialProbability: 0.95,
        aimOffsetRangeY: 3.5 - t * 1.2,
        aimDeadzoneY: 5.5 - t * 0.8,
        aimToleranceY: 16 - t * 1.0,
        preferredRangeMin: 76 - t * 3,
        preferredRangeMax: 106 - t * 4,
        retreatDurationMin: 0.18,
        retreatDurationMax: 0.29,
        escapeMargin: 88 + t * 6,
        escapeDuration: 0.42 + t * 0.04,
        dodgeChance: 0.55 + t * 0.11,
        strafeFrequency: 2.9 + t * 0.35,
      },
      cpuMods: {},
      cpuStartingSpecialMeter: 0,
    };
  }

  if (s <= 8) {
    const t = (s - 6) / 2; // 0..1
    return {
      stage: s,
      label: `FASE ${s} · ELITE TURBO`,
      isBoss: false,
      baseDifficulty: 'profissional',
      aiConfig: {
        reactionInterval: 0.044 - t * 0.006,
        punchMinInterval: 0.15 - t * 0.02,
        punchProbability: 0.92 + t * 0.03,
        specialProbability: 1.0,
        aimOffsetRangeY: 1.8 - t * 0.5,
        aimDeadzoneY: 4.2,
        aimToleranceY: 14,
        preferredRangeMin: 70,
        preferredRangeMax: 98,
        retreatDurationMin: 0.14,
        retreatDurationMax: 0.24,
        escapeMargin: 96,
        escapeDuration: 0.46,
        dodgeChance: 0.7 + t * 0.04,
        strafeFrequency: 3.45 + t * 0.25,
      },
      cpuMods: {
        moveSpeedMultiplier: 1.1,
        specialGainMultiplier: 1.15,
        punchCooldownMultiplier: 0.9,
      },
      cpuStartingSpecialMeter: 15,
    };
  }

  // Fases 9–10: Chefão / Modo Mestre
  const isFinal = s === ROGUELITE_TOTAL_STAGES;
  return {
    stage: s,
    label: isFinal ? `FASE ${s} · CHEFÃO FINAL` : `FASE ${s} · MESTRE`,
    isBoss: true,
    baseDifficulty: 'profissional',
    aiConfig: {
      reactionInterval: isFinal ? 0.028 : 0.032,
      punchMinInterval: isFinal ? 0.11 : 0.12,
      punchProbability: isFinal ? 0.98 : 0.96,
      specialProbability: 1.0,
      aimOffsetRangeY: isFinal ? 0.6 : 1.0,
      aimDeadzoneY: 3.2,
      aimToleranceY: 13,
      preferredRangeMin: 64,
      preferredRangeMax: 90,
      retreatDurationMin: 0.11,
      retreatDurationMax: 0.19,
      escapeMargin: 100,
      escapeDuration: 0.48,
      dodgeChance: isFinal ? 0.82 : 0.78,
      strafeFrequency: isFinal ? 4.1 : 3.85,
    },
    cpuMods: {
      moveSpeedMultiplier: isFinal ? 1.18 : 1.14,
      specialGainMultiplier: isFinal ? 1.35 : 1.25,
      stunDurationMultiplier: isFinal ? 0.72 : 0.78,
      punchCooldownMultiplier: 0.85,
      specialDamageBonus: isFinal ? 2 : 1,
      shieldHitsRemaining: isFinal ? 1 : 0,
    },
    cpuStartingSpecialMeter: isFinal ? 35 : 25,
  };
}

export function createRogueliteCpuController(stage: number): CpuControllerState {
  const cfg = getRogueliteStageConfig(stage);
  return createCpuController(cfg.baseDifficulty, cfg.aiConfig);
}

export interface RogueliteActiveRun {
  fighterId: string;
  /** Fase atual da run (1-based). */
  currentStage: number;
  /** Moeda temporária da loja nesta run. */
  runPoints: number;
  /** Total acumulado de pontos na run (base para conversão em créditos permanentes). */
  totalRunPointsEarned: number;
  /** Quantidade de stacks comprados por id de melhoria temporária. */
  tempUpgrades: Record<string, number>;
  secondChanceUsed: boolean;
  nemesisDefeatedCount: number;
  opponentsDefeated: string[];
  opponentQueue: string[];
  rerolledThisShop: boolean;
  currentShopOfferIds: string[];
}

export interface MatchPointsBreakdown {
  baseWinPoints: number;
  koBonus: number;
  scoreDiffBonus: number;
  specialFinishBonus: number;
  nemesisBonus: number;
  isNemesisMatch: boolean;
  totalPoints: number;
}

export interface RogueliteCombatModifiers {
  moveSpeedMultiplier: number;
  punchCooldownMultiplier: number;
  normalDamageBonus: number;
  specialDamageBonus: number;
  roundShieldHits: number;
  stunDurationMultiplier: number;
  specialGainMultiplier: number;
  reachMultiplier: number;
  counterHitBonusMultiplier: number;
  startingSpecialMeter: number;
  secondSpecialUnlocked: boolean;
}

export function getPermanentUpgradeLevel(
  upgrades: PermanentUpgrades,
  key: PermanentUpgradeKey
): number {
  const val = upgrades[key];
  return typeof val === 'boolean' ? (val ? 1 : 0) : val;
}

export function getPermanentUpgradeNextCost(
  upgrades: PermanentUpgrades,
  key: PermanentUpgradeKey
): number | null {
  const def = PERMANENT_UPGRADES.find((u) => u.key === key);
  if (!def) return null;
  const lvl = getPermanentUpgradeLevel(upgrades, key);
  if (lvl >= def.maxLevel) return null;
  return def.costs[lvl] ?? null;
}

export function getShopSlotCount(upgrades: PermanentUpgrades): number {
  return Math.max(3, Math.min(6, 3 + upgrades.extraShopSlots));
}

export function getShopDiscountRate(upgrades: PermanentUpgrades): number {
  return Math.max(0, Math.min(0.15, upgrades.shopDiscountLevel * 0.05));
}

export function getStartingSpecialMeter(upgrades: PermanentUpgrades): number {
  const idx = Math.max(
    0,
    Math.min(STARTING_SPECIAL_METER_BY_LEVEL.length - 1, upgrades.startingSpecialMeterLevel)
  );
  return STARTING_SPECIAL_METER_BY_LEVEL[idx];
}

export function getCreditConversionRate(upgrades: PermanentUpgrades): number {
  const idx = Math.max(
    0,
    Math.min(CREDIT_CONVERSION_RATE_BY_LEVEL.length - 1, upgrades.creditConversionLevel)
  );
  return CREDIT_CONVERSION_RATE_BY_LEVEL[idx];
}

export function buyPermanentUpgrade(
  fighterId: string,
  key: PermanentUpgradeKey
): { ok: boolean; cost: number; profile: FighterRogueliteProfile } {
  const profile = loadFighterRogueliteProfile(fighterId);
  const cost = getPermanentUpgradeNextCost(profile.permanentUpgrades, key);
  if (cost === null || profile.permanentCredits < cost) {
    return { ok: false, cost: cost ?? 0, profile };
  }

  profile.permanentCredits -= cost;
  const current = profile.permanentUpgrades[key];
  if (typeof current === 'boolean') {
    (profile.permanentUpgrades[key] as boolean) = true;
  } else {
    (profile.permanentUpgrades[key] as number) = current + 1;
  }
  saveFighterRogueliteProfile(profile);
  return { ok: true, cost, profile };
}

export function getTempUpgradeDef(id: string): TempUpgradeDef | undefined {
  return TEMP_UPGRADES.find((u) => u.id === id);
}

export function getEffectiveTempUpgradeCost(
  item: TempUpgradeDef,
  upgrades: PermanentUpgrades
): number {
  const discount = getShopDiscountRate(upgrades);
  return Math.max(10, Math.round(item.cost * (1 - discount)));
}

function shuffleIds(ids: readonly string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function rollShopOffers(
  run: RogueliteActiveRun,
  upgrades: PermanentUpgrades
): string[] {
  const slotCount = getShopSlotCount(upgrades);
  const eligible = TEMP_UPGRADES.filter(
    (item) => (run.tempUpgrades[item.id] ?? 0) < item.maxStacks
  ).map((item) => item.id);

  const picked = shuffleIds(eligible).slice(0, slotCount);
  run.currentShopOfferIds = picked;
  return picked;
}

export function createActiveRun(
  fighterId: string,
  playableRoster: readonly FighterProfile[],
  upgrades: PermanentUpgrades,
  allFighters?: readonly FighterProfile[]
): RogueliteActiveRun {
  const source = allFighters ?? playableRoster;
  const playerFighter =
    source.find((f) => f.id === fighterId) ?? playableRoster[0];

  const regularPool = playableRoster.filter(
    (f) => !f.secret && f.id !== fighterId && f.id !== 'sparring'
  );
  const nemesisCandidates = regularPool.filter((opp) =>
    playerFighter ? isNemesisMatchup(playerFighter, opp) : false
  );
  const guaranteedNemesis =
    nemesisCandidates.length > 0
      ? nemesisCandidates[Math.floor(Math.random() * nemesisCandidates.length)]
      : null;

  // Monta fila de 10 fases percorrendo o elenco (garantindo o Nêmesis nas fases 4–8 se existir)
  const others = shuffleIds(
    regularPool
      .filter((f) => !guaranteedNemesis || f.id !== guaranteedNemesis.id)
      .map((f) => f.id)
  );

  // Caso o elenco tenha menos de 10 oponentes, completa fases finais com chefes/oponentes extras
  const secretBossIds = source
    .filter((f) => f.secret && f.id !== fighterId)
    .map((f) => f.id);
  const queue: string[] = [];
  const targetWithoutNemesis = guaranteedNemesis
    ? ROGUELITE_TOTAL_STAGES - 1
    : ROGUELITE_TOTAL_STAGES;

  for (const id of others) {
    if (queue.length >= targetWithoutNemesis) break;
    queue.push(id);
  }
  for (const bossId of secretBossIds) {
    if (queue.length >= targetWithoutNemesis) break;
    queue.push(bossId);
  }
  let repeatIdx = 0;
  while (queue.length < targetWithoutNemesis && regularPool.length > 0) {
    queue.push(regularPool[repeatIdx % regularPool.length].id);
    repeatIdx += 1;
  }

  // Insere o Nêmesis garantido entre a fase 4 e a fase 8 (índices 3..7)
  if (guaranteedNemesis) {
    const minSlot = Math.min(3, queue.length);
    const maxSlot = Math.min(7, queue.length);
    const nemesisSlot = minSlot + Math.floor(Math.random() * (maxSlot - minSlot + 1));
    queue.splice(nemesisSlot, 0, guaranteedNemesis.id);
  }

  const run: RogueliteActiveRun = {
    fighterId,
    currentStage: 1,
    runPoints: 0,
    totalRunPointsEarned: 0,
    tempUpgrades: {},
    secondChanceUsed: false,
    nemesisDefeatedCount: 0,
    opponentsDefeated: [],
    opponentQueue: queue.slice(0, ROGUELITE_TOTAL_STAGES),
    rerolledThisShop: false,
    currentShopOfferIds: [],
  };
  rollShopOffers(run, upgrades);
  return run;
}

export function getCurrentRogueliteOpponent(
  run: RogueliteActiveRun,
  allFighters: readonly FighterProfile[]
): FighterProfile | null {
  const idx = run.currentStage - 1;
  if (idx < 0 || idx >= run.opponentQueue.length) return null;
  const oppId = run.opponentQueue[idx];
  return allFighters.find((f) => f.id === oppId) ?? null;
}

/**
 * Aplica os modificadores do jogador (com soft caps) e os buffs progressivos da CPU
 * ao `GameState` recém-criado para uma luta no modo Rogue-Lite.
 */
export function applyRogueliteMatchModifiers(
  state: GameState,
  run: RogueliteActiveRun,
  upgrades: PermanentUpgrades
): void {
  const playerMods = computeRogueliteCombatModifiers(run, upgrades);
  applyFighterCombatMods(
    state.fighters[0],
    {
      moveSpeedMultiplier: playerMods.moveSpeedMultiplier,
      punchCooldownMultiplier: playerMods.punchCooldownMultiplier,
      normalDamageBonus: playerMods.normalDamageBonus,
      specialDamageBonus: playerMods.specialDamageBonus,
      shieldHitsRemaining: playerMods.roundShieldHits,
      stunDurationMultiplier: playerMods.stunDurationMultiplier,
      specialGainMultiplier: playerMods.specialGainMultiplier,
      reachMultiplier: playerMods.reachMultiplier,
      counterHitBonusMultiplier: playerMods.counterHitBonusMultiplier,
      // Trava o 2º Especial no modo Rogue-Lite até comprar `secondSpecialUnlocked`
      lockSecondarySpecial: !upgrades.secondSpecialUnlocked,
    },
    playerMods.startingSpecialMeter
  );

  const stageCfg = getRogueliteStageConfig(run.currentStage);
  applyFighterCombatMods(state.fighters[1], stageCfg.cpuMods, stageCfg.cpuStartingSpecialMeter);
}

export function buyTempUpgrade(
  run: RogueliteActiveRun,
  upgradeId: string,
  upgrades: PermanentUpgrades
): { ok: boolean; cost: number } {
  const def = getTempUpgradeDef(upgradeId);
  if (!def) return { ok: false, cost: 0 };

  const currentStacks = run.tempUpgrades[upgradeId] ?? 0;
  if (currentStacks >= def.maxStacks) {
    return { ok: false, cost: 0 };
  }

  const cost = getEffectiveTempUpgradeCost(def, upgrades);
  if (run.runPoints < cost) {
    return { ok: false, cost };
  }

  run.runPoints -= cost;
  run.tempUpgrades[upgradeId] = currentStacks + 1;
  run.currentShopOfferIds = run.currentShopOfferIds.filter((id) => id !== upgradeId);
  return { ok: true, cost };
}

export function rerollShop(
  run: RogueliteActiveRun,
  upgrades: PermanentUpgrades,
  rerollCost = DEFAULT_REROLL_COST
): { ok: boolean; cost: number } {
  if (!upgrades.rerollUnlocked || run.runPoints < rerollCost) {
    return { ok: false, cost: rerollCost };
  }
  run.runPoints -= rerollCost;
  run.rerolledThisShop = true;
  rollShopOffers(run, upgrades);
  return { ok: true, cost: rerollCost };
}

/**
 * Verifica se há rivalidade configurada em qualquer direção (P1->P2 ou P2->P1) via `src/nemesis.ts`.
 */
export function isNemesisMatchup(
  playerFighter: FighterProfile,
  opponent: FighterProfile
): boolean {
  return (
    getNemesisReaction(playerFighter, opponent.id) !== null ||
    getNemesisReaction(opponent, playerFighter.id) !== null
  );
}

/**
 * Fórmula oficial de Pontos de Desempenho Pós-Luta no modo Rogue-Lite:
 * - Base por vitória: 100 + (20 * currentStage)
 * - Bônus K.O. (100 pts): +80
 * - Bônus Diferença de Placar: Math.max(0, playerScore - cpuScore) * 3
 * - Bônus Finalizar com Especial: +100
 * - Bônus Vencer Nêmesis: +120
 */
export function calculateRogueliteMatchPoints(params: {
  currentStage: number;
  playerScore: number;
  cpuScore: number;
  wasKo: boolean;
  finishedWithSpecial: boolean;
  playerFighter: FighterProfile;
  opponent: FighterProfile;
}): MatchPointsBreakdown {
  const baseWinPoints = 100 + 20 * Math.max(1, params.currentStage);
  const koBonus = params.wasKo || params.playerScore >= 100 ? 80 : 0;
  const scoreDiffBonus = Math.max(0, params.playerScore - params.cpuScore) * 3;
  const specialFinishBonus = params.finishedWithSpecial ? 100 : 0;
  const isNemesisMatch = isNemesisMatchup(params.playerFighter, params.opponent);
  const nemesisBonus = isNemesisMatch ? 120 : 0;

  return {
    baseWinPoints,
    koBonus,
    scoreDiffBonus,
    specialFinishBonus,
    nemesisBonus,
    isNemesisMatch,
    totalPoints: baseWinPoints + koBonus + scoreDiffBonus + specialFinishBonus + nemesisBonus,
  };
}

/**
 * Registra vitória em uma fase da run Rogue-Lite, soma os pontos detalhados em `runPoints`,
 * contabiliza Nêmesis derrotado e prepara a próxima fase/loja.
 */
export function recordRogueliteVictory(
  run: RogueliteActiveRun,
  upgrades: PermanentUpgrades,
  params: {
    playerFighter: FighterProfile;
    opponent: FighterProfile;
    playerScore: number;
    cpuScore: number;
    wasKo: boolean;
    finishedWithSpecial: boolean;
  }
): MatchPointsBreakdown {
  const breakdown = calculateRogueliteMatchPoints({
    currentStage: run.currentStage,
    playerScore: params.playerScore,
    cpuScore: params.cpuScore,
    wasKo: params.wasKo,
    finishedWithSpecial: params.finishedWithSpecial,
    playerFighter: params.playerFighter,
    opponent: params.opponent,
  });

  run.runPoints += breakdown.totalPoints;
  run.totalRunPointsEarned += breakdown.totalPoints;
  run.opponentsDefeated.push(params.opponent.id);
  if (breakdown.isNemesisMatch) {
    run.nemesisDefeatedCount += 1;
  }
  run.currentStage += 1;
  run.rerolledThisShop = false;
  rollShopOffers(run, upgrades);
  return breakdown;
}

/**
 * Encerra a run atual (vitória total, derrota sem Continue ou abandono),
 * converte parte dos pontos da run em `permanentCredits` e salva no perfil do personagem.
 * O chamador deve limpar `activeRun = null` após invocar esta função.
 */
export function finalizeRogueliteRun(
  run: RogueliteActiveRun,
  completedRun: boolean
): { creditsEarned: number; profile: FighterRogueliteProfile } {
  const profile = loadFighterRogueliteProfile(run.fighterId);
  const rate = getCreditConversionRate(profile.permanentUpgrades);
  const baseCredits = Math.floor(run.totalRunPointsEarned * rate);
  const completionBonus = completedRun ? 150 : 0;
  const creditsEarned = Math.max(0, baseCredits + completionBonus);

  profile.permanentCredits += creditsEarned;
  const reachedStage = completedRun ? run.opponentsDefeated.length : Math.max(0, run.currentStage - 1);
  if (reachedStage > profile.bestStage) {
    profile.bestStage = reachedStage;
  }
  if (completedRun) {
    profile.runsCompleted += 1;
  }

  saveFighterRogueliteProfile(profile);
  return { creditsEarned, profile };
}

/**
 * Consolida todos os buffs temporários e upgrades permanentes em modificadores prontos para o motor de física.
 */
export function computeRogueliteCombatModifiers(
  run: RogueliteActiveRun | null,
  upgrades: PermanentUpgrades
): RogueliteCombatModifiers {
  let moveSpeedBonus = 0;
  let punchSpeedBonus = 0;
  let normalDamageBonus = 0;
  let specialDamageBonus = 0;
  let roundShieldHits = 0;
  let stunReduction = 0;
  let specialGainBonus = 0;
  let reachBonus = 0;
  let counterHitBonus = 0;

  if (run) {
    for (const [id, rawStacks] of Object.entries(run.tempUpgrades)) {
      const def = getTempUpgradeDef(id);
      if (!def || rawStacks <= 0) continue;
      const stacks = Math.min(def.maxStacks, rawStacks);

      switch (def.statKey) {
        case 'moveSpeedBonus':
          moveSpeedBonus += def.value * stacks;
          break;
        case 'punchSpeedBonus':
          punchSpeedBonus += def.value * stacks;
          break;
        case 'normalDamageBonus':
          normalDamageBonus += def.value * stacks;
          break;
        case 'specialDamageBonus':
          specialDamageBonus += def.value * stacks;
          break;
        case 'roundShieldHits':
          roundShieldHits += def.value * stacks;
          break;
        case 'stunReduction':
          stunReduction += def.value * stacks;
          break;
        case 'specialGainBonus':
          specialGainBonus += def.value * stacks;
          break;
        case 'reachBonus':
          reachBonus += def.value * stacks;
          break;
        case 'spicyPower':
          // Pimenta Malagueta: +1 dano em todos os socos (normais e especial)
          normalDamageBonus += def.value * stacks;
          specialDamageBonus += def.value * stacks;
          break;
        case 'counterHitBonus':
          counterHitBonus += def.value * stacks;
          break;
      }

      if (def.penaltyStatKey === 'moveSpeedBonus' && def.penaltyValue) {
        moveSpeedBonus += def.penaltyValue * stacks;
      }
    }
  }

  return {
    // Soft cap de velocidade: máximo +32% (1.32) para manter jogabilidade justa
    moveSpeedMultiplier: Math.max(0.75, Math.min(1.32, 1 + moveSpeedBonus)),
    // Soft cap de cooldown: máximo -35% (0.65)
    punchCooldownMultiplier: Math.max(0.65, 1 - punchSpeedBonus),
    normalDamageBonus,
    specialDamageBonus,
    roundShieldHits,
    stunDurationMultiplier: Math.max(0.55, 1 - stunReduction),
    specialGainMultiplier: 1 + specialGainBonus,
    reachMultiplier: 1 + reachBonus,
    counterHitBonusMultiplier: 1 + counterHitBonus,
    startingSpecialMeter: getStartingSpecialMeter(upgrades),
    secondSpecialUnlocked: upgrades.secondSpecialUnlocked,
  };
}
