import type { MatchPointsBreakdown } from './roguelite';
import { getNemesisReaction, type NemesisIntroReaction, type NemesisReactionsMap } from './nemesis';

export const WORLD_WIDTH = 800;
export const WORLD_HEIGHT = 560;
export const HUD_HEIGHT = 76;

export const RING = {
  left: 56,
  top: 96,
  right: 744,
  bottom: 528,
  width: 688,
  height: 432,
} as const;

export const MATCH_DURATION_SECONDS = 120;
export const KO_SCORE = 100;

export const FIGHTER_CONSTANTS = {
  moveSpeed: 245,
  torsoRadiusX: 32,
  torsoRadiusY: 32,
  headRadius: 32,
  headOffsetX: 0,
  noseOffsetX: 34,
  noseHitboxRadius: 10,
  shoulderOffsetY: 27,
  gloveRadius: 12,
  guardGloveOffsetX: 38,
  guardGloveOffsetY: 27,
  shortPunchThreshold: 106,
  shortPunchReach: 70,
  longPunchReach: 104,
  specialPunchReach: 132,
  shortPunchDuration: 0.21,
  longPunchDuration: 0.27,
  specialPunchDuration: 0.56,
  specialFreezeDuration: 0.45,
  punchCooldown: 0.08,
  stunDuration: 0.25,
  specialStunDuration: 0.42,
  counterStunDuration: 1.2,
  counterHitFreezeDuration: 0.08,
  shortKnockbackSpeed: 390,
  longKnockbackSpeed: 260,
  specialKnockbackSpeed: 540,
  roarHeavyKnockbackSpeed: 780,
  blockPushSpeed: 110,
  knockbackDecay: 11.5,
  ropeMarginX: 36,
  ropeMarginY: 40,
  specialGainLightHit: 12,
  specialGainHeavyHit: 20,
  specialGainTakenHit: 10,
  counterSpecialGainBonus: 15,
} as const;

export type ArmSide = 'top' | 'bottom';
export type PunchKind = 'short' | 'long' | 'special';
export type Facing = 1 | -1;
export type MatchStatus = 'playing' | 'paused' | 'ko' | 'timeup';
export type ArmType = 'sleeve' | 'muscular' | 'hairy' | 'classic' | 'classic_monochrome';
export type HeadPlaceholder = 'mustache' | 'headband' | 'wild_beard' | 'classic';
export type SpecialEffectType =
  | 'trickster'
  | 'roar_heavy'
  | 'fireball'
  | 'dash_retreat'
  | 'holy_beam'
  | 'coin_shower'
  | 'drumstick_melody'
  | 'grau_blood_strike'
  | 'ritalina_focus_rush'
  | 'camera_flash_punch'
  | 'aura_67_chaos'
  | 'tidal_wave'
  | 'crab_stealth'
  | 'atari_glitch'
  | 'atari_ping_pong'
  | 'comeback_uppercut'
  | 'gavel_slam'
  | 'crimson_vortex'
  | 'classic_burst';

export interface SpecialConfig {
  name: string;
  effectType: SpecialEffectType;
  color: string;
  damagePoints: number;
}

export const DEFAULT_SPECIAL_CONFIG: SpecialConfig = {
  name: 'Super Soco Arcade',
  effectType: 'classic_burst',
  color: '#38BDF8',
  damagePoints: 8,
};

export const DEFAULT_WIN_QUOTES: readonly string[] = [
  'Vitória merecida no ringue!',
  'Quem manda nos punhos aqui sou eu!',
  'Volte quando treinar mais um pouco!',
];

export interface VisualStyle {
  skinColor: string;
  hairColor: string;
  headPlaceholder: HeadPlaceholder;
  armType: ArmType;
  armColor: string;
  gloveColor: string;
  wristbandColor: string;
  armScale: number;
}

export interface MapCoords {
  /** Posição horizontal normalizada (0.0 a 1.0) sobre a imagem world_map.jpeg */
  x: number;
  /** Posição vertical normalizada (0.0 a 1.0) sobre a imagem world_map.jpeg */
  y: number;
}

export interface FighterStats {
  reachMultiplier?: number;
  speedMultiplier?: number;
  specialGainMultiplier?: number;
}

export interface FighterProfile {
  id: string;
  name: string;
  tagline?: string;
  nickname?: string;
  styleTag?: string;
  secret?: boolean;
  nemesisId?: string;
  konamiUnlock?: boolean;
  piBackdoorUnlock?: boolean;
  unlockable?: boolean;
  countryName?: string;
  mapCoords?: MapCoords;
  headNormal?: string;
  headHit?: string;
  headSelect?: string;
  headHud?: string;
  headWin?: string;
  headLose?: string;
  armSprite?: string;
  winQuotes?: string[];
  nemesisWinQuotes?: string[];
  nemesisReactions?: NemesisReactionsMap;
  visualStyle: VisualStyle;
  stats?: FighterStats;
  special: SpecialConfig;
  secondarySpecial?: SpecialConfig;
}

export function getFighterStats(profile: FighterProfile): Required<FighterStats> {
  return {
    reachMultiplier: profile.stats?.reachMultiplier ?? 1.0,
    speedMultiplier: profile.stats?.speedMultiplier ?? 1.0,
    specialGainMultiplier: profile.stats?.specialGainMultiplier ?? 1.0,
  };
}

export function getFighterWinQuotes(
  profile: FighterProfile,
  opponentId?: string
): readonly string[] {
  if (
    opponentId &&
    profile.nemesisId === opponentId &&
    profile.nemesisWinQuotes &&
    profile.nemesisWinQuotes.length > 0
  ) {
    return profile.nemesisWinQuotes;
  }
  if (profile.winQuotes && profile.winQuotes.length > 0) {
    return profile.winQuotes;
  }
  return DEFAULT_WIN_QUOTES;
}

export function getPlayableFighters(
  profiles: readonly FighterProfile[],
  includeKonamiUnlocked = false,
  includePiBackdoorUnlocked = false
): FighterProfile[] {
  return profiles.filter(
    (f) =>
      !f.secret &&
      (includeKonamiUnlocked || !f.konamiUnlock) &&
      (includePiBackdoorUnlocked || !f.piBackdoorUnlock)
  );
}

export function getSecretBosses(profiles: readonly FighterProfile[]): FighterProfile[] {
  return profiles.filter((f) => Boolean(f.secret));
}

export const DEFAULT_FIGHTER_PROFILES: readonly FighterProfile[] = [
  {
    id: 'bigode',
    name: 'Bigode',
    tagline: 'Clássico',
    countryName: 'Bigodestão',
    mapCoords: { x: 0.18, y: 0.34 },
    headNormal: 'heads/bigode_topdown.png',
    headHit: 'heads/bigode_hit.png',
    headSelect: 'heads/bigode_select.png',
    headHud: 'heads/bigode_hud.png',
    headWin: 'heads/bigode_win.png',
    headLose: 'heads/bigode_lose.png',
    winQuotes: [
      'O bigode impõe respeito no ringue!',
      'Na malandragem e na técnica, ninguém me pega!',
      'Achou que ia escapar do Soco da Vigarice?',
    ],
    nemesisReactions: {
      cadu: {
        introReaction: 'fear',
        introDuration: 2.2,
        introTag: 'AI, PALHAÇO NÃO!',
        winQuotes: [
          'Ufa... acabou o pesadelo! Tira esse nariz de perto de mim!',
          'Nem olhei pra maquiagem e ainda venci!',
        ],
        loseQuotes: ['Socorro! Alguém tira esse palhaço daqui!!'],
      },
    },
    visualStyle: {
      skinColor: '#e0a97d',
      hairColor: '#94a3b8',
      headPlaceholder: 'mustache',
      armType: 'sleeve',
      armColor: '#64748b',
      gloveColor: '#e63946',
      wristbandColor: '#f8fafc',
      armScale: 1.0,
    },
    special: {
      name: 'Soco da Vigarice',
      effectType: 'trickster',
      color: '#FFD700',
      damagePoints: 8,
    },
  },
  {
    id: 'tete',
    name: 'Teté',
    tagline: 'Marombado',
    countryName: 'Bombalândia',
    mapCoords: { x: 0.39, y: 0.49 },
    headNormal: 'heads/tete_topdown.png',
    headHit: 'heads/tete_hit.png',
    headSelect: 'heads/tete_select.png',
    headHud: 'heads/tete_hud.png',
    headWin: 'heads/tete_win.png',
    headLose: 'heads/tete_lose.png',
    armSprite: 'arms/tete_arm.png',
    winQuotes: [
      'Puro suco e disciplina! Tá pago!',
      'Nem suou o bíceps hoje!',
      'Treina mais pesado antes de subir no meu ringue!',
    ],
    visualStyle: {
      skinColor: '#c68652',
      hairColor: '#2b1d14',
      headPlaceholder: 'headband',
      armType: 'muscular',
      armColor: '#c68652',
      gloveColor: '#facc15',
      wristbandColor: '#ffffff',
      armScale: 1.25,
    },
    special: {
      name: 'Soco Anabolizado',
      effectType: 'roar_heavy',
      color: '#FF3B30',
      damagePoints: 10,
    },
  },
  {
    id: 'momo',
    name: 'Momó',
    tagline: 'Peludo',
    countryName: 'Deserto do Mormaço',
    mapCoords: { x: 0.79, y: 0.34 },
    headNormal: 'heads/momo_topdown.png',
    headHit: 'heads/momo_hit.png',
    headSelect: 'heads/momo_select.png',
    headHud: 'heads/momo_hud.png',
    headWin: 'heads/momo_win.png',
    headLose: 'heads/momo_lose.png',
    winQuotes: [
      'Sente o calor dessa patada!',
      'Hoje o bicho pegou pro seu lado!',
      'O urso acordou com fogo nas luvas!',
    ],
    nemesisReactions: {
      murim: {
        introReaction: 'secret_crush',
        introDuration: 2.4,
        introTag: 'NÃO É NADA...',
        winQuotes: [
          'E-ei, não me entenda mal! Foi só uma luta!',
          'Fiquei sem graça... quer dizer, que nocaute fácil!',
        ],
      },
    },
    visualStyle: {
      skinColor: '#f1c9a5',
      hairColor: '#5c3a21',
      headPlaceholder: 'wild_beard',
      armType: 'hairy',
      armColor: '#f1c9a5',
      gloveColor: '#2563eb',
      wristbandColor: '#e2e8f0',
      armScale: 1.1,
    },
    special: {
      name: 'Soco Bola de Fogo',
      effectType: 'fireball',
      color: '#FF9500',
      damagePoints: 9,
    },
  },
  {
    id: 'nando',
    name: 'Nando',
    tagline: 'Chefe',
    countryName: 'Holly Land',
    mapCoords: { x: 0.58, y: 0.36 },
    headNormal: 'heads/nando_topdown.png',
    headHit: 'heads/nando_hit.png',
    headSelect: 'heads/nando_select.png',
    headHud: 'heads/nando_hud.png',
    headWin: 'heads/nando_win.png',
    headLose: 'heads/nando_lose.png',
    winQuotes: [
      'Vitória abençoada! Pode pedir bênção!',
      'A justiça dos punhos prevaleceu!',
      'Na minha equipe, disciplina sempre vence!',
    ],
    visualStyle: {
      skinColor: '#f1c9a5',
      hairColor: '#334155',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#1e293b',
      gloveColor: '#9333ea',
      wristbandColor: '#f8fafc',
      armScale: 1.05,
    },
    special: {
      name: 'Soco Sagrado',
      effectType: 'holy_beam',
      color: '#5AC8FA',
      damagePoints: 9,
    },
  },
  {
    id: 'murim',
    name: 'Murim',
    tagline: 'Monstro',
    countryName: 'Marapongalândia',
    mapCoords: { x: 0.2, y: 0.72 },
    headNormal: 'heads/murim_topdown.png',
    headHit: 'heads/murim_hit.png',
    headSelect: 'heads/murim_select.png',
    headHud: 'heads/murim_hud.png',
    headWin: 'heads/murim_win.png',
    headLose: 'heads/murim_lose.png',
    winQuotes: [
      'Fácil demais! Já vou voltar pra casa!',
      'Bateu, levou e nem viu da onde veio!',
      'Monstro no ringue, veloz na saída!',
    ],
    visualStyle: {
      skinColor: '#e4a882',
      hairColor: '#3f3c3a',
      headPlaceholder: 'wild_beard',
      armType: 'muscular',
      armColor: '#e4a882',
      gloveColor: '#f97316',
      wristbandColor: '#1e293b',
      armScale: 1.38,
    },
    special: {
      name: 'Soco da Fuga pra Casa',
      effectType: 'dash_retreat',
      color: '#34C759',
      damagePoints: 9,
    },
  },
  {
    id: 'papai',
    name: 'Papai',
    tagline: 'Gambiarra',
    countryName: 'Condado da Caucaia',
    mapCoords: { x: 0.56, y: 0.68 },
    headNormal: 'heads/papai_topdown.png',
    headHit: 'heads/papai_hit.png',
    headSelect: 'heads/papai_select.png',
    headHud: 'heads/papai_hud.png',
    headWin: 'heads/papai_win.png',
    headLose: 'heads/papai_lose.png',
    winQuotes: [
      'Na base da gambiarra e da experiência, ninguém segura!',
      'Improviso de mestre vale mais que força bruta!',
      'Respeite o decano do ringue!',
    ],
    visualStyle: {
      skinColor: '#e2a884',
      hairColor: '#e2e8f0',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#0f766e',
      gloveColor: '#06b6d4',
      wristbandColor: '#94a3b8',
      armScale: 0.86,
    },
    special: {
      name: 'Soco da Gambiarra',
      effectType: 'trickster',
      color: '#06B6D4',
      damagePoints: 9,
    },
  },
  {
    id: 'juju',
    name: 'Juju',
    tagline: 'Riqueza',
    countryName: 'Ducado Chique',
    mapCoords: { x: 0.8, y: 0.62 },
    headNormal: 'heads/juju_topdown.png',
    headHit: 'heads/juju_hit.png',
    headSelect: 'heads/juju_select.png',
    headHud: 'heads/juju_hud.png',
    headWin: 'heads/juju_win.png',
    headLose: 'heads/juju_lose.png',
    winQuotes: [
      'Curvem-se diante da realeza do ringue!',
      'A coroa continua intacta e o bolso cheio!',
      'Elegância, brilho e uma chuva de ouro!',
    ],
    nemesisReactions: {
      cadu: {
        introReaction: 'disdain',
        introDuration: 2.2,
        introTag: 'QUE POBREZA...',
        winQuotes: [
          'Que odor de pobreza no ringue... Alguém traga álcool em gel!',
          'Volte pro seu picadeiro de lona furada, plebeu!',
          'Ganhar de você nem paga o conserto da minha luva.',
        ],
      },
    },
    visualStyle: {
      skinColor: '#f0be97',
      hairColor: '#7a5a3a',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#f8fafc',
      gloveColor: '#ec4899',
      wristbandColor: '#ffd700',
      armScale: 0.85,
    },
    special: {
      name: 'Soco da Riqueza',
      effectType: 'coin_shower',
      color: '#FFD700',
      damagePoints: 9,
    },
  },
  {
    id: 'denilson',
    name: 'Denilson',
    tagline: 'Peso Pesado / Baterista',
    secret: false,
    countryName: 'Holly Land',
    mapCoords: { x: 0.6, y: 0.38 },
    headNormal: 'heads/denilson_topdown.png',
    headHit: 'heads/denilson_hit.png',
    headSelect: 'heads/denilson_select.png',
    headHud: 'heads/denilson_hud.png',
    headWin: 'heads/denilson_win.png',
    headLose: 'heads/denilson_lose.png',
    winQuotes: [
      'No ritmo da batida, ninguém fica de pé!',
      'Mão pesada de quem segura baqueta todo domingo!',
      'Solo de bateria direto no seu nariz!',
    ],
    visualStyle: {
      skinColor: '#e6ac86',
      hairColor: '#2d241e',
      headPlaceholder: 'classic',
      armType: 'muscular',
      armColor: '#e6ac86',
      gloveColor: '#2563EB',
      wristbandColor: '#1A1A1A',
      armScale: 1.22,
    },
    special: {
      name: 'Soco das Baquetas',
      effectType: 'drumstick_melody',
      color: '#38BDF8',
      damagePoints: 10,
    },
  },
  {
    id: 'xiney',
    name: 'Xiney',
    tagline: 'O Carcará Sanguinolento',
    nickname: 'O Carcará Sanguinolento',
    styleTag: 'Moto / Carcará Sanguinolento',
    secret: false,
    countryName: 'Vish!',
    mapCoords: { x: 0.31, y: 0.72 },
    headNormal: 'heads/xiney_topdown.png',
    headHit: 'heads/xiney_hit.png',
    headSelect: 'heads/xiney_select.png',
    headHud: 'heads/xiney_hud.png',
    headWin: 'heads/xiney_win.png',
    headLose: 'heads/xiney_lose.png',
    winQuotes: [
      '...',
      'No grau, sem dó, só hemoglobina!',
      'Carcará não perdoa. Próximo!',
    ],
    visualStyle: {
      skinColor: '#C9824B',
      hairColor: '#1C1512',
      headPlaceholder: 'classic',
      armType: 'muscular',
      armColor: '#C9824B',
      gloveColor: '#B91C1C',
      wristbandColor: '#111111',
      armScale: 1.12,
    },
    special: {
      name: 'Soco do Grau',
      effectType: 'grau_blood_strike',
      color: '#DC2626',
      damagePoints: 10,
    },
  },
  {
    id: 'gabiru',
    name: 'Gabiru',
    tagline: 'O Esquecido',
    nickname: 'O Esquecido',
    styleTag: 'O Esquecido / TDAH Turbo',
    secret: false,
    countryName: 'A Pequena Aldeia',
    mapCoords: { x: 0.64, y: 0.77 },
    headNormal: 'heads/gabiru_topdown.png',
    headHit: 'heads/gabiru_hit.png',
    headSelect: 'heads/gabiru_select.png',
    headHud: 'heads/gabiru_hud.png',
    headWin: 'heads/gabiru_win.png',
    headLose: 'heads/gabiru_lose.png',
    winQuotes: [
      'Ué... eu ganhei? Peraí, contra quem eu tava lutando mesmo?',
      'Quando o foco bate, ninguém segura! ...O que eu ia dizer mesmo?',
      'Deixa eu anotar essa vitória antes que eu esqueça!',
    ],
    visualStyle: {
      skinColor: '#E3A97E',
      hairColor: '#2C1C14',
      headPlaceholder: 'classic',
      armType: 'muscular',
      armColor: '#E3A97E',
      gloveColor: '#F97316',
      wristbandColor: '#0F766E',
      armScale: 1.08,
    },
    special: {
      name: 'Soco Ritalina',
      effectType: 'ritalina_focus_rush',
      color: '#06B6D4',
      damagePoints: 10,
    },
  },
  {
    id: 'allz',
    name: 'All-Z',
    tagline: 'O Fotógrafo',
    nickname: 'O Fotógrafo',
    styleTag: 'O Fotógrafo / Nerd',
    secret: false,
    countryName: 'A Pequena Aldeia',
    mapCoords: { x: 0.66, y: 0.75 },
    headNormal: 'heads/allz_topdown.png',
    headHit: 'heads/allz_hit.png',
    headSelect: 'heads/allz_select.png',
    headHud: 'heads/allz_hud.png',
    headWin: 'heads/allz_win.png',
    headLose: 'heads/allz_lose.png',
    winQuotes: [
      'Diz X! Essa derrota ficou ótima no enquadramento!',
      'Digno de cena pós-créditos!',
      'Subi de nível e ainda tirei a foto do nocaute!',
    ],
    visualStyle: {
      skinColor: '#F2C6A0',
      hairColor: '#302218',
      headPlaceholder: 'classic',
      armType: 'classic',
      armColor: '#F2C6A0',
      gloveColor: '#EAB308',
      wristbandColor: '#1E293B',
      armScale: 1.02,
    },
    special: {
      name: 'Soco Fotográfico',
      effectType: 'camera_flash_punch',
      color: '#FDE047',
      damagePoints: 10,
    },
  },
  {
    id: 'cadu',
    name: 'Cadu',
    tagline: 'O Palhaço',
    nickname: 'O Palhaço',
    styleTag: 'Palhaço Caótico / Nêmesis do Bigode',
    secret: false,
    nemesisId: 'bigode',
    countryName: 'Funland',
    mapCoords: { x: 0.88, y: 0.5 },
    headNormal: 'heads/cadu_topdown.png',
    headHit: 'heads/cadu_hit.png',
    headSelect: 'heads/cadu_select.png',
    headHud: 'heads/cadu_hud.png',
    headWin: 'heads/cadu_win.png',
    headLose: 'heads/cadu_lose.png',
    winQuotes: [
      'Perdeu a graça? Relaxa, eu tenho mais trocadilho!',
      '67 na tela, aura no talo e nocaute no salão!',
      'O circo pegou fogo e você ficou só olhando!',
    ],
    nemesisWinQuotes: [
      'Buh!! Calma, Bigode, é só maquiagem... ou não!',
      'O Bigodestão inteiro tremeu pro nariz vermelho!',
      'Não chora não, Bigode, toma aqui um balãozinho de nocaute!',
    ],
    visualStyle: {
      skinColor: '#E8B18B',
      hairColor: '#3D2B1F',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#FACC15',
      gloveColor: '#EF4444',
      wristbandColor: '#7C3AED',
      armScale: 1.06,
    },
    special: {
      name: 'Soco 67',
      effectType: 'aura_67_chaos',
      color: '#EC4899',
      damagePoints: 10,
    },
  },
  {
    id: 'crab',
    name: 'Crab, o Guaiamu',
    tagline: 'SECRETO / Guaiamu Marinho',
    secret: false,
    konamiUnlock: true,
    unlockable: true,
    countryName: 'Costa da Caucaia',
    mapCoords: { x: 0.61, y: 0.72 },
    headNormal: 'heads/crab_topdown.png',
    headHit: 'heads/crab_hit.png',
    headSelect: 'heads/crab_select.png',
    headHud: 'heads/crab_hud.png',
    headWin: 'heads/crab_win.png',
    headLose: 'heads/crab_lose.png',
    winQuotes: [
      'Aqui é mangue e maré cheia, parceiro!',
      'Andando de lado eu chego antes do seu soco!',
      'Bateu na casca do Guaiamu, quebrou a mão!',
    ],
    visualStyle: {
      skinColor: '#E63946',
      hairColor: '#1D3557',
      headPlaceholder: 'classic',
      armType: 'muscular',
      armColor: '#E63946',
      gloveColor: '#FF6B35',
      wristbandColor: '#1D3557',
      armScale: 1.2,
    },
    stats: {
      reachMultiplier: 1.22,
      speedMultiplier: 1.15,
      specialGainMultiplier: 1.15,
    },
    special: {
      name: 'Soco Chama Maré',
      effectType: 'tidal_wave',
      color: '#00B4D8',
      damagePoints: 12,
    },
    secondarySpecial: {
      name: 'Soco Andando de Lado',
      effectType: 'crab_stealth',
      color: '#2A9D8F',
      damagePoints: 10,
    },
  },
  {
    id: 'atari',
    name: 'Atari',
    tagline: 'O Clássico de 1980',
    nickname: 'O Clássico de 1980',
    styleTag: 'Retrô / Monocromático',
    secret: false,
    unlockable: true,
    piBackdoorUnlock: true,
    countryName: '1980 (Viagem no Tempo)',
    mapCoords: { x: 0.14, y: 0.24 },
    headNormal: 'heads/atari_topdown.png',
    headHit: 'heads/atari_hit.png',
    headSelect: 'heads/atari_select.png',
    headHud: 'heads/atari_hud.png',
    headWin: 'heads/atari_win.png',
    headLose: 'heads/atari_lose.png',
    winQuotes: [
      '8-bits são mais que suficientes para você.',
      'O clássico nunca perde o timing!',
      'BIP. BOP. K.O.',
    ],
    visualStyle: {
      skinColor: '#000000',
      hairColor: '#000000',
      headPlaceholder: 'classic',
      armType: 'classic_monochrome',
      armColor: '#000000',
      gloveColor: '#000000',
      wristbandColor: '#000000',
      armScale: 1.0,
    },
    special: {
      name: 'Glitch',
      effectType: 'atari_glitch',
      color: '#22C55E',
      damagePoints: 8,
    },
    secondarySpecial: {
      name: 'Ping Pong',
      effectType: 'atari_ping_pong',
      color: '#FFFFFF',
      damagePoints: 12,
    },
  },
  {
    id: 'sparring',
    name: 'Sparring',
    tagline: 'Genérico',
    winQuotes: [
      'Treino concluído com sucesso!',
      'O básico bem feito nunca falha!',
    ],
    visualStyle: {
      skinColor: '#e2e8f0',
      hairColor: '#334155',
      headPlaceholder: 'classic',
      armType: 'classic',
      armColor: '#cbd5e1',
      gloveColor: '#38bdf8',
      wristbandColor: '#f8fafc',
      armScale: 1.0,
    },
    special: {
      name: 'Super Soco Arcade',
      effectType: 'classic_burst',
      color: '#38BDF8',
      damagePoints: 8,
    },
  },
  {
    id: 'elprimo',
    name: 'El Primo',
    tagline: 'Caldeira',
    secret: true,
    countryName: 'Primeira Caldeira',
    mapCoords: { x: 0.2, y: 0.7 },
    headNormal: 'heads/elprimo_topdown.png',
    headHit: 'heads/elprimo_hit.png',
    headSelect: 'heads/elprimo_select.png',
    headHud: 'heads/elprimo_hud.png',
    headWin: 'heads/elprimo_win.png',
    headLose: 'heads/elprimo_lose.png',
    winQuotes: [
      'Na Primeira Caldeira, toda virada termina em cinzas!',
      'Você achou que estava vencendo? O Golpe da Virada nunca perdoa!',
      'Bem-vindo ao Submundo... e fim da linha para você!',
    ],
    visualStyle: {
      skinColor: '#e2ab83',
      hairColor: '#262626',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#FFFFFF',
      gloveColor: '#D92626',
      wristbandColor: '#FFD700',
      armScale: 1.15,
    },
    special: {
      name: 'Golpe da Virada',
      effectType: 'comeback_uppercut',
      color: '#FFD700',
      damagePoints: 12,
    },
  },
  {
    id: 'imoraes',
    name: 'Imoraes',
    tagline: 'Toga de Ferro',
    secret: true,
    countryName: 'Salões da Injustiça',
    mapCoords: { x: 0.77, y: 0.58 },
    headNormal: 'heads/imoraes_topdown.png',
    headHit: 'heads/imoraes_hit.png',
    headSelect: 'heads/imoraes_select.png',
    headHud: 'heads/imoraes_hud.png',
    headWin: 'heads/imoraes_win.png',
    headLose: 'heads/imoraes_lose.png',
    winQuotes: [
      'Decisão monocrática: você está suspenso deste ringue em 24 horas!',
      'Nos Salões da Injustiça, não existe recurso contra o meu martelo!',
      'Sentença definitiva e irrecorrível: derrota absoluta!',
    ],
    visualStyle: {
      skinColor: '#e5b899',
      hairColor: '#1a1a1a',
      headPlaceholder: 'classic',
      armType: 'sleeve',
      armColor: '#1A1A1A',
      gloveColor: '#D92626',
      wristbandColor: '#F8FAFC',
      armScale: 1.18,
    },
    special: {
      name: 'Soco Monocrático',
      effectType: 'gavel_slam',
      color: '#FF3B30',
      damagePoints: 14,
    },
  },
  {
    id: 'jararaca',
    name: 'Jararaca',
    tagline: 'Soberano Rubro',
    secret: true,
    countryName: 'Trono da Iniquidade',
    mapCoords: { x: 0.5, y: 0.25 },
    headNormal: 'heads/jararaca_topdown.png',
    headHit: 'heads/jararaca_hit.png',
    headSelect: 'heads/jararaca_select.png',
    headHud: 'heads/jararaca_hud.png',
    headWin: 'heads/jararaca_win.png',
    headLose: 'heads/jararaca_lose.png',
    winQuotes: [
      'No Trono da Iniquidade, o bote da Jararaca é fatal!',
      'Ninguém derruba o soberano do Submundo — companheiro nenhum escapa!',
      'O Soco Bolivariano esmagou sua última esperança!',
    ],
    visualStyle: {
      skinColor: '#e0ae8a',
      hairColor: '#cbd5e1',
      headPlaceholder: 'wild_beard',
      armType: 'sleeve',
      armColor: '#D92626',
      gloveColor: '#F5F5F5',
      wristbandColor: '#FFD700',
      armScale: 1.2,
    },
    special: {
      name: 'Soco Bolivariano',
      effectType: 'crimson_vortex',
      color: '#FF1744',
      damagePoints: 16,
    },
  },
];

export interface Vec2 {
  x: number;
  y: number;
}

export interface FighterInput {
  moveX: number; // -1, 0, 1
  moveY: number; // -1, 0, 1
  punchPressed: boolean; // edge-triggered
  specialPressed?: boolean; // edge-triggered (botão dedicado ou hold 0.35s)
}

export interface PunchState {
  active: boolean;
  arm: ArmSide;
  kind: PunchKind;
  elapsed: number;
  duration: number;
  hitResolved: boolean;
  wasBlocked: boolean;
}

export interface FighterMatchStats {
  fighterId: string;
  name: string;
  playerLabel: string;
  score: number;
  lightHits: number;
  heavyHits: number;
  specialHits: number;
}

export type PostFightMode =
  | 'story'
  | 'roguelite'
  | 'local'
  | 'lan_host'
  | 'lan_client'
  | 'tournament_local'
  | 'tournament_lan_host'
  | 'tournament_lan_client';

export interface PostFightState {
  winnerId: 0 | 1 | 2;
  winReason: 'ko' | 'points' | 'draw';
  p1: FighterMatchStats;
  p2: FighterMatchStats;
  quote: string;
  loseQuote?: string;
  isNemesisQuote?: boolean;
  rogueliteBreakdown?: MatchPointsBreakdown;
  animTime: number;
  selectedOption: number;
  mode: PostFightMode;
  isGrandFinal: boolean;
  storyUnderworldUnlocked?: boolean;
  storyRealEndingUnlocked?: boolean;
  tournamentAutoAdvanceTimer: number;
}

export type SpecialPhase = 'none' | 'windup' | 'active' | 'recovery';

export interface FighterCombatMods {
  /** Multiplicador extra de velocidade (soft cap +32% -> máx 1.32). */
  moveSpeedMultiplier: number;
  /** Multiplicador de cooldown/duração de soco (soft cap -35% -> mín 0.65). */
  punchCooldownMultiplier: number;
  /** Dano bônus em socos normais. */
  normalDamageBonus: number;
  /** Dano bônus em Golpe Especial. */
  specialDamageBonus: number;
  /** Golpes absorvidos sem pontuar no round (Água de Coco). */
  shieldHitsRemaining: number;
  /** Multiplicador de duração do stun recebido (Rapadura com Queijo). */
  stunDurationMultiplier: number;
  /** Multiplicador extra de ganho de barra de especial (Gengibre com Mel). */
  specialGainMultiplier: number;
  /** Multiplicador extra de alcance dos braços (Suco de Beterraba). */
  reachMultiplier: number;
  /** Multiplicador de bônus de Counter Hit (Bala de Menta). */
  counterHitBonusMultiplier: number;
  /** Quando true (Rogue-Lite sem secondSpecialUnlocked), bloqueia o 2º Especial. */
  lockSecondarySpecial: boolean;
}

export function createDefaultFighterCombatMods(): FighterCombatMods {
  return {
    moveSpeedMultiplier: 1,
    punchCooldownMultiplier: 1,
    normalDamageBonus: 0,
    specialDamageBonus: 0,
    shieldHitsRemaining: 0,
    stunDurationMultiplier: 1,
    specialGainMultiplier: 1,
    reachMultiplier: 1,
    counterHitBonusMultiplier: 1,
    lockSecondarySpecial: false,
  };
}

export function applyFighterCombatMods(
  fighter: Fighter,
  mods: Partial<FighterCombatMods>,
  startingSpecialMeter = 0
): void {
  fighter.combatMods = {
    ...fighter.combatMods,
    ...mods,
  };
  if (startingSpecialMeter > 0) {
    fighter.specialMeter = Math.min(100, Math.max(fighter.specialMeter, startingSpecialMeter));
    fighter.isSpecialReady = fighter.specialMeter >= 100;
  }
}

export interface HeadReactionEffect {
  type: NemesisIntroReaction;
  elapsed: number;
  duration: number;
  tag?: string;
}

export interface Fighter {
  id: 1 | 2;
  name: string;
  profile: FighterProfile;
  x: number;
  y: number;
  facing: Facing;
  score: number;
  lightHits: number;
  heavyHits: number;
  specialHits: number;
  stunTimer: number;
  counterStunTimer: number;
  hitFlashTimer: number;
  /** Easter egg de susto/suor (ex.: Bigode enfrentando seu nêmesis Cadu). */
  fearTimer: number;
  /** Reação modular de Nêmesis / Rivalidade exibida acima da cabeça no início da luta. */
  headReaction: HeadReactionEffect | null;
  /** Modificadores dinâmicos de combate (usados no modo Rogue-Lite; neutros nos demais modos). */
  combatMods: FighterCombatMods;
  knockbackVx: number;
  knockbackVy: number;
  punchCooldownTimer: number;
  nextArm: ArmSide;
  punch: PunchState;
  cornered: boolean;
  specialMeter: number; // 0..100
  isSpecialReady: boolean;
  specialActive: boolean;
  activeSpecialVariant: 0 | 1 | 2;
  stealthAlpha: number;
  specialTimer: number;
  specialPhase: SpecialPhase;
  specialHitboxActive: boolean;
  armScaleMultiplier: number;
  gloveScale: number;
  dashVelocity: number;
  specialRetreatDone: boolean;
  /** Especial 1 do Atari ("Glitch"): intangibilidade por 1.5s após o golpe. */
  isIntangible: boolean;
  intangibleTimer: number;
  /** Especial 2 do Atari ("Ping Pong"): janela de timing e combo alternado com magnetismo Y. */
  pingPongWindowTimer: number;
  pingPongWindowTotal: number;
  pingPongNextArm: ArmSide | null;
  pingPongComboCount: number;
  pingPongMagnetY: number | null;
}

export interface ArmGeometry {
  shoulder: Vec2;
  elbow: Vec2;
  glove: Vec2;
  extension: number;
}

export interface FighterGeometry {
  head: Vec2;
  nose: Vec2;
  topArm: ArmGeometry;
  bottomArm: ArmGeometry;
}

export interface FloatingEffect {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  elapsed: number;
  duration: number;
  scale: number;
}

export interface ImpactSpark {
  x: number;
  y: number;
  color: string;
  radius: number;
  elapsed: number;
  duration: number;
}

export interface ImpactParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  size: number;
  color: string;
  shape: 'star' | 'dot' | 'bill' | 'dust' | 'coin' | 'note' | 'drumstick' | 'pixel_square';
  glyph?: string;
  elapsed: number;
  duration: number;
  /** Quando definido, vincula a partícula/trilha ao golpe especial de um lutador para limpeza imediata ao cancelar/stun. */
  specialOwnerId?: 1 | 2;
}

export type CombatEvent =
  | { type: 'punch_swing'; attackerId: 1 | 2; kind: PunchKind }
  | { type: 'nose_hit'; attackerId: 1 | 2; defenderId: 1 | 2; points: 1 | 2; x: number; y: number }
  | {
      type: 'counter_hit';
      attackerId: 1 | 2;
      defenderId: 1 | 2;
      points: number;
      x: number;
      y: number;
    }
  | { type: 'blocked'; attackerId: 1 | 2; defenderId: 1 | 2; x: number; y: number }
  | { type: 'special_ready'; fighterId: 1 | 2 }
  | {
      type: 'special_start';
      attackerId: 1 | 2;
      name: string;
      effectType: SpecialEffectType;
      color: string;
    }
  | {
      type: 'special_hit';
      attackerId: 1 | 2;
      defenderId: 1 | 2;
      points: number;
      color: string;
      x: number;
      y: number;
    }
  | {
      type: 'ping_pong_hit';
      attackerId: 1 | 2;
      defenderId: 1 | 2;
      comboCount: number;
      x: number;
      y: number;
    }
  | { type: 'ko'; winnerId: 1 | 2 }
  | { type: 'timeup'; winnerId: 1 | 2 | 0 };

export interface SpecialVisualState {
  attackerId: 1 | 2;
  variant: 1 | 2;
  effectType: SpecialEffectType;
  color: string;
  stealthAlpha: number;
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  progress: number;
}

export interface GameState {
  fighters: [Fighter, Fighter];
  timeRemaining: number;
  status: MatchStatus;
  winnerId: 0 | 1 | 2; // 0 = empate ou sem vencedor
  winReason: 'ko' | 'points' | 'draw' | null;
  activeSpecialPlayerId: 0 | 1 | 2; // Trava global de exclusividade para golpes especiais
  specialFreezeTimer: number; // Hit-stop dramático (~0.45s) ao disparar especial
  counterHitFreezeTimer: number; // Breve hit-stop (~0.08s) ao aplicar Counter Hit
  counterHitBannerTimer: number; // Alerta arcade "COUNTER HIT!" (~0.9s)
  counterHitAttackerId: 0 | 1 | 2;
  specialBannerAttackerId: 0 | 1 | 2;
  specialBannerText: string | null;
  specialBannerColor: string;
  specialBannerTimer: number;
  specialEffect: SpecialVisualState | null;
  /** Animação de entrada via Portal Temporal + DeLorean (~1.55s) quando o Atari entra no ringue. */
  introPortalTimer: number;
  introPortalDuration: number;
  shakeTimer: number;
  shakeIntensity: number;
  matchEndDelay: number;
  /** Verdadeiro se o golpe que marcou o último ponto da partida foi um Golpe Especial. */
  lastScoringHitWasSpecial: boolean;
  floatingEffects: FloatingEffect[];
  impactSparks: ImpactSpark[];
  particles: ImpactParticle[];
  events: CombatEvent[];
}

function createFighter(id: 1 | 2, profile: FighterProfile): Fighter {
  const isP1 = id === 1;
  return {
    id,
    name: profile.name,
    profile,
    x: isP1 ? RING.left + RING.width * 0.3 : RING.left + RING.width * 0.7,
    y: RING.top + RING.height * 0.5,
    facing: isP1 ? 1 : -1,
    score: 0,
    lightHits: 0,
    heavyHits: 0,
    specialHits: 0,
    stunTimer: 0,
    counterStunTimer: 0,
    hitFlashTimer: 0,
    fearTimer: 0,
    headReaction: null,
    combatMods: createDefaultFighterCombatMods(),
    knockbackVx: 0,
    knockbackVy: 0,
    punchCooldownTimer: 0,
    nextArm: 'top',
    punch: {
      active: false,
      arm: 'top',
      kind: 'long',
      elapsed: 0,
      duration: FIGHTER_CONSTANTS.longPunchDuration,
      hitResolved: false,
      wasBlocked: false,
    },
    cornered: false,
    specialMeter: 0,
    isSpecialReady: false,
    specialActive: false,
    activeSpecialVariant: 0,
    stealthAlpha: 1.0,
    specialTimer: 0,
    specialPhase: 'none',
    specialHitboxActive: false,
    armScaleMultiplier: 1.0,
    gloveScale: 1.0,
    dashVelocity: 0,
    specialRetreatDone: false,
    isIntangible: false,
    intangibleTimer: 0,
    pingPongWindowTimer: 0,
    pingPongWindowTotal: 0.35,
    pingPongNextArm: null,
    pingPongComboCount: 0,
    pingPongMagnetY: null,
  };
}

export function createInitialGameState(
  profiles?: [FighterProfile, FighterProfile]
): GameState {
  const p1Profile = profiles ? profiles[0] : DEFAULT_FIGHTER_PROFILES[0];
  const p2Profile = profiles ? profiles[1] : DEFAULT_FIGHTER_PROFILES[1];
  const p1 = createFighter(1, p1Profile);
  const p2 = createFighter(2, p2Profile);

  const p1Nemesis = getNemesisReaction(p1Profile, p2Profile.id);
  if (p1Nemesis?.introReaction) {
    p1.headReaction = {
      type: p1Nemesis.introReaction,
      elapsed: 0,
      duration: p1Nemesis.introDuration ?? 2.4,
      tag: p1Nemesis.introTag,
    };
  }
  const p2Nemesis = getNemesisReaction(p2Profile, p1Profile.id);
  if (p2Nemesis?.introReaction) {
    p2.headReaction = {
      type: p2Nemesis.introReaction,
      elapsed: 0,
      duration: p2Nemesis.introDuration ?? 2.4,
      tag: p2Nemesis.introTag,
    };
  }

  return {
    fighters: [p1, p2],
    timeRemaining: MATCH_DURATION_SECONDS,
    status: 'playing',
    winnerId: 0,
    winReason: null,
    activeSpecialPlayerId: 0,
    specialFreezeTimer: 0,
    counterHitFreezeTimer: 0,
    counterHitBannerTimer: 0,
    counterHitAttackerId: 0,
    specialBannerAttackerId: 0,
    specialBannerText: null,
    specialBannerColor: '#ffd166',
    specialBannerTimer: 0,
    specialEffect: null,
    introPortalTimer: p1Profile.id === 'atari' || p2Profile.id === 'atari' ? 1.55 : 0,
    introPortalDuration: 1.55,
    shakeTimer: 0,
    shakeIntensity: 0,
    matchEndDelay: 0,
    lastScoringHitWasSpecial: false,
    floatingEffects: [],
    impactSparks: [],
    particles: [],
    events: [],
  };
}

function spawnImpactParticles(
  state: GameState,
  x: number,
  y: number,
  dirX: Facing,
  kind: 'heavy' | 'light' | 'block'
): void {
  const count = kind === 'heavy' ? 11 : kind === 'light' ? 4 : 3;
  const heavyColors = ['#ffd166', '#ffffff', '#ff9f1c', '#ffe66d'];
  const lightColors = ['#ffffff', '#fca5a5'];
  const blockColors = ['#cbd5e1', '#94a3b8'];

  for (let i = 0; i < count; i++) {
    const spread = kind === 'heavy' ? Math.PI * 1.15 : Math.PI * 0.85;
    const baseAngle = dirX > 0 ? 0 : Math.PI;
    const angle = baseAngle + (Math.random() - 0.5) * spread;
    const speed =
      kind === 'heavy'
        ? 110 + Math.random() * 190
        : kind === 'light'
          ? 75 + Math.random() * 110
          : 50 + Math.random() * 70;

    const isStar = kind === 'heavy' && i < 6;
    const palette =
      kind === 'heavy' ? heavyColors : kind === 'light' ? lightColors : blockColors;

    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 14,
      size: isStar ? 5.5 + Math.random() * 3.5 : 2.6 + Math.random() * 2.2,
      color: palette[i % palette.length],
      shape: isStar ? 'star' : 'dot',
      elapsed: 0,
      duration: kind === 'heavy' ? 0.34 + Math.random() * 0.18 : 0.2 + Math.random() * 0.1,
    });
  }
}

export function getPunchExtension(punch: PunchState): number {
  if (!punch.active || punch.duration <= 0) {
    return 0;
  }
  const t = Math.min(1, Math.max(0, punch.elapsed / punch.duration));

  if (punch.kind === 'special') {
    // Wind-up curto (0..0.24), disparo explosivo (0.24..0.44), pico sustentado (0.44..0.68), retração (0.68..1.0)
    if (t < 0.24) {
      return (t / 0.24) * 0.14;
    }
    if (t < 0.44) {
      const p = (t - 0.24) / 0.2;
      return 0.14 + (1 - (1 - p) * (1 - p)) * 0.86;
    }
    if (t < 0.68) {
      return 1;
    }
    const p = (t - 0.68) / 0.32;
    return 1 - p * p;
  }

  // Fase de ida rápida (0..0.38), pico curto (0.38..0.52), retração suave (0.52..1.0)
  let factor: number;
  if (t < 0.38) {
    const p = t / 0.38;
    factor = 1 - (1 - p) * (1 - p);
  } else if (t < 0.52) {
    factor = 1;
  } else {
    const p = (t - 0.52) / 0.48;
    factor = 1 - p * p;
  }

  if (punch.wasBlocked) {
    factor *= 0.65;
  }
  return factor;
}

export function isPunchActiveHitWindow(punch: PunchState): boolean {
  if (!punch.active || punch.hitResolved || punch.duration <= 0) {
    return false;
  }
  const t = punch.elapsed / punch.duration;
  if (punch.kind === 'special') {
    return t >= 0.26 && t <= 0.7;
  }
  return t >= 0.16 && t <= 0.58;
}

export function getFighterGeometry(fighter: Fighter): FighterGeometry {
  const f = fighter.facing;
  const stunRecoil = fighter.stunTimer > 0 ? -4 * (fighter.stunTimer / FIGHTER_CONSTANTS.stunDuration) : 0;

  const head: Vec2 = {
    x: fighter.x + f * (FIGHTER_CONSTANTS.headOffsetX + stunRecoil),
    y: fighter.y,
  };

  const nose: Vec2 = {
    x: fighter.x + f * (FIGHTER_CONSTANTS.noseOffsetX + stunRecoil),
    y: fighter.y,
  };

  const buildArm = (side: ArmSide): ArmGeometry => {
    const sideSign = side === 'top' ? -1 : 1;
    const isPunchingThisArm = fighter.punch.active && fighter.punch.arm === side;
    const ext = isPunchingThisArm ? getPunchExtension(fighter.punch) : 0;
    const reachMult =
      (fighter.profile.stats?.reachMultiplier ?? 1.0) * fighter.combatMods.reachMultiplier;
    const maxReach =
      fighter.punch.kind === 'special'
        ? FIGHTER_CONSTANTS.specialPunchReach
        : fighter.punch.kind === 'short'
          ? FIGHTER_CONSTANTS.shortPunchReach * reachMult
          : FIGHTER_CONSTANTS.longPunchReach * reachMult;

    const shoulder: Vec2 = {
      x: fighter.x + f * (-4 + ext * 7),
      y: fighter.y + sideSign * FIGHTER_CONSTANTS.shoulderOffsetY,
    };

    const guardGloveX = fighter.x + f * FIGHTER_CONSTANTS.guardGloveOffsetX;
    const guardGloveY = fighter.y + sideSign * FIGHTER_CONSTANTS.guardGloveOffsetY;

    const targetGloveX = fighter.x + f * maxReach;
    const targetGloveY = fighter.y + sideSign * 6;
    // Fecha rapidamente para o eixo central ao iniciar o soco
    const lateralBlend = Math.min(1, ext * 1.45);

    const glove: Vec2 = {
      x: guardGloveX + (targetGloveX - guardGloveX) * ext,
      y: guardGloveY + (targetGloveY - guardGloveY) * lateralBlend,
    };

    const elbowBendOut = sideSign * (16 * (1 - ext * 0.72));
    const elbow: Vec2 = {
      x: (shoulder.x + glove.x) * 0.5 - f * (4 * (1 - ext)),
      y: (shoulder.y + glove.y) * 0.5 + elbowBendOut,
    };

    return { shoulder, elbow, glove, extension: ext };
  };

  return {
    head,
    nose,
    topArm: buildArm('top'),
    bottomArm: buildArm('bottom'),
  };
}

function clampFighterToRing(fighter: Fighter): void {
  const minX = RING.left + FIGHTER_CONSTANTS.ropeMarginX;
  const maxX = RING.right - FIGHTER_CONSTANTS.ropeMarginX;
  const minY = RING.top + FIGHTER_CONSTANTS.ropeMarginY;
  const maxY = RING.bottom - FIGHTER_CONSTANTS.ropeMarginY;

  let hitRope = false;
  if (fighter.x <= minX) {
    fighter.x = minX;
    if (fighter.knockbackVx < 0) fighter.knockbackVx = 0;
    hitRope = true;
  } else if (fighter.x >= maxX) {
    fighter.x = maxX;
    if (fighter.knockbackVx > 0) fighter.knockbackVx = 0;
    hitRope = true;
  }

  if (fighter.y <= minY) {
    fighter.y = minY;
    if (fighter.knockbackVy < 0) fighter.knockbackVy = 0;
    hitRope = true;
  } else if (fighter.y >= maxY) {
    fighter.y = maxY;
    if (fighter.knockbackVy > 0) fighter.knockbackVy = 0;
    hitRope = true;
  }

  fighter.cornered = hitRope;
}

function resolveBodyCollision(f1: Fighter, f2: Fighter): void {
  const rx = FIGHTER_CONSTANTS.torsoRadiusX * 2;
  const ry = FIGHTER_CONSTANTS.torsoRadiusY * 2;

  let dx = f2.x - f1.x;
  let dy = f2.y - f1.y;

  if (dx === 0 && dy === 0) {
    dx = 0.01;
  }

  const nx = dx / rx;
  const ny = dy / ry;
  const distSq = nx * nx + ny * ny;

  if (distSq >= 1) {
    return;
  }

  const dist = Math.sqrt(distSq);
  const overlap = 1 - dist;
  const pushX = (nx / dist) * overlap * rx * 0.5;
  const pushY = (ny / dist) * overlap * ry * 0.5;

  f1.x -= pushX;
  f1.y -= pushY;
  f2.x += pushX;
  f2.y += pushY;

  clampFighterToRing(f1);
  clampFighterToRing(f2);

  // Segunda passada caso um dos lutadores esteja encurralado nas cordas
  const dx2 = f2.x - f1.x;
  const dy2 = f2.y - f1.y;
  const nx2 = dx2 / rx;
  const ny2 = dy2 / ry;
  const distSq2 = nx2 * nx2 + ny2 * ny2;
  if (distSq2 < 1 && distSq2 > 0) {
    const dist2 = Math.sqrt(distSq2);
    const overlap2 = 1 - dist2;
    const remX = (nx2 / dist2) * overlap2 * rx;
    const remY = (ny2 / dist2) * overlap2 * ry;

    if (f1.cornered && !f2.cornered) {
      f2.x += remX;
      f2.y += remY;
    } else if (f2.cornered && !f1.cornered) {
      f1.x -= remX;
      f1.y -= remY;
    } else {
      f1.x -= remX * 0.5;
      f1.y -= remY * 0.5;
      f2.x += remX * 0.5;
      f2.y += remY * 0.5;
    }
    clampFighterToRing(f1);
    clampFighterToRing(f2);
  }
}

function updateFacing(f1: Fighter, f2: Fighter): void {
  if (f1.x < f2.x - 0.5) {
    f1.facing = 1;
    f2.facing = -1;
  } else if (f1.x > f2.x + 0.5) {
    f1.facing = -1;
    f2.facing = 1;
  }
}

function circlesOverlap(a: Vec2, ra: number, b: Vec2, rb: number): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const sum = ra + rb;
  return dx * dx + dy * dy <= sum * sum;
}

function circleOverlapsEllipse(
  circle: Vec2,
  radius: number,
  ellipseCenter: Vec2,
  rx: number,
  ry: number
): boolean {
  const dx = (circle.x - ellipseCenter.x) / (rx + radius);
  const dy = (circle.y - ellipseCenter.y) / (ry + radius);
  return dx * dx + dy * dy <= 1;
}

function spawnSpecialParticles(
  state: GameState,
  x: number,
  y: number,
  dirX: Facing,
  effectType: SpecialEffectType,
  color: string
): void {
  if (effectType === 'tidal_wave') {
    // Explosão de gotas d'água turquesa e bolhas espumantes (Crab - Soco Chama Maré)
    const waterColors = ['#00B4D8', '#90E0EF', '#ffffff', '#0077B6'];
    for (let i = 0; i < 22; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.3 + (dirX > 0 ? 0 : Math.PI);
      const speed = 130 + Math.random() * 240;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 34,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 10,
        size: i % 3 === 0 ? 7.5 : 4.5 + Math.random() * 3,
        color: waterColors[i % waterColors.length],
        shape: i % 3 === 0 ? 'dust' : 'dot',
        elapsed: 0,
        duration: 0.45 + Math.random() * 0.25,
      });
    }
    return;
  }

  if (effectType === 'crab_stealth') {
    // Espuma ciano e faíscas da garra furtiva (Crab - Soco Andando de Lado)
    for (let i = 0; i < 16; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.4 + (dirX > 0 ? 0 : Math.PI);
      const speed = 110 + Math.random() * 195;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
        size: i % 2 === 0 ? 7 : 4.5,
        color: i % 3 === 0 ? '#FF6B35' : i % 2 === 0 ? '#2A9D8F' : '#90E0EF',
        shape: i % 2 === 0 ? 'star' : 'dot',
        elapsed: 0,
        duration: 0.4 + Math.random() * 0.22,
      });
    }
    return;
  }

  if (effectType === 'aura_67_chaos') {
    // Explosão caótica de confete circense + números "67" + estrelas (Cadu - Soco 67)
    const palette = ['#EC4899', '#FACC15', '#38BDF8', '#4ADE80', '#A855F7'];
    for (let i = 0; i < 22; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.75;
      const angle = (dirX > 0 ? 0 : Math.PI) + spread;
      const speed = 120 + Math.random() * 230;
      const is67 = i % 4 === 0;
      const isStar = !is67 && i % 3 === 0;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (is67 ? 2.5 : 11),
        size: is67 ? 13 : isStar ? 8 : 5.5,
        color: palette[i % palette.length],
        shape: is67 ? 'note' : isStar ? 'star' : 'bill',
        glyph: is67 ? '67' : undefined,
        elapsed: 0,
        duration: 0.5 + Math.random() * 0.3,
      });
    }
    return;
  }

  if (effectType === 'camera_flash_punch') {
    // Partículas de estrelas brilhantes e reflexos de lente (All-Z - Soco Fotográfico)
    const palette = ['#FFFFFF', '#FDE047', '#FEF08A', '#38BDF8'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.6;
      const angle = (dirX > 0 ? 0 : Math.PI) + spread;
      const speed = 130 + Math.random() * 230;
      const isStar = i % 2 === 0;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10),
        size: isStar ? 8.5 + Math.random() * 4 : 5 + Math.random() * 4,
        color: palette[i % palette.length],
        shape: isStar ? 'star' : 'dot',
        elapsed: 0,
        duration: 0.42 + Math.random() * 0.28,
      });
    }
    return;
  }

  if (effectType === 'ritalina_focus_rush') {
    // Explosão de estrelas e faíscas azul-ciano/brancas de hiperfoco (Gabiru - Soco Ritalina)
    const palette = ['#06B6D4', '#67E8F9', '#FFFFFF', '#22D3EE'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.35;
      const angle = (dirX > 0 ? 0 : Math.PI) + spread;
      const speed = 150 + Math.random() * 240;
      const isStar = i % 3 === 0;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 10),
        size: isStar ? 8 + Math.random() * 3.5 : 4.5 + Math.random() * 3.5,
        color: palette[i % palette.length],
        shape: isStar ? 'star' : 'dot',
        elapsed: 0,
        duration: 0.4 + Math.random() * 0.25,
      });
    }
    return;
  }

  if (effectType === 'grau_blood_strike') {
    // Respingos carmesim/plasma estilizados + estrelas de impacto (Xiney - Soco do Grau)
    const palette = ['#DC2626', '#991B1B', '#7F1D1D', '#EF4444', '#FFD700'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const angle = (dirX > 0 ? 0 : Math.PI) + spread;
      const speed = 130 + Math.random() * 230;
      const isStar = i % 5 === 0;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10),
        size: isStar ? 7.5 + Math.random() * 3 : 4.5 + Math.random() * 4.5,
        color: isStar ? '#FFD700' : palette[i % 4],
        shape: isStar ? 'star' : 'dot',
        elapsed: 0,
        duration: 0.42 + Math.random() * 0.28,
      });
    }
    return;
  }

  if (effectType === 'drumstick_melody') {
    // Rajada em leque de notas musicais coloridas (♪ ♫ ♩ ♬) e baquetas giratórias (Denilson - Soco das Baquetas)
    const glyphs = ['♪', '♫', '♩', '♬'];
    const noteColors = ['#38BDF8', '#FFD700', '#F472B6', '#4ADE80', '#A78BFA'];
    for (let i = 0; i < 18; i++) {
      const spread = ((i / 17) - 0.5) * Math.PI * 1.15;
      const angle = (dirX > 0 ? 0 : Math.PI) + spread;
      const speed = 135 + Math.random() * 195;
      const isDrumstick = i % 3 === 0;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (isDrumstick ? 14 : 6),
        size: isDrumstick ? 10 : 12 + Math.random() * 4,
        color: isDrumstick ? '#eab308' : noteColors[i % noteColors.length],
        shape: isDrumstick ? 'drumstick' : 'note',
        glyph: isDrumstick ? undefined : glyphs[i % glyphs.length],
        elapsed: 0,
        duration: 0.55 + Math.random() * 0.28,
      });
    }
    return;
  }

  if (effectType === 'coin_shower') {
    // Chuva generosa de moedas douradas saltando ao redor do golpe (Juju - Soco da Riqueza)
    for (let i = 0; i < 20; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.7 + (dirX > 0 ? 0 : Math.PI);
      const speed = 110 + Math.random() * 220;
      state.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 10),
        size: 6.5 + Math.random() * 3,
        color: i % 4 === 0 ? '#fef08a' : '#FFD700',
        shape: 'coin',
        elapsed: 0,
        duration: 0.55 + Math.random() * 0.3,
      });
    }
    return;
  }

  if (effectType === 'trickster') {
    // Notas de dinheiro + estrelas douradas
    for (let i = 0; i < 14; i++) {
      const angle = (Math.random() - 0.5) * Math.PI * 1.4 + (dirX > 0 ? 0 : Math.PI);
      const speed = 90 + Math.random() * 170;
      const isBill = i % 2 === 0;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 12,
        size: isBill ? 8 : 6.5,
        color: isBill ? '#4ade80' : '#FFD700',
        shape: isBill ? 'bill' : 'star',
        elapsed: 0,
        duration: 0.45 + Math.random() * 0.25,
      });
    }
    return;
  }

  if (effectType === 'dash_retreat') {
    // Partículas de poeira nos pés + faíscas verde-neon
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI * (dirX > 0 ? 1 : 0) + (Math.random() - 0.5) * 1.2;
      const speed = 55 + Math.random() * 110;
      state.particles.push({
        x,
        y: y + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 5,
        size: 6 + Math.random() * 5,
        color: i < 6 ? '#cbd5e1' : color,
        shape: i < 6 ? 'dust' : 'dot',
        elapsed: 0,
        duration: 0.35 + Math.random() * 0.2,
      });
    }
    return;
  }

  // Demais especiais: rajada intensa na cor do personagem
  for (let i = 0; i < 14; i++) {
    const angle = (Math.random() - 0.5) * Math.PI * 1.3 + (dirX > 0 ? 0 : Math.PI);
    const speed = 110 + Math.random() * 210;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 14,
      size: i < 7 ? 7 : 3.8,
      color: i % 3 === 0 ? '#ffffff' : color,
      shape: i < 7 ? 'star' : 'dot',
      elapsed: 0,
      duration: 0.35 + Math.random() * 0.22,
    });
  }
}

function addSpecialMeter(fighter: Fighter, amount: number, state: GameState): void {
  if (fighter.specialActive || amount <= 0) return;
  const gainMult =
    (fighter.profile.stats?.specialGainMultiplier ?? 1.0) *
    fighter.combatMods.specialGainMultiplier;
  const wasReady = fighter.isSpecialReady;
  fighter.specialMeter = Math.min(100, fighter.specialMeter + amount * gainMult);
  fighter.isSpecialReady = fighter.specialMeter >= 100;
  if (!wasReady && fighter.isSpecialReady) {
    state.events.push({ type: 'special_ready', fighterId: fighter.id });
  }
}

/**
 * Limpeza centralizada e completa do estado de Golpe Especial de um lutador.
 * Deve ser chamada sempre que o especial terminar, for interrompido por dano/stun,
 * ao fim do round (KO / Time Over) ou ao reiniciar a partida.
 */
export function getActiveSpecialConfig(fighter: Fighter): SpecialConfig {
  if (fighter.activeSpecialVariant === 2 && fighter.profile.secondarySpecial) {
    return fighter.profile.secondarySpecial;
  }
  return fighter.profile.special ?? DEFAULT_SPECIAL_CONFIG;
}

export function cancelSpecial(fighter: Fighter, state?: GameState): void {
  const wasSpecial =
    fighter.specialActive ||
    fighter.punch.kind === 'special' ||
    fighter.specialPhase !== 'none' ||
    fighter.specialTimer > 0 ||
    fighter.specialHitboxActive;

  fighter.specialActive = false;
  fighter.activeSpecialVariant = 0;
  fighter.stealthAlpha = 1.0;
  fighter.specialTimer = 0;
  fighter.specialPhase = 'none';
  fighter.specialHitboxActive = false;
  fighter.specialRetreatDone = false;
  fighter.armScaleMultiplier = 1.0;
  fighter.gloveScale = 1.0;
  fighter.dashVelocity = 0;
  fighter.isIntangible = false;
  fighter.intangibleTimer = 0;
  fighter.pingPongWindowTimer = 0;
  fighter.pingPongNextArm = null;
  fighter.pingPongComboCount = 0;
  fighter.pingPongMagnetY = null;

  if (fighter.punch.kind === 'special') {
    fighter.punch.active = false;
    fighter.punch.kind = 'long';
    fighter.punch.elapsed = 0;
    fighter.punch.hitResolved = true;
  }

  if (!state) return;

  if (state.activeSpecialPlayerId === fighter.id) {
    state.activeSpecialPlayerId = 0;
    state.specialFreezeTimer = 0;
  }

  if (state.specialEffect && state.specialEffect.attackerId === fighter.id) {
    state.specialEffect = null;
  }

  if (wasSpecial && state.specialBannerAttackerId === fighter.id) {
    state.specialBannerTimer = 0;
    state.specialBannerText = null;
    state.specialBannerAttackerId = 0;
  }

  // Remove partículas/trilhas vinculadas à mão/projétil do especial interrompido
  for (let i = state.particles.length - 1; i >= 0; i--) {
    if (state.particles[i].specialOwnerId === fighter.id) {
      state.particles.splice(i, 1);
    }
  }
}

function startSpecial(
  attacker: Fighter,
  defender: Fighter,
  state: GameState,
  input?: FighterInput
): void {
  // Trava global: impede dois especiais simultâneos
  if (state.activeSpecialPlayerId !== 0 || !attacker.isSpecialReady) {
    return;
  }

  // Seleção de Especial Secundário:
  // - Atari: Trás + Especial dispara "Ping Pong"; parado/frente/cima/baixo dispara "Glitch"
  // - Crab: Trás ou diagonal + Especial dispara "Soco Andando de Lado"
  const holdingBack = Boolean(input && input.moveX * attacker.facing < 0);
  const holdingDiagonal = Boolean(input && input.moveX !== 0 && input.moveY !== 0);
  const isAtari = attacker.profile.id === 'atari';
  const useSecondary = Boolean(
    attacker.profile.secondarySpecial &&
      !attacker.combatMods.lockSecondarySpecial &&
      (isAtari ? holdingBack : holdingBack || holdingDiagonal)
  );
  const special = useSecondary
    ? (attacker.profile.secondarySpecial as SpecialConfig)
    : (attacker.profile.special ?? DEFAULT_SPECIAL_CONFIG);

  const dy = defender.y - attacker.y;
  const chosenArm: ArmSide = Math.abs(dy) > 6 ? (dy < 0 ? 'top' : 'bottom') : attacker.nextArm;
  attacker.nextArm = chosenArm === 'top' ? 'bottom' : 'top';

  const specialDuration =
    special.effectType === 'tidal_wave'
      ? 0.72
      : special.effectType === 'crab_stealth'
        ? 0.68
        : special.effectType === 'atari_glitch'
          ? 0.42
          : special.effectType === 'atari_ping_pong'
            ? 0.44
            : FIGHTER_CONSTANTS.specialPunchDuration;

  attacker.specialMeter = 0;
  attacker.isSpecialReady = false;
  attacker.specialActive = true;
  attacker.activeSpecialVariant = useSecondary ? 2 : 1;
  attacker.stealthAlpha = 1.0;
  attacker.specialTimer = specialDuration;
  attacker.specialPhase = 'windup';
  attacker.specialHitboxActive = false;
  attacker.specialRetreatDone = false;
  attacker.armScaleMultiplier =
    special.effectType === 'roar_heavy'
      ? 1.45
      : special.effectType === 'comeback_uppercut'
        ? 1.42
        : 1.0;
  attacker.gloveScale = attacker.armScaleMultiplier;
  state.activeSpecialPlayerId = attacker.id;

  // Hit-stop dramático de ~0.45s com Callout atravessando o centro da tela
  state.specialFreezeTimer = FIGHTER_CONSTANTS.specialFreezeDuration;
  state.specialBannerAttackerId = attacker.id;
  state.specialBannerText = special.name.toUpperCase();
  state.specialBannerColor = special.color;
  state.specialBannerTimer = 1.15;

  // Impulso inicial agressivo na direção do oponente (aplicado logo após o hit-stop)
  const dashVel =
    special.effectType === 'tidal_wave'
      ? attacker.facing * 85
      : special.effectType === 'crab_stealth'
        ? attacker.facing * 260
        : attacker.facing * (special.effectType === 'dash_retreat' ? 420 : 195);
  attacker.dashVelocity = dashVel;
  attacker.knockbackVx = dashVel;
  attacker.knockbackVy = Math.max(-130, Math.min(130, dy * 1.6));

  attacker.punch = {
    active: true,
    arm: chosenArm,
    kind: 'special',
    elapsed: 0,
    duration: specialDuration,
    hitResolved: false,
    wasBlocked: false,
  };

  state.events.push({
    type: 'special_start',
    attackerId: attacker.id,
    name: special.name,
    effectType: special.effectType,
    color: special.color,
  });

  // Juju ("coin_shower"): já jorra moedas douradas no instante em que desfere o Soco da Riqueza
  if (special.effectType === 'coin_shower') {
    spawnSpecialParticles(
      state,
      attacker.x + attacker.facing * 26,
      attacker.y,
      attacker.facing,
      'coin_shower',
      special.color
    );
  }
}

function startPunch(attacker: Fighter, defender: Fighter, state: GameState): void {
  const dy = defender.y - attacker.y;
  let chosenArm: ArmSide;
  if (Math.abs(dy) > 6) {
    chosenArm = dy < 0 ? 'top' : 'bottom';
  } else {
    chosenArm = attacker.nextArm;
  }
  attacker.nextArm = chosenArm === 'top' ? 'bottom' : 'top';

  const centerDist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y);
  const kind: PunchKind =
    centerDist <= FIGHTER_CONSTANTS.shortPunchThreshold ? 'short' : 'long';

  attacker.punch = {
    active: true,
    arm: chosenArm,
    kind,
    elapsed: 0,
    duration:
      kind === 'short'
        ? FIGHTER_CONSTANTS.shortPunchDuration
        : FIGHTER_CONSTANTS.longPunchDuration,
    hitResolved: false,
    wasBlocked: false,
  };

  state.events.push({
    type: 'punch_swing',
    attackerId: attacker.id,
    kind,
  });
}

function evaluatePunchHit(attacker: Fighter, defender: Fighter, state: GameState): void {
  const isSpecial = attacker.punch.kind === 'special';
  const activeSpec = isSpecial ? getActiveSpecialConfig(attacker) : null;
  const specFrac =
    isSpecial && attacker.punch.duration > 0
      ? attacker.punch.elapsed / attacker.punch.duration
      : 0;

  // Janela de impacto especial customizada para tidal_wave (projétil contínuo) e crab_stealth (reaparição)
  if (isSpecial && activeSpec?.effectType === 'tidal_wave') {
    if (!attacker.punch.active || attacker.punch.hitResolved || specFrac < 0.22 || specFrac > 0.92) {
      return;
    }
  } else if (isSpecial && activeSpec?.effectType === 'crab_stealth') {
    if (!attacker.punch.active || attacker.punch.hitResolved || specFrac < 0.7 || specFrac > 0.95) {
      return;
    }
  } else if (!isPunchActiveHitWindow(attacker.punch)) {
    return;
  }

  const atkGeom = getFighterGeometry(attacker);
  const defGeom = getFighterGeometry(defender);
  const atkGlove =
    attacker.punch.arm === 'top' ? atkGeom.topArm.glove : atkGeom.bottomArm.glove;
  const gloveRadius = FIGHTER_CONSTANTS.gloveRadius * (isSpecial ? 1.45 : 1);
  const noseRadius = FIGHTER_CONSTANTS.noseHitboxRadius * (isSpecial ? 1.4 : 1);

  // 1. Verifica se a luva do atacante (ou projétil/rajada do especial) acertou o oponente
  const isDrumstickSpecial = isSpecial && activeSpec?.effectType === 'drumstick_melody';
  const isTidalWave = isSpecial && activeSpec?.effectType === 'tidal_wave';
  const isCrabStealth = isSpecial && activeSpec?.effectType === 'crab_stealth';

  let hitsNose = circlesOverlap(atkGlove, gloveRadius, defGeom.nose, noseRadius);

  if (isDrumstickSpecial) {
    const noteBurstCenter: Vec2 = { x: atkGlove.x + attacker.facing * 34, y: atkGlove.y };
    hitsNose = hitsNose || circlesOverlap(noteBurstCenter, gloveRadius * 1.35, defGeom.nose, noseRadius);
  } else if (isTidalWave) {
    // Onda gigante azul-turquesa atravessando quase todo o ringue (~380px)
    const waveProg = Math.min(1, Math.max(0, (specFrac - 0.2) / 0.72));
    const waveX = attacker.x + attacker.facing * (54 + waveProg * 360);
    const waveDx = Math.abs(defGeom.head.x - waveX);
    const waveDy = Math.abs(defGeom.head.y - attacker.y);
    hitsNose = hitsNose || (waveDx <= 46 && waveDy <= 64);
  } else if (isCrabStealth) {
    // Soco-garra de longo alcance ao reaparecer da furtividade (contorna a guarda frontal)
    const clawCenter: Vec2 = {
      x: attacker.x + attacker.facing * 96,
      y: attacker.y,
    };
    hitsNose =
      hitsNose ||
      circlesOverlap(clawCenter, 42, defGeom.nose, noseRadius * 1.3) ||
      circlesOverlap(clawCenter, 38, defGeom.head, 28);
  }

  // Especial 1 do Atari ("Glitch"): intangibilidade absoluta por 1.5s (todos os socos e projéteis atravessam sem dano/stun/knockback)
  if (defender.isIntangible && defender.intangibleTimer > 0) {
    return;
  }

  // Durante a fase furtiva pura do Crab (stealthAlpha < 0.5), ataques normais passam no vazio
  if (!isSpecial && defender.stealthAlpha < 0.5) {
    return;
  }

  // Golpe Especial tem prioridade de hitbox sobre socos normais / guarda
  const defGloves = [defGeom.topArm.glove, defGeom.bottomArm.glove];
  const interceptsGuardFront =
    !isSpecial &&
    defGloves.some((defGlove) => {
      const overlapsGlove = circlesOverlap(atkGlove, gloveRadius * 0.9, defGlove, gloveRadius * 0.9);
      if (!overlapsGlove) return false;
      return Math.abs(defGlove.y - atkGlove.y) < 14;
    });

  if (hitsNose && !interceptsGuardFront) {
    attacker.punch.hitResolved = true;

    // Escudo de Água de Coco (Rogue-Lite): absorve o golpe sem pontuar
    if (defender.combatMods.shieldHitsRemaining > 0) {
      defender.combatMods.shieldHitsRemaining -= 1;
      defender.hitFlashTimer = 0.2;
      defender.knockbackVx = attacker.facing * FIGHTER_CONSTANTS.blockPushSpeed * 1.4;
      state.floatingEffects.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y - 24,
        vy: -55,
        text: 'ESCUDO!',
        color: '#38BDF8',
        elapsed: 0,
        duration: 0.78,
        scale: 1.25,
      });
      state.impactSparks.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y,
        color: '#38BDF8',
        radius: 30,
        elapsed: 0,
        duration: 0.22,
      });
      state.events.push({
        type: 'blocked',
        attackerId: attacker.id,
        defenderId: defender.id,
        x: defGeom.nose.x,
        y: defGeom.nose.y,
      });
      return;
    }

    if (isSpecial) {
      const special = getActiveSpecialConfig(attacker);

      // Especial 2 do Atari ("Ping Pong"): primeiro golpe abre janela de combo alternado com magnetismo Y!
      if (special.effectType === 'atari_ping_pong') {
        const firstPts = 3;
        attacker.score = Math.min(KO_SCORE, attacker.score + firstPts);
        attacker.specialHits += 1;

        defender.stunTimer = 0.54;
        defender.hitFlashTimer = 0.22;
        defender.punch.active = false;
        cancelSpecial(defender, state);

        // Recuo curto para manter o oponente na zona de Ping Pong
        defender.knockbackVx = attacker.facing * 95;
        defender.knockbackVy = 0;

        const nextArm: ArmSide = attacker.punch.arm === 'top' ? 'bottom' : 'top';
        const targetShoulderOffsetY =
          nextArm === 'top' ? -FIGHTER_CONSTANTS.shoulderOffsetY : FIGHTER_CONSTANTS.shoulderOffsetY;
        attacker.pingPongComboCount = 1;
        attacker.pingPongNextArm = nextArm;
        attacker.pingPongWindowTotal = 0.36;
        attacker.pingPongWindowTimer = 0.36;
        attacker.pingPongMagnetY = Math.max(
          RING.top + FIGHTER_CONSTANTS.ropeMarginY,
          Math.min(RING.bottom - FIGHTER_CONSTANTS.ropeMarginY, attacker.y + targetShoulderOffsetY)
        );

        addSpecialMeter(defender, FIGHTER_CONSTANTS.specialGainTakenHit, state);
        state.shakeTimer = 0.16;
        state.shakeIntensity = 7;

        state.floatingEffects.push({
          x: defGeom.nose.x,
          y: defGeom.nose.y - 22,
          vy: -62,
          text: 'PING!',
          color: '#FFFFFF',
          elapsed: 0,
          duration: 0.75,
          scale: 1.45,
        });

        // Flash quadrado branco puro (8-bit) + partículas pixeladas
        for (let i = 0; i < 10; i++) {
          const angle = (Math.random() - 0.5) * Math.PI * 1.4 + (attacker.facing > 0 ? 0 : Math.PI);
          const speed = 95 + Math.random() * 170;
          state.particles.push({
            x: defGeom.nose.x,
            y: defGeom.nose.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rotation: 0,
            spin: 0,
            size: i === 0 ? 16 : 5 + Math.random() * 4,
            color: '#FFFFFF',
            shape: 'pixel_square',
            elapsed: 0,
            duration: i === 0 ? 0.14 : 0.28 + Math.random() * 0.14,
          });
        }

        state.events.push({
          type: 'ping_pong_hit',
          attackerId: attacker.id,
          defenderId: defender.id,
          comboCount: 1,
          x: defGeom.nose.x,
          y: defGeom.nose.y,
        });

        if (attacker.score >= KO_SCORE) {
          attacker.pingPongWindowTimer = 0;
          attacker.pingPongNextArm = null;
          attacker.pingPongMagnetY = null;
          state.status = 'ko';
          state.winnerId = attacker.id;
          state.winReason = 'ko';
          state.matchEndDelay = 1.0;
          cancelSpecial(state.fighters[0], state);
          cancelSpecial(state.fighters[1], state);
          state.events.push({ type: 'ko', winnerId: attacker.id });
        }
        return;
      }

      const points = Math.max(
        1,
        Math.round(special.damagePoints + attacker.combatMods.specialDamageBonus)
      );
      attacker.score = Math.min(KO_SCORE, attacker.score + points);
      attacker.specialHits += 1;
      state.lastScoringHitWasSpecial = true;

      // Especial 1 do Atari ("Glitch"): ativa intangibilidade de 1.5s + partículas de falha de cartucho
      if (special.effectType === 'atari_glitch') {
        attacker.isIntangible = true;
        attacker.intangibleTimer = 1.5;
        attacker.specialRetreatDone = true;
        const glitchPalette = ['#00FF88', '#FF0055', '#000000', '#FFFFFF'];
        for (let i = 0; i < 14; i++) {
          const angle = (Math.random() - 0.5) * Math.PI * 1.6 + (attacker.facing > 0 ? 0 : Math.PI);
          const speed = 90 + Math.random() * 190;
          state.particles.push({
            x: defGeom.nose.x + (Math.random() - 0.5) * 16,
            y: defGeom.nose.y + (Math.random() - 0.5) * 16,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rotation: 0,
            spin: 0,
            size: 5 + Math.random() * 6,
            color: glitchPalette[i % glitchPalette.length],
            shape: 'pixel_square',
            elapsed: 0,
            duration: 0.34 + Math.random() * 0.2,
          });
        }
      }

      // Breve stun extra ("ofuscado pelo flash") no Soco Fotográfico do All-Z, escalado por Rapadura com Queijo
      const rawSpecialStun =
        special.effectType === 'camera_flash_punch'
          ? FIGHTER_CONSTANTS.specialStunDuration + 0.22
          : FIGHTER_CONSTANTS.specialStunDuration;
      defender.stunTimer = rawSpecialStun * defender.combatMods.stunDurationMultiplier;
      defender.hitFlashTimer = special.effectType === 'camera_flash_punch' ? 0.45 : 0.34;
      defender.punch.active = false;
      cancelSpecial(defender, state);

      const knockSpeed =
        special.effectType === 'roar_heavy' ||
        special.effectType === 'tidal_wave' ||
        special.effectType === 'gavel_slam' ||
        special.effectType === 'comeback_uppercut' ||
        special.effectType === 'crimson_vortex' ||
        special.effectType === 'grau_blood_strike' ||
        special.effectType === 'ritalina_focus_rush' ||
        special.effectType === 'camera_flash_punch' ||
        special.effectType === 'aura_67_chaos'
          ? FIGHTER_CONSTANTS.roarHeavyKnockbackSpeed
          : FIGHTER_CONSTANTS.specialKnockbackSpeed;
      defender.knockbackVx = attacker.facing * knockSpeed;
      defender.knockbackVy = (defender.y - attacker.y) * 1.8;

      // Easter egg de rivalidade: Bigode entra em pânico cômico ao levar o Soco 67 do Cadu!
      if (
        special.effectType === 'aura_67_chaos' &&
        attacker.profile.id === 'cadu' &&
        defender.profile.id === 'bigode'
      ) {
        defender.fearTimer = 1.9;
      }

      // Murim ("dash_retreat"): ao acertar, já dispara a fuga pra trás imediatamente
      if (special.effectType === 'dash_retreat' && !attacker.specialRetreatDone) {
        attacker.specialRetreatDone = true;
        attacker.knockbackVx = -attacker.facing * 460;
        spawnSpecialParticles(state, attacker.x, attacker.y, attacker.facing, 'dash_retreat', special.color);
      }

      // Defensor ganha carga de virada ao levar golpe
      addSpecialMeter(defender, FIGHTER_CONSTANTS.specialGainTakenHit, state);

      state.shakeTimer =
        special.effectType === 'gavel_slam'
          ? 0.44
          : special.effectType === 'roar_heavy' ||
              special.effectType === 'crimson_vortex' ||
              special.effectType === 'grau_blood_strike' ||
              special.effectType === 'ritalina_focus_rush'
            ? 0.36
            : 0.28;
      state.shakeIntensity =
        special.effectType === 'gavel_slam'
          ? 19
          : special.effectType === 'roar_heavy' ||
              special.effectType === 'crimson_vortex' ||
              special.effectType === 'grau_blood_strike' ||
              special.effectType === 'ritalina_focus_rush'
            ? 14
            : 11;

      state.floatingEffects.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y - 20,
        vy: -68,
        text: `+${points}!`,
        color: special.color,
        elapsed: 0,
        duration: 0.9,
        scale: 1.55,
      });

      state.impactSparks.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y,
        color: special.color,
        radius:
          special.effectType === 'gavel_slam'
            ? 54
            : special.effectType === 'roar_heavy' ||
                special.effectType === 'comeback_uppercut' ||
                special.effectType === 'crimson_vortex' ||
                special.effectType === 'grau_blood_strike' ||
                special.effectType === 'ritalina_focus_rush' ||
                special.effectType === 'camera_flash_punch' ||
                special.effectType === 'aura_67_chaos'
              ? 46
              : 38,
        elapsed: 0,
        duration: 0.26,
      });

      spawnSpecialParticles(
        state,
        defGeom.nose.x,
        defGeom.nose.y,
        attacker.facing,
        special.effectType,
        special.color
      );

      state.events.push({
        type: 'special_hit',
        attackerId: attacker.id,
        defenderId: defender.id,
        points,
        color: special.color,
        x: defGeom.nose.x,
        y: defGeom.nose.y,
      });

      if (attacker.score >= KO_SCORE) {
        state.status = 'ko';
        state.winnerId = attacker.id;
        state.winReason = 'ko';
        cancelSpecial(state.fighters[0], state);
        cancelSpecial(state.fighters[1], state);
        state.matchEndDelay = 1.05;
        state.events.push({ type: 'ko', winnerId: attacker.id });
      }
      return;
    }

    const basePoints: 1 | 2 = attacker.punch.kind === 'short' ? 2 : 1;
    const expandedCounterWindow =
      attacker.combatMods.counterHitBonusMultiplier > 1 &&
      defender.specialActive &&
      defender.punch.elapsed <= defender.punch.duration * 0.82;
    const isCounterHit =
      (defender.specialActive && defender.specialPhase !== 'recovery') || expandedCounterWindow;
    const counterBonusPoints = isCounterHit
      ? Math.max(1, Math.round(attacker.combatMods.counterHitBonusMultiplier))
      : 0;
    const points = basePoints + attacker.combatMods.normalDamageBonus + counterBonusPoints;

    attacker.score = Math.min(KO_SCORE, attacker.score + points);
    state.lastScoringHitWasSpecial = false;
    if (basePoints === 2) {
      attacker.heavyHits += 1;
    } else {
      attacker.lightHits += 1;
    }

    // Enche o medidor de especial do atacante (+12% em 1pt, +20% em 2pts, +15% bônus em Counter Hit) e do defensor (+10%)
    const baseMeterGain =
      basePoints === 2
        ? FIGHTER_CONSTANTS.specialGainHeavyHit
        : FIGHTER_CONSTANTS.specialGainLightHit;
    const counterMeterGain =
      FIGHTER_CONSTANTS.counterSpecialGainBonus * attacker.combatMods.counterHitBonusMultiplier;
    addSpecialMeter(
      attacker,
      isCounterHit ? baseMeterGain + counterMeterGain : baseMeterGain,
      state
    );
    addSpecialMeter(defender, FIGHTER_CONSTANTS.specialGainTakenHit, state);

    defender.punch.active = false;
    cancelSpecial(defender, state);

    if (isCounterHit) {
      const counterStun =
        FIGHTER_CONSTANTS.counterStunDuration *
        attacker.combatMods.counterHitBonusMultiplier *
        defender.combatMods.stunDurationMultiplier;
      defender.stunTimer = counterStun;
      defender.counterStunTimer = counterStun;
      defender.hitFlashTimer = 0.36;
      state.counterHitFreezeTimer = FIGHTER_CONSTANTS.counterHitFreezeDuration;
      state.counterHitBannerTimer = 0.92;
      state.counterHitAttackerId = attacker.id;
    } else {
      defender.stunTimer = Math.max(
        defender.stunTimer,
        FIGHTER_CONSTANTS.stunDuration * defender.combatMods.stunDurationMultiplier
      );
      defender.hitFlashTimer = 0.22;
    }

    const knockSpeed = isCounterHit
      ? FIGHTER_CONSTANTS.shortKnockbackSpeed * 1.15
      : basePoints === 2
        ? FIGHTER_CONSTANTS.shortKnockbackSpeed
        : FIGHTER_CONSTANTS.longKnockbackSpeed;
    defender.knockbackVx = attacker.facing * knockSpeed;
    defender.knockbackVy = (defender.y - attacker.y) * 1.4;

    state.shakeTimer = isCounterHit ? 0.24 : basePoints === 2 ? 0.2 : 0.09;
    state.shakeIntensity = isCounterHit ? 11 : basePoints === 2 ? 7.5 : 3.2;

    if (isCounterHit) {
      state.floatingEffects.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y - 34,
        vy: -52,
        text: 'COUNTER HIT!',
        color: '#ff9f1c',
        elapsed: 0,
        duration: 0.9,
        scale: 1.35,
      });
      state.floatingEffects.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y - 12,
        vy: -64,
        text: `+${points}`,
        color: '#ffd166',
        elapsed: 0,
        duration: 0.8,
        scale: 1.35,
      });
    } else {
      state.floatingEffects.push({
        x: defGeom.nose.x,
        y: defGeom.nose.y - 16,
        vy: -58,
        text: basePoints === 2 ? '+2' : '+1',
        color: basePoints === 2 ? '#ffd166' : '#ffffff',
        elapsed: 0,
        duration: 0.68,
        scale: basePoints === 2 ? 1.3 : 1.0,
      });
    }

    state.impactSparks.push({
      x: defGeom.nose.x,
      y: defGeom.nose.y,
      color: isCounterHit ? '#ff9f1c' : basePoints === 2 ? '#ffd166' : '#ff6b6b',
      radius: isCounterHit ? 38 : basePoints === 2 ? 24 : 15,
      elapsed: 0,
      duration: isCounterHit ? 0.26 : 0.18,
    });

    spawnImpactParticles(
      state,
      defGeom.nose.x,
      defGeom.nose.y,
      attacker.facing,
      isCounterHit || basePoints === 2 ? 'heavy' : 'light'
    );

    if (isCounterHit) {
      state.events.push({
        type: 'counter_hit',
        attackerId: attacker.id,
        defenderId: defender.id,
        points,
        x: defGeom.nose.x,
        y: defGeom.nose.y,
      });
    } else {
      state.events.push({
        type: 'nose_hit',
        attackerId: attacker.id,
        defenderId: defender.id,
        points: basePoints,
        x: defGeom.nose.x,
        y: defGeom.nose.y,
      });
    }

    if (attacker.score >= KO_SCORE) {
      state.status = 'ko';
      state.winnerId = attacker.id;
      state.winReason = 'ko';
      cancelSpecial(state.fighters[0], state);
      cancelSpecial(state.fighters[1], state);
      state.matchEndDelay = 1.05;
      state.events.push({ type: 'ko', winnerId: attacker.id });
    }
    return;
  }

  // 2. Se não acertou o nariz, verifica bloqueio/empurrão nos braços, luvas ou ombros
  const guardHitRadius = gloveRadius * 0.78;
  const hitsGuardOrArms =
    circlesOverlap(atkGlove, guardHitRadius, defGeom.topArm.glove, guardHitRadius) ||
    circlesOverlap(atkGlove, guardHitRadius, defGeom.bottomArm.glove, guardHitRadius) ||
    circlesOverlap(atkGlove, guardHitRadius, defGeom.topArm.elbow, 8) ||
    circlesOverlap(atkGlove, guardHitRadius, defGeom.bottomArm.elbow, 8) ||
    circlesOverlap(atkGlove, guardHitRadius, defGeom.topArm.shoulder, 10) ||
    circlesOverlap(atkGlove, guardHitRadius, defGeom.bottomArm.shoulder, 10) ||
    circleOverlapsEllipse(
      atkGlove,
      gloveRadius * 0.75,
      { x: defender.x, y: defender.y },
      FIGHTER_CONSTANTS.torsoRadiusX,
      FIGHTER_CONSTANTS.torsoRadiusY
    );

  if (hitsGuardOrArms) {
    attacker.punch.hitResolved = true;
    attacker.punch.wasBlocked = true;

    // Empurra levemente sem pontuar e sem stun
    defender.knockbackVx += attacker.facing * FIGHTER_CONSTANTS.blockPushSpeed;

    state.impactSparks.push({
      x: atkGlove.x,
      y: atkGlove.y,
      color: '#cbd5e1',
      radius: 12,
      elapsed: 0,
      duration: 0.14,
    });

    spawnImpactParticles(state, atkGlove.x, atkGlove.y, attacker.facing, 'block');

    state.events.push({
      type: 'blocked',
      attackerId: attacker.id,
      defenderId: defender.id,
      x: atkGlove.x,
      y: atkGlove.y,
    });
  }
}

function stepFighter(
  fighter: Fighter,
  opponent: Fighter,
  input: FighterInput,
  dt: number,
  state: GameState
): void {
  if (fighter.stunTimer > 0) {
    fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  }
  if (fighter.counterStunTimer > 0) {
    fighter.counterStunTimer = Math.max(0, fighter.counterStunTimer - dt);
  }
  if (fighter.hitFlashTimer > 0) {
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  }
  if (fighter.fearTimer > 0) {
    fighter.fearTimer = Math.max(0, fighter.fearTimer - dt);
  }
  if (fighter.headReaction) {
    fighter.headReaction.elapsed += dt;
    if (fighter.headReaction.elapsed >= fighter.headReaction.duration) {
      fighter.headReaction = null;
    }
  }
  if (fighter.punchCooldownTimer > 0) {
    fighter.punchCooldownTimer = Math.max(0, fighter.punchCooldownTimer - dt);
  }
  if (fighter.intangibleTimer > 0) {
    fighter.intangibleTimer = Math.max(0, fighter.intangibleTimer - dt);
    if (fighter.intangibleTimer <= 0) {
      fighter.isIntangible = false;
    }
  }

  // Segurança: se o lutador está em stun ou sem soco especial ativo, garante limpeza imediata
  if (
    fighter.specialActive &&
    (fighter.stunTimer > 0 || !fighter.punch.active || fighter.punch.kind !== 'special')
  ) {
    cancelSpecial(fighter, state);
  }

  // Avança animação do soco (normal ou especial)
  if (fighter.punch.active) {
    fighter.punch.elapsed += dt;

    if (fighter.specialActive) {
      fighter.specialTimer = Math.max(0, fighter.punch.duration - fighter.punch.elapsed);
      const frac = fighter.punch.elapsed / Math.max(0.001, fighter.punch.duration);
      fighter.specialPhase = frac < 0.2 ? 'windup' : frac <= 0.78 ? 'active' : 'recovery';
      fighter.specialHitboxActive = isPunchActiveHitWindow(fighter.punch);

      const activeSpec = getActiveSpecialConfig(fighter);
      if (activeSpec.effectType === 'crab_stealth' && fighter.stunTimer <= 0) {
        if (frac >= 0.2 && frac < 0.72) {
          // Fase furtiva (~0.36–0.45s): semi-transparente deslizando em zigue-zague lateral e fechando no nariz do rival
          fighter.stealthAlpha = 0.35;
          const dxToOpp = opponent.x - fighter.x;
          const dyToOpp = opponent.y - fighter.y;
          const settle = 1 - Math.max(0, (frac - 0.52) / 0.2);
          const zigzagY = Math.sin(frac * Math.PI * 6) * 260 * settle;
          if (Math.abs(dxToOpp) > 84) {
            fighter.x += Math.sign(dxToOpp || fighter.facing) * 260 * dt;
          }
          fighter.y += (zigzagY + Math.max(-220, Math.min(220, dyToOpp * 4.2))) * dt;
          if (Math.random() < 0.45) {
            state.particles.push({
              x: fighter.x + (Math.random() - 0.5) * 24,
              y: fighter.y + (Math.random() - 0.5) * 24,
              vx: -fighter.facing * (35 + Math.random() * 45),
              vy: (Math.random() - 0.5) * 40,
              rotation: 0,
              spin: 3,
              size: 4 + Math.random() * 3.5,
              color: Math.random() < 0.5 ? '#90E0EF' : '#cbd5e1',
              shape: 'dust',
              elapsed: 0,
              duration: 0.26,
              specialOwnerId: fighter.id,
            });
          }
        } else {
          // Preparação (vulnerável a Counter Hit) ou Reaparição para o soco-garra!
          fighter.stealthAlpha = 1.0;
        }
      } else {
        fighter.stealthAlpha = 1.0;
      }

      if (activeSpec.effectType === 'tidal_wave' && fighter.stunTimer <= 0 && frac >= 0.2 && frac <= 0.9) {
        const waveProg = Math.min(1, Math.max(0, (frac - 0.2) / 0.7));
        const waveX = fighter.x + fighter.facing * (54 + waveProg * 360);
        if (Math.random() < 0.65) {
          state.particles.push({
            x: waveX + (Math.random() - 0.5) * 22,
            y: fighter.y + (Math.random() - 0.5) * 86,
            vx: fighter.facing * (60 + Math.random() * 90),
            vy: (Math.random() - 0.5) * 65,
            rotation: Math.random() * Math.PI,
            spin: 5,
            size: 4.5 + Math.random() * 4,
            color: Math.random() < 0.45 ? '#ffffff' : '#90E0EF',
            shape: Math.random() < 0.5 ? 'dust' : 'dot',
            elapsed: 0,
            duration: 0.32,
            specialOwnerId: fighter.id,
          });
        }
      }
    }

    // Denilson ("drumstick_melody"): sequência rápida de 2 golpes alternados (virada de bateria com 2 baquetas)
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      !fighter.specialRetreatDone &&
      fighter.profile.special?.effectType === 'drumstick_melody' &&
      fighter.punch.elapsed >= fighter.punch.duration * 0.44
    ) {
      fighter.specialRetreatDone = true;
      fighter.punch.arm = fighter.punch.arm === 'top' ? 'bottom' : 'top';
      // Dispara rajada frontal em leque de notas musicais e baquetas
      const geom = getFighterGeometry(fighter);
      const g = fighter.punch.arm === 'top' ? geom.topArm.glove : geom.bottomArm.glove;
      const glyphs = ['♪', '♫', '♩', '♬'];
      const noteColors = ['#38BDF8', '#FFD700', '#F472B6', '#4ADE80'];
      for (let i = 0; i < 8; i++) {
        const fanAngle = (fighter.facing > 0 ? 0 : Math.PI) + ((i / 7) - 0.5) * 0.95;
        const speed = 190 + Math.random() * 130;
        const isStick = i % 3 === 0;
        state.particles.push({
          x: g.x,
          y: g.y,
          vx: Math.cos(fanAngle) * speed,
          vy: Math.sin(fanAngle) * speed,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() < 0.5 ? -1 : 1) * (isStick ? 16 : 7),
          size: isStick ? 10 : 13,
          color: isStick ? '#f59e0b' : noteColors[i % noteColors.length],
          shape: isStick ? 'drumstick' : 'note',
          glyph: isStick ? undefined : glyphs[i % glyphs.length],
          elapsed: 0,
          duration: 0.52 + Math.random() * 0.2,
          specialOwnerId: fighter.id,
        });
      }
    }

    // Cadu ("aura_67_chaos"): farma aura com números "67" e confete durante o especial (limpo no cancelSpecial)
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      fighter.profile.special?.effectType === 'aura_67_chaos' &&
      Math.random() < 0.35
    ) {
      const palette = ['#EC4899', '#FACC15', '#38BDF8', '#4ADE80', '#A855F7'];
      const is67 = Math.random() < 0.45;
      state.particles.push({
        x: fighter.x + (Math.random() - 0.5) * 52,
        y: fighter.y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 45,
        vy: -(75 + Math.random() * 65),
        rotation: (Math.random() - 0.5) * 0.4,
        spin: is67 ? 0 : (Math.random() - 0.5) * 10,
        size: is67 ? 12 : 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: is67 ? 'note' : 'bill',
        glyph: is67 ? '67' : undefined,
        elapsed: 0,
        duration: 0.42 + Math.random() * 0.18,
        specialOwnerId: fighter.id,
      });
    }

    // All-Z ("camera_flash_punch"): dispara rajada de brilhos/lentes ao acionar o flash em 0.15s
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      !fighter.specialRetreatDone &&
      fighter.profile.special?.effectType === 'camera_flash_punch' &&
      fighter.punch.elapsed >= 0.15
    ) {
      fighter.specialRetreatDone = true;
      const geom = getFighterGeometry(fighter);
      const g = fighter.punch.arm === 'top' ? geom.topArm.glove : geom.bottomArm.glove;
      for (let i = 0; i < 10; i++) {
        const angle = (fighter.facing > 0 ? 0 : Math.PI) + ((i / 9) - 0.5) * 1.1;
        const speed = 170 + Math.random() * 140;
        state.particles.push({
          x: g.x,
          y: g.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rotation: Math.random() * Math.PI * 2,
          spin: 11,
          size: i % 2 === 0 ? 8 : 4.5,
          color: i % 3 === 0 ? '#FFFFFF' : '#FDE047',
          shape: i % 2 === 0 ? 'star' : 'dot',
          elapsed: 0,
          duration: 0.34 + Math.random() * 0.16,
          specialOwnerId: fighter.id,
        });
      }
    }

    // Gabiru ("ritalina_focus_rush"): após ~0.15s de distração ("?"), acende o HIPERFOCO e dispara investida veloz!
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      !fighter.specialRetreatDone &&
      fighter.profile.special?.effectType === 'ritalina_focus_rush' &&
      fighter.punch.elapsed >= 0.15
    ) {
      fighter.specialRetreatDone = true;
      fighter.dashVelocity = fighter.facing * 520;
      fighter.knockbackVx = fighter.dashVelocity;
      for (let i = 0; i < 10; i++) {
        state.particles.push({
          x: fighter.x - fighter.facing * (8 + Math.random() * 14),
          y: fighter.y + (Math.random() - 0.5) * 40,
          vx: -fighter.facing * (120 + Math.random() * 160),
          vy: (Math.random() - 0.5) * 60,
          rotation: Math.random() * Math.PI * 2,
          spin: 12,
          size: i % 2 === 0 ? 7 : 4.5,
          color: i % 3 === 0 ? '#FFFFFF' : '#06B6D4',
          shape: i % 2 === 0 ? 'star' : 'dot',
          elapsed: 0,
          duration: 0.32 + Math.random() * 0.16,
          specialOwnerId: fighter.id,
        });
      }
    }

    // Atari ("atari_glitch"): ativa 1.5s de intangibilidade logo após desferir o golpe (mesmo errando)
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      !fighter.specialRetreatDone &&
      getActiveSpecialConfig(fighter).effectType === 'atari_glitch' &&
      fighter.punch.elapsed >= fighter.punch.duration * 0.28
    ) {
      fighter.specialRetreatDone = true;
      fighter.isIntangible = true;
      fighter.intangibleTimer = 1.5;
    }

    // Efeito característico do Murim ("dash_retreat"): mesmo errando, foge para trás após o golpe com poeira
    if (
      fighter.specialActive &&
      !fighter.specialRetreatDone &&
      fighter.profile.special?.effectType === 'dash_retreat' &&
      fighter.punch.elapsed >= fighter.punch.duration * 0.56
    ) {
      fighter.specialRetreatDone = true;
      fighter.dashVelocity = -fighter.facing * 460;
      fighter.knockbackVx = fighter.dashVelocity;
      spawnSpecialParticles(
        state,
        fighter.x,
        fighter.y,
        fighter.facing,
        'dash_retreat',
        fighter.profile.special.color
      );
    }

    // Rastro contínuo de fumaça/faíscas para Momó (fireball), notas para Bigode (trickster) e moedas para Juju
    if (
      fighter.specialActive &&
      fighter.stunTimer <= 0 &&
      fighter.punch.elapsed > fighter.punch.duration * 0.22 &&
      fighter.punch.elapsed < fighter.punch.duration * 0.65 &&
      Math.random() < 0.35
    ) {
      const geom = getFighterGeometry(fighter);
      const g = fighter.punch.arm === 'top' ? geom.topArm.glove : geom.bottomArm.glove;
      const eff = fighter.profile.special?.effectType;
      if (eff === 'fireball') {
        state.particles.push({
          x: g.x - fighter.facing * 8,
          y: g.y + (Math.random() - 0.5) * 12,
          vx: -fighter.facing * (40 + Math.random() * 50),
          vy: (Math.random() - 0.5) * 35,
          rotation: Math.random() * Math.PI,
          spin: 4,
          size: 5 + Math.random() * 4,
          color: Math.random() < 0.5 ? '#FF9500' : '#94a3b8',
          shape: Math.random() < 0.5 ? 'dot' : 'dust',
          elapsed: 0,
          duration: 0.26,
          specialOwnerId: fighter.id,
        });
      } else if (eff === 'trickster') {
        state.particles.push({
          x: g.x,
          y: g.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 60,
          vy: -30 - Math.random() * 40,
          rotation: Math.random() * Math.PI,
          spin: 8,
          size: 7,
          color: Math.random() < 0.5 ? '#4ade80' : '#FFD700',
          shape: Math.random() < 0.5 ? 'bill' : 'star',
          elapsed: 0,
          duration: 0.42,
          specialOwnerId: fighter.id,
        });
      } else if (eff === 'drumstick_melody') {
        const glyphs = ['♪', '♫', '♩', '♬'];
        const noteColors = ['#38BDF8', '#FFD700', '#F472B6', '#4ADE80'];
        const isStick = Math.random() < 0.35;
        const angle = (fighter.facing > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.85;
        const speed = 165 + Math.random() * 140;
        state.particles.push({
          x: g.x,
          y: g.y + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() < 0.5 ? -1 : 1) * (isStick ? 15 : 6),
          size: isStick ? 9.5 : 12.5,
          color: isStick ? '#f59e0b' : noteColors[Math.floor(Math.random() * noteColors.length)],
          shape: isStick ? 'drumstick' : 'note',
          glyph: isStick ? undefined : glyphs[Math.floor(Math.random() * glyphs.length)],
          elapsed: 0,
          duration: 0.48 + Math.random() * 0.2,
          specialOwnerId: fighter.id,
        });
      } else if (eff === 'coin_shower') {
        // Moedas douradas saltando continuamente da luva durante o Soco da Riqueza
        for (let c = 0; c < 2; c++) {
          const spread = (Math.random() - 0.5) * 1.4;
          const baseAngle = (fighter.facing > 0 ? 0 : Math.PI) + spread;
          const speed = 95 + Math.random() * 145;
          state.particles.push({
            x: g.x + (Math.random() - 0.5) * 8,
            y: g.y + (Math.random() - 0.5) * 10,
            vx: Math.cos(baseAngle) * speed,
            vy: Math.sin(baseAngle) * speed - 35,
            rotation: Math.random() * Math.PI * 2,
            spin: (Math.random() < 0.5 ? -1 : 1) * (11 + Math.random() * 9),
            size: 6 + Math.random() * 2.6,
            color: Math.random() < 0.25 ? '#fef08a' : '#FFD700',
            shape: 'coin',
            elapsed: 0,
            duration: 0.52 + Math.random() * 0.22,
            specialOwnerId: fighter.id,
          });
        }
      }
    }

    if (fighter.punch.elapsed >= fighter.punch.duration) {
      const wasSpecialPunch = fighter.specialActive || fighter.punch.kind === 'special';
      fighter.punch.active = false;
      fighter.punchCooldownTimer =
        FIGHTER_CONSTANTS.punchCooldown * fighter.combatMods.punchCooldownMultiplier;
      if (wasSpecialPunch) {
        // Preserva o buff pós-golpe do Atari apenas na conclusão natural do golpe (cancelSpecial limpa em Counter Hit/KO/restart)
        const keepIntangible = fighter.isIntangible && fighter.intangibleTimer > 0;
        const keepIntangibleTimer = fighter.intangibleTimer;
        const keepPingPong = fighter.pingPongWindowTimer > 0;
        const keepPPWindow = fighter.pingPongWindowTimer;
        const keepPPNextArm = fighter.pingPongNextArm;
        const keepPPCombo = fighter.pingPongComboCount;
        const keepPPMagnetY = fighter.pingPongMagnetY;

        cancelSpecial(fighter, state);

        if (keepIntangible) {
          fighter.isIntangible = true;
          fighter.intangibleTimer = keepIntangibleTimer;
        }
        if (keepPingPong) {
          fighter.pingPongWindowTimer = keepPPWindow;
          fighter.pingPongNextArm = keepPPNextArm;
          fighter.pingPongComboCount = keepPPCombo;
          fighter.pingPongMagnetY = keepPPMagnetY;
        }
      }
    }
  }

  // Especial 2 do Atari ("Ping Pong"): magnetismo Y automático + janela de timing (~0.35s) para encadear 3 a 5 golpes alternados!
  let pingPongConsumedPunch = false;
  if (fighter.pingPongWindowTimer > 0 && fighter.stunTimer <= 0) {
    // Puxa suavemente o eixo Y do oponente para alinhar com a próxima mão do Atari
    if (fighter.pingPongMagnetY !== null) {
      const pull = Math.min(1, dt * 16);
      opponent.y += (fighter.pingPongMagnetY - opponent.y) * pull;
      // Mantém o oponente a curta distância de trocação na frente do Atari
      const idealOppX = Math.max(
        RING.left + FIGHTER_CONSTANTS.ropeMarginX,
        Math.min(RING.right - FIGHTER_CONSTANTS.ropeMarginX, fighter.x + fighter.facing * 86)
      );
      opponent.x += (idealOppX - opponent.x) * Math.min(1, dt * 10);
    }

    const windowElapsed = fighter.pingPongWindowTotal - fighter.pingPongWindowTimer;
    fighter.pingPongWindowTimer = Math.max(0, fighter.pingPongWindowTimer - dt);

    if (input.punchPressed) {
      pingPongConsumedPunch = true;
      if (windowElapsed < 0.055) {
        // Apertou cedo demais: encerra a sequência imediatamente
        fighter.pingPongWindowTimer = 0;
        fighter.pingPongNextArm = null;
        fighter.pingPongComboCount = 0;
        fighter.pingPongMagnetY = null;
      } else {
        // Timing perfeito! Desfere o próximo golpe alternado da sequência Ping Pong
        // Encerra a fase inicial do especial antes de trocar punch.kind para 'short', evitando cancelar a janela de combo
        if (fighter.specialActive) {
          fighter.specialActive = false;
          fighter.activeSpecialVariant = 0;
          fighter.specialTimer = 0;
          fighter.specialPhase = 'none';
          fighter.specialHitboxActive = false;
          if (state.activeSpecialPlayerId === fighter.id) {
            state.activeSpecialPlayerId = 0;
          }
          if (state.specialEffect && state.specialEffect.attackerId === fighter.id) {
            state.specialEffect = null;
          }
        }
        const nextCombo = fighter.pingPongComboCount + 1;
        const strikeArm: ArmSide = fighter.pingPongNextArm ?? fighter.nextArm;
        fighter.pingPongComboCount = nextCombo;
        fighter.nextArm = strikeArm === 'top' ? 'bottom' : 'top';
        fighter.punch = {
          active: true,
          arm: strikeArm,
          kind: 'short',
          elapsed: 0,
          duration: 0.14,
          hitResolved: true,
          wasBlocked: false,
        };
        fighter.punchCooldownTimer = 0;

        const isFinisher = nextCombo >= 5;
        const pts = isFinisher ? 3 : 2;
        fighter.score = Math.min(KO_SCORE, fighter.score + pts);
        fighter.specialHits += 1;

        const defGeom = getFighterGeometry(opponent);
        opponent.hitFlashTimer = 0.24;
        opponent.punch.active = false;
        cancelSpecial(opponent, state);

        if (isFinisher) {
          opponent.stunTimer = FIGHTER_CONSTANTS.specialStunDuration;
          opponent.knockbackVx = fighter.facing * FIGHTER_CONSTANTS.roarHeavyKnockbackSpeed;
          opponent.knockbackVy = (opponent.y - fighter.y) * 1.4;
          fighter.pingPongWindowTimer = 0;
          fighter.pingPongNextArm = null;
          fighter.pingPongComboCount = 0;
          fighter.pingPongMagnetY = null;
          state.shakeTimer = 0.28;
          state.shakeIntensity = 12;
        } else {
          opponent.stunTimer = 0.5;
          opponent.knockbackVx = fighter.facing * 85;
          opponent.knockbackVy = 0;
          const upcomingArm: ArmSide = strikeArm === 'top' ? 'bottom' : 'top';
          const shoulderOffY =
            upcomingArm === 'top'
              ? -FIGHTER_CONSTANTS.shoulderOffsetY
              : FIGHTER_CONSTANTS.shoulderOffsetY;
          fighter.pingPongNextArm = upcomingArm;
          fighter.pingPongWindowTotal = 0.35;
          fighter.pingPongWindowTimer = 0.35;
          fighter.pingPongMagnetY = Math.max(
            RING.top + FIGHTER_CONSTANTS.ropeMarginY,
            Math.min(RING.bottom - FIGHTER_CONSTANTS.ropeMarginY, fighter.y + shoulderOffY)
          );
          state.shakeTimer = 0.12;
          state.shakeIntensity = 6;
        }

        const label =
          nextCombo === 2
            ? 'PONG!'
            : isFinisher
              ? `PING-PONG x${nextCombo}!`
              : `PING-PONG x${nextCombo}!`;
        state.floatingEffects.push({
          x: defGeom.nose.x,
          y: defGeom.nose.y - 22,
          vy: -68,
          text: label,
          color: '#FFFFFF',
          elapsed: 0,
          duration: 0.78,
          scale: isFinisher ? 1.65 : 1.4,
        });

        // Flash quadrado branco puro (8-bit) + partículas pixeladas
        const pCount = isFinisher ? 14 : 9;
        for (let i = 0; i < pCount; i++) {
          const angle = (Math.random() - 0.5) * Math.PI * 1.5 + (fighter.facing > 0 ? 0 : Math.PI);
          const speed = (isFinisher ? 130 : 95) + Math.random() * 185;
          state.particles.push({
            x: defGeom.nose.x,
            y: defGeom.nose.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            rotation: 0,
            spin: 0,
            size: i === 0 ? (isFinisher ? 22 : 16) : 5 + Math.random() * 4,
            color: '#FFFFFF',
            shape: 'pixel_square',
            elapsed: 0,
            duration: i === 0 ? 0.14 : 0.28 + Math.random() * 0.14,
          });
        }

        state.events.push({
          type: 'ping_pong_hit',
          attackerId: fighter.id,
          defenderId: opponent.id,
          comboCount: nextCombo,
          x: defGeom.nose.x,
          y: defGeom.nose.y,
        });

        if (fighter.score >= KO_SCORE) {
          fighter.pingPongWindowTimer = 0;
          fighter.pingPongNextArm = null;
          fighter.pingPongComboCount = 0;
          fighter.pingPongMagnetY = null;
          state.status = 'ko';
          state.winnerId = fighter.id;
          state.winReason = 'ko';
          state.matchEndDelay = 1.0;
          cancelSpecial(state.fighters[0], state);
          cancelSpecial(state.fighters[1], state);
          state.events.push({ type: 'ko', winnerId: fighter.id });
        }
      }
    } else if (fighter.pingPongWindowTimer <= 0) {
      // Janela expirou sem apertar soco: encerra a sequência imediatamente
      fighter.pingPongNextArm = null;
      fighter.pingPongComboCount = 0;
      fighter.pingPongMagnetY = null;
    }
  }

  // Ação e movimento bloqueados durante o stun
  if (fighter.stunTimer <= 0) {
    let mx = input.moveX;
    let my = input.moveY;
    if (mx !== 0 && my !== 0) {
      const invSqrt2 = Math.SQRT1_2;
      mx *= invSqrt2;
      my *= invSqrt2;
    }

    const speedMult =
      (fighter.profile.stats?.speedMultiplier ?? 1.0) * fighter.combatMods.moveSpeedMultiplier;
    const speedFactor = fighter.specialActive ? 0.35 : fighter.punch.active ? 0.68 : 1.0;
    fighter.x += mx * FIGHTER_CONSTANTS.moveSpeed * speedMult * speedFactor * dt;
    fighter.y += my * FIGHTER_CONSTANTS.moveSpeed * speedMult * speedFactor * dt;

    // Prioridade para disparo do Golpe Especial (respeitando a trava global)
    if (
      input.specialPressed &&
      fighter.isSpecialReady &&
      state.activeSpecialPlayerId === 0 &&
      !fighter.specialActive
    ) {
      startSpecial(fighter, opponent, state, input);
    } else if (
      !pingPongConsumedPunch &&
      input.punchPressed &&
      !fighter.punch.active &&
      fighter.punchCooldownTimer <= 0
    ) {
      startPunch(fighter, opponent, state);
    }
  }

  // Aplica recuo (knockback) com decaimento exponencial
  if (Math.abs(fighter.knockbackVx) > 1 || Math.abs(fighter.knockbackVy) > 1) {
    fighter.x += fighter.knockbackVx * dt;
    fighter.y += fighter.knockbackVy * dt;
    const decay = Math.exp(-FIGHTER_CONSTANTS.knockbackDecay * dt);
    fighter.knockbackVx *= decay;
    fighter.knockbackVy *= decay;
  } else {
    fighter.knockbackVx = 0;
    fighter.knockbackVy = 0;
  }

  clampFighterToRing(fighter);
}

function stepEffects(state: GameState, dt: number): void {
  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  }
  if (state.specialBannerTimer > 0) {
    state.specialBannerTimer = Math.max(0, state.specialBannerTimer - dt);
    if (state.specialBannerTimer <= 0) {
      state.specialBannerText = null;
    }
  }
  if (state.counterHitBannerTimer > 0) {
    state.counterHitBannerTimer = Math.max(0, state.counterHitBannerTimer - dt);
    if (state.counterHitBannerTimer <= 0) {
      state.counterHitAttackerId = 0;
    }
  }

  for (let i = state.floatingEffects.length - 1; i >= 0; i--) {
    const fx = state.floatingEffects[i];
    fx.elapsed += dt;
    fx.y += fx.vy * dt;
    if (fx.elapsed >= fx.duration) {
      state.floatingEffects.splice(i, 1);
    }
  }

  for (let i = state.impactSparks.length - 1; i >= 0; i--) {
    const sp = state.impactSparks[i];
    sp.elapsed += dt;
    if (sp.elapsed >= sp.duration) {
      state.impactSparks.splice(i, 1);
    }
  }

  const drag = Math.exp(-6.5 * dt);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.elapsed += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.rotation += p.spin * dt;
    if (p.elapsed >= p.duration) {
      state.particles.splice(i, 1);
    }
  }
}

export function stepGame(
  state: GameState,
  inputs: [FighterInput, FighterInput],
  dt: number
): void {
  state.events.length = 0;

  if (state.status === 'paused') {
    return;
  }

  stepEffects(state, dt);

  if (state.status === 'ko' || state.status === 'timeup') {
    if (state.matchEndDelay > 0) {
      state.matchEndDelay = Math.max(0, state.matchEndDelay - dt);
    }
    return;
  }

  // Animação de entrada temporal com o DeLorean (~1.55s) quando o Atari entra no ringue
  if (state.introPortalTimer > 0) {
    state.introPortalTimer = Math.max(0, state.introPortalTimer - dt);
    return;
  }

  // Hit-stop dramático (~0.45s) ao anunciar Golpe Especial
  if (state.specialFreezeTimer > 0) {
    state.specialFreezeTimer = Math.max(0, state.specialFreezeTimer - dt);
    return;
  }

  // Breve hit-stop (~0.08s) ao acertar um Counter Hit
  if (state.counterHitFreezeTimer > 0) {
    state.counterHitFreezeTimer = Math.max(0, state.counterHitFreezeTimer - dt);
    return;
  }

  const [p1, p2] = state.fighters;

  // 1. Atualiza movimento, inputs e timers
  stepFighter(p1, p2, inputs[0], dt, state);
  stepFighter(p2, p1, inputs[1], dt, state);

  // 2. Evita que os corpos se atravessem
  resolveBodyCollision(p1, p2);

  // 3. Orientação automática horizontal
  updateFacing(p1, p2);

  // 4. Avaliação de colisões de socos (Golpe Especial é avaliado primeiro para garantir prioridade)
  const [firstAtk, firstDef, secondAtk, secondDef] =
    p2.specialActive && !p1.specialActive ? [p2, p1, p1, p2] : [p1, p2, p2, p1];

  evaluatePunchHit(firstAtk, firstDef, state);
  if (state.status === 'playing') {
    evaluatePunchHit(secondAtk, secondDef, state);
  }

  // Atualiza estado visual sincronizável do efeito/projétil especial para LAN (60Hz)
  const activeSpecialFighter =
    state.fighters.find(
      (f) => f.specialActive && f.stunTimer <= 0 && f.punch.active && f.punch.kind === 'special'
    ) ?? null;
  if (activeSpecialFighter) {
    const geom = getFighterGeometry(activeSpecialFighter);
    const activeArm =
      activeSpecialFighter.punch.arm === 'top' ? geom.topArm : geom.bottomArm;
    const ext = getPunchExtension(activeSpecialFighter.punch);
    const spec = getActiveSpecialConfig(activeSpecialFighter);
    const prog = Math.min(
      1,
      activeSpecialFighter.punch.elapsed / Math.max(0.01, activeSpecialFighter.punch.duration)
    );
    const waveProg = Math.min(1, Math.max(0, (prog - 0.2) / 0.7));
    const extraReach =
      spec.effectType === 'tidal_wave'
        ? 54 + waveProg * 360
        : spec.effectType === 'fireball'
          ? 42 * ext
          : spec.effectType === 'holy_beam'
            ? 82 * ext
            : 0;

    state.specialEffect = {
      attackerId: activeSpecialFighter.id,
      variant: activeSpecialFighter.activeSpecialVariant === 2 ? 2 : 1,
      effectType: spec.effectType,
      color: spec.color,
      stealthAlpha: activeSpecialFighter.stealthAlpha,
      originX: activeArm.shoulder.x,
      originY: activeArm.shoulder.y,
      tipX:
        spec.effectType === 'tidal_wave'
          ? activeSpecialFighter.x + activeSpecialFighter.facing * extraReach
          : activeArm.glove.x + activeSpecialFighter.facing * extraReach,
      tipY: spec.effectType === 'tidal_wave' ? activeSpecialFighter.y : activeArm.glove.y,
      progress: prog,
    };
  } else {
    state.specialEffect = null;
  }

  // 5. Cronômetro regressivo de 2:00
  if (state.status === 'playing') {
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      state.status = 'timeup';
      cancelSpecial(p1, state);
      cancelSpecial(p2, state);
      state.matchEndDelay = 1.05;
      if (p1.score > p2.score) {
        state.winnerId = 1;
        state.winReason = 'points';
      } else if (p2.score > p1.score) {
        state.winnerId = 2;
        state.winReason = 'points';
      } else {
        state.winnerId = 0;
        state.winReason = 'draw';
      }
      state.events.push({ type: 'timeup', winnerId: state.winnerId });
    }
  }
}
