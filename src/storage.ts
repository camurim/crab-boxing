export const ROGUELITE_STORAGE_KEY = 'crab_boxing_roguelite_v1';

export interface PermanentUpgrades {
  /** 0 a 3 — começa com 3 itens na loja temporária, podendo chegar a 6. */
  extraShopSlots: number;
  /** Upgrade permanente mais caro — desbloqueia um segundo Golpe Especial na run. */
  secondSpecialUnlocked: boolean;
  /** 0 a 3 — 5% de desconto por nível nos itens da loja temporária. */
  shopDiscountLevel: number;
  /** Libera o botão de sortear novos itens (reroll) na loja entre lutas. */
  rerollUnlocked: boolean;
  /** 0 a 3 — começa cada luta com 0%, 15%, 25% ou 35% da barra de Especial. */
  startingSpecialMeterLevel: number;
  /** 0 a 3 — melhora a conversão de pontos da run em créditos permanentes ao encerrar. */
  creditConversionLevel: number;
  /** Libera 1 Continue ("Segunda Chance") por run em caso de derrota. */
  secondChanceUnlocked: boolean;
}

export interface FighterRogueliteProfile {
  fighterId: string;
  permanentCredits: number;
  bestStage: number;
  runsCompleted: number;
  permanentUpgrades: PermanentUpgrades;
}

export interface RogueliteStorageRoot {
  version: 1;
  profiles: Record<string, FighterRogueliteProfile>;
}

export function createDefaultPermanentUpgrades(): PermanentUpgrades {
  return {
    extraShopSlots: 0,
    secondSpecialUnlocked: false,
    shopDiscountLevel: 0,
    rerollUnlocked: false,
    startingSpecialMeterLevel: 0,
    creditConversionLevel: 0,
    secondChanceUnlocked: false,
  };
}

export function createDefaultFighterRogueliteProfile(fighterId: string): FighterRogueliteProfile {
  return {
    fighterId,
    permanentCredits: 0,
    bestStage: 0,
    runsCompleted: 0,
    permanentUpgrades: createDefaultPermanentUpgrades(),
  };
}

function clampInt(raw: unknown, min: number, max: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

function sanitizePermanentUpgrades(raw: unknown): PermanentUpgrades {
  const defaults = createDefaultPermanentUpgrades();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  return {
    extraShopSlots: clampInt(obj.extraShopSlots, 0, 3, 0),
    secondSpecialUnlocked: Boolean(obj.secondSpecialUnlocked),
    shopDiscountLevel: clampInt(obj.shopDiscountLevel, 0, 3, 0),
    rerollUnlocked: Boolean(obj.rerollUnlocked),
    startingSpecialMeterLevel: clampInt(obj.startingSpecialMeterLevel, 0, 3, 0),
    creditConversionLevel: clampInt(obj.creditConversionLevel, 0, 3, 0),
    secondChanceUnlocked: Boolean(obj.secondChanceUnlocked),
  };
}

function sanitizeProfile(fighterId: string, raw: unknown): FighterRogueliteProfile {
  const defaults = createDefaultFighterRogueliteProfile(fighterId);
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  return {
    fighterId,
    permanentCredits: clampInt(obj.permanentCredits, 0, 9999999, 0),
    bestStage: clampInt(obj.bestStage, 0, 999, 0),
    runsCompleted: clampInt(obj.runsCompleted, 0, 99999, 0),
    permanentUpgrades: sanitizePermanentUpgrades(obj.permanentUpgrades),
  };
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ambientes sem localStorage (ou modo privado restrito)
  }
  return null;
}

export function loadRogueliteStorage(): RogueliteStorageRoot {
  const empty: RogueliteStorageRoot = { version: 1, profiles: {} };
  const storage = getSafeLocalStorage();
  if (!storage) return empty;

  try {
    const rawText = storage.getItem(ROGUELITE_STORAGE_KEY);
    if (!rawText) return empty;
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return empty;

    const root = parsed as Record<string, unknown>;
    const rawProfiles =
      root.profiles && typeof root.profiles === 'object' && !Array.isArray(root.profiles)
        ? (root.profiles as Record<string, unknown>)
        : {};

    const profiles: Record<string, FighterRogueliteProfile> = {};
    for (const [fighterId, rawProfile] of Object.entries(rawProfiles)) {
      if (fighterId.trim()) {
        profiles[fighterId] = sanitizeProfile(fighterId, rawProfile);
      }
    }
    return { version: 1, profiles };
  } catch {
    return empty;
  }
}

export function saveRogueliteStorage(data: RogueliteStorageRoot): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(ROGUELITE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignora falha de cota ou bloqueio do localStorage
  }
}

export function loadFighterRogueliteProfile(fighterId: string): FighterRogueliteProfile {
  const root = loadRogueliteStorage();
  return root.profiles[fighterId] ?? createDefaultFighterRogueliteProfile(fighterId);
}

export function saveFighterRogueliteProfile(profile: FighterRogueliteProfile): void {
  const root = loadRogueliteStorage();
  root.profiles[profile.fighterId] = sanitizeProfile(profile.fighterId, profile);
  saveRogueliteStorage(root);
}

export function resetFighterRogueliteProfile(fighterId: string): FighterRogueliteProfile {
  const fresh = createDefaultFighterRogueliteProfile(fighterId);
  saveFighterRogueliteProfile(fresh);
  return fresh;
}
