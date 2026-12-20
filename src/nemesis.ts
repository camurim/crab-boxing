import { DEFAULT_WIN_QUOTES, type FighterProfile } from './physics';

export type NemesisIntroReaction = 'fear' | 'disdain' | 'secret_crush' | 'anger' | 'sweat';

export interface NemesisReactionConfig {
  introReaction?: NemesisIntroReaction;
  introDuration?: number;
  introTag?: string;
  winQuotes?: string[];
  loseQuotes?: string[];
}

export type NemesisReactionsMap = Record<string, NemesisReactionConfig>;

export const VALID_NEMESIS_INTRO_REACTIONS: ReadonlySet<string> = new Set<NemesisIntroReaction>([
  'fear',
  'disdain',
  'secret_crush',
  'anger',
  'sweat',
]);

function isOptionalString(v: unknown): boolean {
  return v === undefined || typeof v === 'string';
}

function isOptionalStringArray(v: unknown): boolean {
  return v === undefined || (Array.isArray(v) && v.every((item) => typeof item === 'string'));
}

export function isValidNemesisReactions(raw: unknown): boolean {
  if (raw === undefined) return true;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;

  for (const val of Object.values(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
    const cfg = val as Record<string, unknown>;
    if (
      cfg.introReaction !== undefined &&
      (typeof cfg.introReaction !== 'string' ||
        !VALID_NEMESIS_INTRO_REACTIONS.has(cfg.introReaction))
    ) {
      return false;
    }
    if (
      cfg.introDuration !== undefined &&
      (typeof cfg.introDuration !== 'number' || cfg.introDuration < 0)
    ) {
      return false;
    }
    if (!isOptionalString(cfg.introTag)) return false;
    if (!isOptionalStringArray(cfg.winQuotes)) return false;
    if (!isOptionalStringArray(cfg.loseQuotes)) return false;
  }
  return true;
}

/**
 * Retorna a configuração modular de rivalidade/reação de `fighter` contra `opponentId`
 * (ou `null` caso não exista uma rixa configurada).
 */
export function getNemesisReaction(
  fighter: FighterProfile | undefined,
  opponentId?: string
): NemesisReactionConfig | null {
  if (!fighter || !opponentId) return null;
  const reactions = fighter.nemesisReactions;
  if (!reactions) return null;
  return reactions[opponentId] ?? null;
}

function pickRandomQuote(quotes: readonly string[]): string {
  return quotes[Math.floor(Math.random() * quotes.length)] ?? DEFAULT_WIN_QUOTES[0];
}

export function hasNemesisWinQuote(
  winner: FighterProfile,
  loser?: FighterProfile
): boolean {
  if (!loser) return false;
  const reaction = getNemesisReaction(winner, loser.id);
  if (reaction?.winQuotes && reaction.winQuotes.length > 0) {
    return true;
  }
  return Boolean(
    winner.nemesisId === loser.id &&
      winner.nemesisWinQuotes &&
      winner.nemesisWinQuotes.length > 0
  );
}

/**
 * Sorteia a frase de vitória considerando a rivalidade entre `winner` e `loser`:
 * 1. `winner.nemesisReactions[loser.id].winQuotes` (sistema modular prioritário)
 * 2. `winner.nemesisWinQuotes` quando `winner.nemesisId === loser.id` (compatibilidade legada)
 * 3. `winner.winQuotes`
 * 4. `DEFAULT_WIN_QUOTES`
 */
export function getMatchupWinQuote(
  winner: FighterProfile,
  loser?: FighterProfile
): string {
  if (loser) {
    const reaction = getNemesisReaction(winner, loser.id);
    if (reaction?.winQuotes && reaction.winQuotes.length > 0) {
      return pickRandomQuote(reaction.winQuotes);
    }
    if (
      winner.nemesisId === loser.id &&
      winner.nemesisWinQuotes &&
      winner.nemesisWinQuotes.length > 0
    ) {
      return pickRandomQuote(winner.nemesisWinQuotes);
    }
  }

  if (winner.winQuotes && winner.winQuotes.length > 0) {
    return pickRandomQuote(winner.winQuotes);
  }
  return pickRandomQuote(DEFAULT_WIN_QUOTES);
}

/**
 * Retorna uma frase específica de derrota de `loser` contra `winner` (se configurada em `nemesisReactions`),
 * ou `null` caso não haja reação de derrota específica.
 */
export function getMatchupLoseQuote(
  loser: FighterProfile,
  winner?: FighterProfile
): string | null {
  if (!winner) return null;
  const reaction = getNemesisReaction(loser, winner.id);
  if (reaction?.loseQuotes && reaction.loseQuotes.length > 0) {
    return pickRandomQuote(reaction.loseQuotes);
  }
  return null;
}
