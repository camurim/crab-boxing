import type { CpuDifficulty } from './ai';
import type { AssetManager } from './assets';
import type { ChangelogData } from './changelog';
import { VIRTUAL_CONTROLS_LAYOUT, type VirtualControlsVisualState } from './input';
import type { NemesisIntroReaction } from './nemesis';
import {
  FIGHTER_CONSTANTS,
  HUD_HEIGHT,
  RING,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  createDefaultFighterCombatMods,
  getActiveSpecialConfig,
  getFighterGeometry,
  getPunchExtension,
  type ArmGeometry,
  type Fighter,
  type FighterMatchStats,
  type FighterProfile,
  type GameState,
  type HeadReactionEffect,
  type PostFightState,
  type VisualStyle,
} from './physics';
import {
  DEFAULT_REROLL_COST,
  PERMANENT_UPGRADES,
  ROGUELITE_TOTAL_STAGES,
  getEffectiveTempUpgradeCost,
  getPermanentUpgradeLevel,
  getPermanentUpgradeNextCost,
  getShopDiscountRate,
  getShopSlotCount,
  getTempUpgradeDef,
  type MatchPointsBreakdown,
  type PermanentUpgradeKey,
  type RogueliteActiveRun,
} from './roguelite';
import {
  loadFighterRogueliteProfile,
  type FighterRogueliteProfile,
} from './storage';
import {
  getCurrentStoryOpponent,
  getCurrentStoryStageDifficulty,
  getDefeatedUnderworldBossNames,
  getStoryRank,
  type StoryContinueState,
  type StoryMapTransitionState,
  type StoryState,
} from './story';
import {
  countFighterDuplicates,
  findMatchById,
  getByeCountForPlayers,
  resolveMatchFighterProfiles,
  type BracketMatch,
  type TournamentMode,
  type TournamentState,
} from './tournament';

export type GameMode = 'story' | 'roguelite' | '1p_cpu' | '2p_local' | 'lan_host' | 'lan_client';
export type MenuItemId = 'story' | 'roguelite' | '1p_cpu' | '2p_local' | 'lan' | 'tournament';

export interface RenderOptions {
  muted: boolean;
  devMode?: boolean;
  p1Tag?: string;
  p2Tag?: string;
  spectatorBanner?: string;
  tournamentMatch?: boolean;
  isGrandFinal?: boolean;
  grandFinalBannerTimer?: number;
  touchControls?: VirtualControlsVisualState;
  touchControlFighterId?: 1 | 2;
}

export interface MainMenuState {
  selectedIndex: number;
  difficulty: CpuDifficulty;
  tournamentSubmode: TournamentMode;
  noticeText: string | null;
  noticeTimer: number;
  animTime: number;
  changelogOpen: boolean;
  changelogIndex: number;
}

export const MAIN_MENU_CHANGELOG_BTN = { x: 20, y: 18, w: 174, h: 28 } as const;
export const CHANGELOG_MODAL_RECT = { x: 64, y: 62, w: 672, h: 436 } as const;
export const CHANGELOG_MODAL_CLOSE_BTN = { x: 646, y: 76, w: 74, h: 26 } as const;

export interface LanLobbyState {
  phase: 'choose' | 'hosting' | 'connecting';
  selectedIndex: number;
  hostUrl: string;
  qrCanvas: HTMLCanvasElement | null;
  qrPayload: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  animTime: number;
}

export const LAN_LOBBY_CHOOSE_RECTS = [
  { index: 0, x: 130, y: 112, w: 540, h: 72 },
  { index: 1, x: 130, y: 196, w: 540, h: 72 },
  { index: 2, x: 130, y: 280, w: 540, h: 72 },
] as const;

export interface SelectScreenState {
  mode: GameMode;
  difficulty: CpuDifficulty;
  p1Index: number;
  p2Index: number;
  p1Ready: boolean;
  p2Ready: boolean;
  /** Em modo Rogue-Lite: 0 = Iniciar Nova Run, 1 = Loja Permanente. */
  rogueliteActionIndex?: 0 | 1;
  animTime: number;
  scrollOffset: number;
  targetScrollOffset: number;
  scrollVelocity: number;
  isDraggingCarousel: boolean;
  lastMovedPlayer: 1 | 2;
  crabUnlockBannerTimer?: number;
  crabUnlockFlashTimer?: number;
  atariUnlockBannerTimer?: number;
  atariUnlockFlashTimer?: number;
}

/** Área discreta do símbolo π (homenagem a "The Net" 1995 / Mozart's Ghost) no canto inferior direito da Tela de Seleção. */
export const SELECT_PI_BACKDOOR_RECT = {
  x: WORLD_WIDTH - 34,
  y: WORLD_HEIGHT - 28,
  w: 30,
  h: 24,
} as const;

const VISUAL_HEAD_RADIUS = FIGHTER_CONSTANTS.headRadius;

const ARM_TYPE_TAGLINES: Record<string, string> = {
  sleeve: 'Clássico',
  muscular: 'Marombado',
  hairy: 'Peludo',
  classic: 'Genérico',
  classic_monochrome: 'Retrô / Monocromático',
};

function getFighterTagline(profile: FighterProfile): string {
  return profile.tagline || ARM_TYPE_TAGLINES[profile.visualStyle.armType] || 'Arcade';
}

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function drawCircularPortrait(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  image: HTMLImageElement | null,
  profile: FighterProfile,
  facing: 1 | -1,
  borderColor: string,
  hitFlashTimer = 0
): void {
  const isFlashing = hitFlashTimer > 0;
  const flashPhase = Math.floor(performance.now() * 0.03) % 2 === 0;
  const flashColor = flashPhase ? '#ef4444' : '#facc15';

  // Leve vibração no ícone do HUD ao levar golpe no nariz
  const jitterX = isFlashing ? (flashPhase ? -2 : 2) : 0;
  const jitterY = isFlashing ? (flashPhase ? 1.5 : -1.5) : 0;
  const x = cx + jitterX;
  const y = cy + jitterY;

  ctx.save();

  // Moldura externa estilo arcade
  ctx.beginPath();
  ctx.arc(x, y, radius + 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#05080f';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#15202e';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius - 1.5, 0, Math.PI * 2);
  ctx.clip();

  ctx.save();
  if (image) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(x, y);
    if (facing === -1) {
      ctx.scale(-1, 1);
    }
    const size = radius * 2.15;
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
  } else {
    const scale = (radius * 0.78) / VISUAL_HEAD_RADIUS;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawProceduralHead(ctx, 0, 0, facing, profile, isFlashing, false);
  }
  ctx.restore();

  // Piscada rápida em vermelho/amarelo sobre o ícone ao sofrer golpe no nariz
  if (isFlashing) {
    ctx.fillStyle = flashColor;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Anel principal arcade da moldura
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = isFlashing ? 3.5 : 2.8;
  ctx.strokeStyle = isFlashing ? flashColor : borderColor;
  ctx.stroke();

  // Reflexo arcade sutil no topo da moldura
  ctx.beginPath();
  ctx.arc(x, y, radius - 1.5, -Math.PI * 0.82, -Math.PI * 0.18);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

function drawTrophyIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Alças laterais
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-9, -3, 4.5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(9, -3, 4.5, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Taça principal
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#0a0f1a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-9, -10);
  ctx.lineTo(9, -10);
  ctx.quadraticCurveTo(8, 2, 0, 4);
  ctx.quadraticCurveTo(-8, 2, -9, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Haste e base
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-2.2, 3.5, 4.4, 5.5);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-7, 8.5, 14, 3.5);
  ctx.strokeRect(-7, 8.5, 14, 3.5);

  ctx.restore();
}

function drawCrownIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#0a0f1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.lineTo(-19, -8);
  ctx.lineTo(-7, -1);
  ctx.lineTo(0, -13);
  ctx.lineTo(7, -1);
  ctx.lineTo(19, -8);
  ctx.lineTo(16, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Joias na coroa
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-9, 3, 2, 0, Math.PI * 2);
  ctx.arc(9, 3, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSilverMedal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Fita azul da medalha
  ctx.fillStyle = '#2563eb';
  ctx.strokeStyle = '#0a0f1a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.lineTo(-2, -4);
  ctx.lineTo(-10, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.lineTo(10, -4);
  ctx.lineTo(2, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Disco de prata
  ctx.beginPath();
  ctx.arc(0, 4, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#cbd5e1';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#0a0f1a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 4, 8.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('2', 0, 5);

  ctx.restore();
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetManager,
  options: RenderOptions
): void {
  const [p1, p2] = state.fighters;
  const p1Accent = p1.profile.visualStyle.gloveColor || '#38bdf8';
  const p2Accent = p2.profile.visualStyle.gloveColor || '#ff6b4a';

  ctx.fillStyle = '#0b1017';
  ctx.fillRect(0, 0, WORLD_WIDTH, HUD_HEIGHT);

  ctx.fillStyle = options.isGrandFinal ? '#d97706' : '#1f2a38';
  ctx.fillRect(0, HUD_HEIGHT - 3, WORLD_WIDTH, 3);

  // Ícone HUD P1 (esquerda) com fallback inteligente (headHud -> headNormal -> vetorial)
  const p1HudImg = assets.getHeadHud(p1.profile.id);
  drawCircularPortrait(ctx, 46, 38, 25, p1HudImg, p1.profile, 1, p1Accent, p1.hitFlashTimer);

  // Placar P1
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#38bdf8';
  const p1Tag = options.p1Tag ?? 'P1';
  ctx.fillText(`${p1Tag} · ${p1.name.toUpperCase()}`, 82, 20);

  ctx.font = '800 36px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#f8fafc';
  const p1ScoreText = p1.score >= 100 ? 'KO' : p1.score.toString().padStart(2, '0');
  ctx.fillText(p1ScoreText, 82, 50);

  const barWidth = 130;
  const barHeight = 6;
  ctx.fillStyle = '#1d2735';
  ctx.fillRect(166, 38, barWidth, barHeight);
  ctx.fillStyle = p1Accent;
  ctx.fillRect(166, 38, barWidth * Math.min(1, p1.score / 100), barHeight);

  // Barra de Especial P1 (0..100)
  const p1SpecColor = p1.profile.special?.color || '#ffd166';
  const pulse = Math.floor(performance.now() * 0.012) % 2 === 0;
  ctx.fillStyle = '#151f2d';
  ctx.fillRect(166, 51, barWidth, 7);
  ctx.fillStyle = p1.isSpecialReady && pulse ? '#ffffff' : p1SpecColor;
  ctx.fillRect(166, 51, barWidth * Math.min(1, p1.specialMeter / 100), 7);
  ctx.strokeStyle = p1.isSpecialReady ? '#ffd166' : '#2c3c52';
  ctx.lineWidth = p1.isSpecialReady ? 1.5 : 1;
  ctx.strokeRect(166, 51, barWidth, 7);

  ctx.textAlign = 'left';
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = p1.isSpecialReady ? '#ffd166' : '#7e90a8';
  ctx.fillText(
    p1.isSpecialReady
      ? '★ ESPECIAL PRONTO! (E / SHIFT)'
      : `ESPECIAL ${Math.floor(p1.specialMeter)}%`,
    166,
    66
  );

  // Cronômetro central (2:00 regressivo)
  ctx.textAlign = 'center';
  const lowTime = state.timeRemaining <= 10 && state.status === 'playing';
  const blink = lowTime && Math.floor(state.timeRemaining * 4) % 2 === 0;

  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  if (options.isGrandFinal) {
    drawTrophyIcon(ctx, WORLD_WIDTH / 2 - 58, 16, 0.72);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GRANDE FINAL', WORLD_WIDTH / 2, 16);
    drawTrophyIcon(ctx, WORLD_WIDTH / 2 + 58, 16, 0.72);
  } else {
    ctx.fillStyle = '#7e8fa6';
    ctx.fillText('CRAB BOXING', WORLD_WIDTH / 2, 16);
  }

  ctx.font = '800 36px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = blink ? '#ff5c5c' : '#ffd166';
  ctx.fillText(formatClock(state.timeRemaining), WORLD_WIDTH / 2, 46);

  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#64748b' : '#4ade80';
  ctx.fillText(options.muted ? 'SOM: OFF' : 'SOM: ON', WORLD_WIDTH / 2, 66);

  // Ícone HUD P2 (direita) com fallback inteligente (headHud -> headNormal -> vetorial)
  const p2HudImg = assets.getHeadHud(p2.profile.id);
  drawCircularPortrait(
    ctx,
    WORLD_WIDTH - 46,
    38,
    25,
    p2HudImg,
    p2.profile,
    -1,
    p2Accent,
    p2.hitFlashTimer
  );

  // Placar P2
  ctx.textAlign = 'right';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ff8a6b';
  const p2Tag = options.p2Tag ?? 'P2';
  ctx.fillText(`${p2.name.toUpperCase()} · ${p2Tag}`, WORLD_WIDTH - 82, 20);

  ctx.font = '800 36px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ff8a6b';
  const p2ScoreText = p2.score >= 100 ? 'KO' : p2.score.toString().padStart(2, '0');
  ctx.fillText(p2ScoreText, WORLD_WIDTH - 82, 50);

  const p2BarX = WORLD_WIDTH - 166 - barWidth;
  ctx.fillStyle = '#1d2735';
  ctx.fillRect(p2BarX, 38, barWidth, barHeight);
  const p2Fill = barWidth * Math.min(1, p2.score / 100);
  ctx.fillStyle = p2Accent;
  ctx.fillRect(p2BarX + (barWidth - p2Fill), 38, p2Fill, barHeight);

  // Barra de Especial P2 (0..100)
  const p2SpecColor = p2.profile.special?.color || '#ffd166';
  const p2SpecFill = barWidth * Math.min(1, p2.specialMeter / 100);
  ctx.fillStyle = '#151f2d';
  ctx.fillRect(p2BarX, 51, barWidth, 7);
  ctx.fillStyle = p2.isSpecialReady && pulse ? '#ffffff' : p2SpecColor;
  ctx.fillRect(p2BarX + (barWidth - p2SpecFill), 51, p2SpecFill, 7);
  ctx.strokeStyle = p2.isSpecialReady ? '#ffd166' : '#2c3c52';
  ctx.lineWidth = p2.isSpecialReady ? 1.5 : 1;
  ctx.strokeRect(p2BarX, 51, barWidth, 7);

  ctx.textAlign = 'right';
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = p2.isSpecialReady ? '#ffd166' : '#7e90a8';
  ctx.fillText(
    p2.isSpecialReady
      ? '★ ESPECIAL PRONTO! (K / R-SHIFT)'
      : `ESPECIAL ${Math.floor(p2.specialMeter)}%`,
    p2BarX + barWidth,
    66
  );
}

function drawRing(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#14232e';
  ctx.fillRect(0, HUD_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT - HUD_HEIGHT);

  const apronPad = 24;
  ctx.fillStyle = '#1b3545';
  ctx.fillRect(
    RING.left - apronPad,
    RING.top - apronPad + 4,
    RING.width + apronPad * 2,
    RING.height + apronPad * 2 - 8
  );

  const grad = ctx.createRadialGradient(
    RING.left + RING.width / 2,
    RING.top + RING.height / 2,
    40,
    RING.left + RING.width / 2,
    RING.top + RING.height / 2,
    RING.width * 0.65
  );
  grad.addColorStop(0, '#369b63');
  grad.addColorStop(1, '#247348');
  ctx.fillStyle = grad;
  ctx.fillRect(RING.left, RING.top, RING.width, RING.height);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;

  const midX = RING.left + RING.width / 2;
  const midY = RING.top + RING.height / 2;
  ctx.beginPath();
  ctx.moveTo(midX, RING.top + 16);
  ctx.lineTo(midX, RING.bottom - 16);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(midX, midY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = '#0e1720';
  ctx.lineWidth = 10;
  ctx.strokeRect(RING.left, RING.top, RING.width, RING.height);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 5;
  ctx.strokeRect(RING.left, RING.top, RING.width, RING.height);

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.strokeRect(RING.left + 1, RING.top + 1, RING.width - 2, RING.height - 2);
  ctx.restore();

  const corners: Array<{ x: number; y: number; color: string }> = [
    { x: RING.left, y: RING.top, color: '#38bdf8' },
    { x: RING.right, y: RING.top, color: '#f8fafc' },
    { x: RING.left, y: RING.bottom, color: '#f8fafc' },
    { x: RING.right, y: RING.bottom, color: '#ff6b4a' },
  ];

  for (const corner of corners) {
    ctx.beginPath();
    ctx.arc(corner.x, corner.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(corner.x, corner.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = corner.color;
    ctx.fill();
  }
}

// ============================================================================
// CAMADA 1: Braços articulados customizáveis (sleeve / muscular / hairy / classic)
// ============================================================================
function drawMuscleSegment(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  thickness: number,
  fillColor: string,
  outlineColor: string
): void {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const len = Math.hypot(bx - ax, by - ay);
  const angle = Math.atan2(by - ay, bx - ax);

  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(angle);

  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(8, len * 0.56), thickness * 0.68, 0, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  // Sombra inferior para definição muscular
  ctx.beginPath();
  ctx.ellipse(0, thickness * 0.24, Math.max(4, len * 0.34), thickness * 0.2, 0, 0, Math.PI);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fill();

  // Brilho muscular superior
  ctx.beginPath();
  ctx.ellipse(0, -thickness * 0.22, Math.max(4, len * 0.3), thickness * 0.18, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.fill();

  ctx.restore();
}

function drawArmHairTexture(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  scale: number,
  hairColor: string
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  ctx.save();
  ctx.strokeStyle = hairColor || '#3b2416';
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';

  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const px = ax + dx * t;
    const py = ay + dy * t;
    for (const side of [-1, 1]) {
      const offset = (2.2 + ((i * 3) % 3) * 1.4) * scale * side;
      const sx = px + nx * offset;
      const sy = py + ny * offset;
      const ex = sx + nx * (2.6 * side) - ux * 3.2;
      const ey = sy + ny * (2.6 * side) - uy * 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + nx * (1.8 * side), sy + ny * (1.8 * side), ex, ey);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStyledArm(
  ctx: CanvasRenderingContext2D,
  arm: ArmGeometry,
  style: VisualStyle,
  armSprite: HTMLImageElement | null,
  facing: 1 | -1,
  sideSign: -1 | 1,
  isPowerPunch: boolean
): void {
  const scale = Math.max(0.75, Math.min(1.6, style.armScale || 1));

  // Se houver sprite PNG customizado para o braço/luva, renderiza orientado do ombro até a luva
  if (armSprite) {
    const dx = arm.glove.x - arm.shoulder.x;
    const dy = arm.glove.y - arm.shoulder.y;
    const len = Math.hypot(dx, dy) + FIGHTER_CONSTANTS.gloveRadius;
    const angle = Math.atan2(dy, dx);
    const drawHeight = 28 * scale;

    ctx.save();
    ctx.translate(arm.shoulder.x, arm.shoulder.y);
    ctx.rotate(angle);
    if (sideSign * facing < 0) {
      ctx.scale(1, -1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(armSprite, -4, -drawHeight / 2, len + 4, drawHeight);

    if (isPowerPunch && arm.extension > 0.2) {
      ctx.beginPath();
      ctx.arc(len - FIGHTER_CONSTANTS.gloveRadius, 0, FIGHTER_CONSTANTS.gloveRadius + 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // REGRA VISUAL OBRIGATÓRIA (Atari 1980): braços e luvas 100% preto sólido absoluto (#000000),
  // silhueta geométrica/pixelada fiel ao Atari 2600, sem brilho, sem contorno colorido, sem munhequeira e sem detalhes.
  if (style.armType === 'classic_monochrome') {
    const monoArmW = Math.round(11 * scale);
    const monoGloveW = Math.round(FIGHTER_CONSTANTS.gloveRadius * 1.95);
    const monoGloveH = Math.round(FIGHTER_CONSTANTS.gloveRadius * 1.7);

    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.lineWidth = monoArmW;
    ctx.beginPath();
    ctx.moveTo(Math.round(arm.shoulder.x), Math.round(arm.shoulder.y));
    ctx.lineTo(Math.round(arm.elbow.x), Math.round(arm.elbow.y));
    ctx.lineTo(Math.round(arm.glove.x), Math.round(arm.glove.y));
    ctx.stroke();

    // Silhueta geométrica/pixelada da luva (bloco sólido #000000 com polegar em degrau retrô)
    const gx = Math.round(arm.glove.x);
    const gy = Math.round(arm.glove.y);
    ctx.fillRect(
      gx - Math.round(monoGloveW * 0.5),
      gy - Math.round(monoGloveH * 0.5),
      monoGloveW,
      monoGloveH
    );
    // Polegar quadrado retrô voltado para dentro
    const thumbSize = Math.round(monoGloveH * 0.42);
    ctx.fillRect(
      gx - facing * Math.round(monoGloveW * 0.25) - Math.round(thumbSize * 0.5),
      gy - sideSign * Math.round(monoGloveH * 0.58) - Math.round(thumbSize * 0.5),
      thumbSize,
      thumbSize
    );
    ctx.restore();
    return;
  }

  const outlineColor = '#0a0f1a';
  const baseWidth = 12 * scale;
  const outlineWidth = baseWidth + 6.4;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style.armType === 'muscular' || style.armType === 'hairy') {
    drawMuscleSegment(
      ctx,
      arm.shoulder.x,
      arm.shoulder.y,
      arm.elbow.x,
      arm.elbow.y,
      baseWidth * 1.18,
      style.armColor,
      outlineColor
    );
    drawMuscleSegment(
      ctx,
      arm.elbow.x,
      arm.elbow.y,
      arm.glove.x,
      arm.glove.y,
      baseWidth * 1.04,
      style.armColor,
      outlineColor
    );

    if (style.armType === 'hairy') {
      drawArmHairTexture(
        ctx,
        arm.shoulder.x,
        arm.shoulder.y,
        arm.elbow.x,
        arm.elbow.y,
        scale,
        style.hairColor
      );
      drawArmHairTexture(
        ctx,
        arm.elbow.x,
        arm.elbow.y,
        arm.glove.x,
        arm.glove.y,
        scale,
        style.hairColor
      );
    }
  } else if (style.armType === 'sleeve') {
    const cuffEdgeX = arm.elbow.x + (arm.glove.x - arm.elbow.x) * 0.62;
    const cuffEdgeY = arm.elbow.y + (arm.glove.y - arm.elbow.y) * 0.62;

    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineWidth * 0.88;
    ctx.beginPath();
    ctx.moveTo(cuffEdgeX, cuffEdgeY);
    ctx.lineTo(arm.glove.x, arm.glove.y);
    ctx.stroke();

    ctx.strokeStyle = style.skinColor;
    ctx.lineWidth = baseWidth * 0.82;
    ctx.beginPath();
    ctx.moveTo(cuffEdgeX, cuffEdgeY);
    ctx.lineTo(arm.glove.x, arm.glove.y);
    ctx.stroke();

    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineWidth * 1.2;
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(cuffEdgeX, cuffEdgeY);
    ctx.stroke();

    ctx.strokeStyle = style.armColor;
    ctx.lineWidth = baseWidth * 1.24;
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(cuffEdgeX, cuffEdgeY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(10, 15, 26, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(arm.elbow.x, arm.elbow.y, baseWidth * 0.48, 0.15, Math.PI - 0.15);
    ctx.stroke();

    const sleeveCuffX = arm.elbow.x + (arm.glove.x - arm.elbow.x) * 0.56;
    const sleeveCuffY = arm.elbow.y + (arm.glove.y - arm.elbow.y) * 0.56;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = baseWidth * 1.28 + 3;
    ctx.beginPath();
    ctx.moveTo(sleeveCuffX, sleeveCuffY);
    ctx.lineTo(cuffEdgeX, cuffEdgeY);
    ctx.stroke();

    ctx.strokeStyle = style.armColor;
    ctx.lineWidth = baseWidth * 1.15;
    ctx.beginPath();
    ctx.moveTo(sleeveCuffX, sleeveCuffY);
    ctx.lineTo(cuffEdgeX, cuffEdgeY);
    ctx.stroke();
  } else {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = outlineWidth;
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(arm.glove.x, arm.glove.y);
    ctx.stroke();

    ctx.strokeStyle = style.armColor;
    ctx.lineWidth = baseWidth;
    ctx.beginPath();
    ctx.moveTo(arm.shoulder.x, arm.shoulder.y);
    ctx.lineTo(arm.elbow.x, arm.elbow.y);
    ctx.lineTo(arm.glove.x, arm.glove.y);
    ctx.stroke();
  }

  // Munhequeira / bandagem no pulso
  const wristStartX = arm.elbow.x + (arm.glove.x - arm.elbow.x) * 0.64;
  const wristStartY = arm.elbow.y + (arm.glove.y - arm.elbow.y) * 0.64;
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = baseWidth + 5.2;
  ctx.beginPath();
  ctx.moveTo(wristStartX, wristStartY);
  ctx.lineTo(arm.glove.x, arm.glove.y);
  ctx.stroke();

  ctx.strokeStyle = style.wristbandColor;
  ctx.lineWidth = baseWidth + 0.6;
  ctx.beginPath();
  ctx.moveTo(wristStartX, wristStartY);
  ctx.lineTo(arm.glove.x, arm.glove.y);
  ctx.stroke();

  // Luva estilizada
  const gloveRadius =
    FIGHTER_CONSTANTS.gloveRadius * (0.94 + scale * 0.1) + (isPowerPunch ? 2 : 0);

  if (isPowerPunch && arm.extension > 0.2) {
    ctx.beginPath();
    ctx.arc(arm.glove.x, arm.glove.y, gloveRadius + 5.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.4)';
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(
    arm.glove.x - facing * 3,
    arm.glove.y - sideSign * (gloveRadius * 0.68),
    gloveRadius * 0.44,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = isPowerPunch ? '#ffd166' : style.gloveColor;
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(arm.glove.x, arm.glove.y, gloveRadius, 0, Math.PI * 2);
  ctx.fillStyle = isPowerPunch ? '#ffd166' : style.gloveColor;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    arm.glove.x + facing * 1.8,
    arm.glove.y - 3,
    gloveRadius * 0.48,
    -Math.PI * 0.85,
    -Math.PI * 0.15
  );
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// CAMADA 2: Cabeça grande e expressiva (PNG ou fallback procedural vetorial)
// ============================================================================
function drawProceduralHead(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  facing: 1 | -1,
  profile: FighterProfile,
  isHit: boolean,
  isStunned: boolean
): void {
  const r = VISUAL_HEAD_RADIUS;
  const style = profile.visualStyle;
  const outline = '#0a0f1a';

  ctx.save();
  ctx.translate(headX, headY);

  // Nariz destacado apontando para o oponente (alinhado à hurtbox)
  ctx.beginPath();
  ctx.moveTo(facing * (r - 6), -7.5);
  ctx.lineTo(facing * (r + 8), 0);
  ctx.lineTo(facing * (r - 6), 7.5);
  ctx.closePath();
  ctx.fillStyle = isHit ? '#ffe066' : '#fb923c';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // Base grande da cabeça
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = isHit ? '#fca5a5' : style.skinColor;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = outline;
  ctx.stroke();

  switch (style.headPlaceholder) {
    case 'mustache': {
      // Cabeça grisalha com bigodão volumoso saliente (Bigode)
      ctx.beginPath();
      ctx.arc(-facing * 4, 0, r * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = style.hairColor;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = outline;
      ctx.stroke();

      // Risca lateral do penteado
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-facing * 16, -7);
      ctx.lineTo(facing * 4, -7);
      ctx.stroke();

      // Bigodão volumoso saliente visto de cima
      ctx.fillStyle = style.hairColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(facing * (r - 4), side * 2);
        ctx.quadraticCurveTo(facing * (r + 10), side * 14, facing * (r - 3), side * 24);
        ctx.quadraticCurveTo(facing * (r - 10), side * 16, facing * (r - 7), side * 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'headband': {
      // Cabeça raspada com brilho no topo + faixa branca na testa e expressão fechada (Teté)
      ctx.beginPath();
      ctx.arc(-facing * 5, -6, r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fill();

      // Pontas soltas da faixa atrás da cabeça
      ctx.fillStyle = style.wristbandColor || '#ffffff';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-facing * (r - 1), side * 3);
        ctx.lineTo(-facing * (r + 13), side * 11);
        ctx.lineTo(-facing * (r + 9), side * 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Faixa branca envolvendo a testa
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 9.5;
      ctx.stroke();
      ctx.strokeStyle = style.wristbandColor || '#ffffff';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      break;
    }

    case 'wild_beard': {
      // Cabelo bagunçado e barba cheia (Momó)
      const tufts = 12;
      ctx.fillStyle = style.hairColor;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < tufts; i++) {
        const a = (i / tufts) * Math.PI * 2;
        const jitter = i % 2 === 0 ? 1.04 : 0.88;
        const px = -facing * 4 + Math.cos(a) * (r * 0.78 * jitter);
        const py = Math.sin(a) * (r * 0.84 * jitter);
        ctx.beginPath();
        ctx.arc(px, py, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(-facing * 4, 0, r * 0.82, 0, Math.PI * 2);
      ctx.fillStyle = style.hairColor;
      ctx.fill();

      // Barba cheia projetada na frente/laterais
      ctx.beginPath();
      ctx.arc(facing * (r - 6), 0, 15, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.fillStyle = style.hairColor;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = outline;
      ctx.stroke();
      break;
    }

    case 'classic':
    default: {
      // Cabeça estilizada padrão com destaque limpo no topo
      ctx.beginPath();
      ctx.arc(-facing * 4, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = style.hairColor;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = outline;
      ctx.stroke();
      break;
    }
  }

  // Expressão facial (olhos + sobrancelhas franzidas apontando para o oponente)
  if (!isStunned) {
    for (const side of [-1, 1]) {
      const ex = facing * (r * 0.52);
      const ey = side * 9;

      // Olho expressivo
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = outline;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex + facing * 0.9, ey, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = outline;
      ctx.fill();

      // Sobrancelha franzida apontando para o oponente
      ctx.strokeStyle = style.hairColor || outline;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - facing * 5.5, ey + side * 4.5);
      ctx.lineTo(ex + facing * 3.5, ey - side * 2.2);
      ctx.stroke();
    }
  } else {
    // Olhos em X / tontura durante o stun
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const ex = facing * (r * 0.52);
      const ey = side * 9;
      ctx.beginPath();
      ctx.moveTo(ex - 4.2, ey - 4.2);
      ctx.lineTo(ex + 4.2, ey + 4.2);
      ctx.moveTo(ex + 4.2, ey - 4.2);
      ctx.lineTo(ex - 4.2, ey + 4.2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawExpressiveHead(
  ctx: CanvasRenderingContext2D,
  fighter: Fighter,
  headPos: { x: number; y: number },
  nosePos: { x: number; y: number },
  assets: AssetManager
): void {
  const { profile, facing } = fighter;
  const facingRight = facing === 1;
  const isStunned = fighter.stunTimer > 0;
  const isCounterStunned = fighter.counterStunTimer > 0;
  const isHit = fighter.hitFlashTimer > 0;

  const punchExt = fighter.punch.active ? getPunchExtension(fighter.punch) : 0;
  const armSign = fighter.punch.arm === 'top' ? -1 : 1;
  let tiltAngle = facing * armSign * punchExt * 0.18;

  // Resolve sprite com fallback inteligente (headHit -> headNormal com tontura -> vetorial)
  let activeSprite: HTMLImageElement | null = null;
  let fallbackDazeOverlay = false;
  if (isStunned || isHit) {
    const resolved = assets.getHeadHit(profile.id);
    activeSprite = resolved.img;
    fallbackDazeOverlay = resolved.isFallbackFromNormal;
  } else {
    activeSprite = assets.getHeadNormal(profile.id);
  }

  // Leve vibração/oscilação quando atordoado (muito mais intensa durante Counter Stun!)
  let vibX = 0;
  let vibY = 0;
  if (isStunned) {
    const now = performance.now();
    const intensity = isCounterStunned
      ? Math.max(0.55, Math.min(1, fighter.counterStunTimer / FIGHTER_CONSTANTS.counterStunDuration))
      : Math.min(1, fighter.stunTimer / FIGHTER_CONSTANTS.stunDuration);
    const boost = isCounterStunned ? 1.65 : fallbackDazeOverlay ? 1.35 : 1.0;
    vibX = Math.sin(now * (isCounterStunned ? 0.095 : 0.075)) * 3.6 * intensity * boost;
    vibY = Math.cos(now * (isCounterStunned ? 0.115 : 0.092)) * 2.6 * intensity * boost;
    tiltAngle += Math.sin(now * (isCounterStunned ? 0.085 : 0.06)) * 0.18 * intensity * boost;
  }

  ctx.save();
  ctx.translate(headPos.x + vibX, headPos.y + vibY);
  ctx.rotate(tiltAngle);

  if (activeSprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (!facingRight) {
      ctx.scale(-1, 1);
    }
    const drawSize = VISUAL_HEAD_RADIUS * 2.45;
    ctx.drawImage(activeSprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  } else {
    drawProceduralHead(ctx, 0, 0, facing, profile, isHit, isStunned);
  }

  ctx.restore();

  // Flash rápido na cabeça/nariz quando atingido (branco/vermelho intenso no Counter Hit)
  if (isHit || (isStunned && fallbackDazeOverlay)) {
    const flashAlpha = isHit
      ? Math.min(0.78, (fighter.hitFlashTimer / (isCounterStunned ? 0.36 : 0.22)) * 0.78)
      : 0.25;
    ctx.save();
    ctx.globalAlpha = flashAlpha;

    ctx.beginPath();
    ctx.arc(headPos.x + vibX, headPos.y + vibY, VISUAL_HEAD_RADIUS * 0.94, 0, Math.PI * 2);
    ctx.fillStyle =
      isHit && isCounterStunned
        ? Math.floor(performance.now() / 45) % 2 === 0
          ? '#ffffff'
          : '#ff3b30'
        : isHit
          ? '#ffffff'
          : '#fde047';
    ctx.fill();

    if (isHit) {
      ctx.beginPath();
      ctx.arc(nosePos.x, nosePos.y, isCounterStunned ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = isCounterStunned ? '#ff9f1c' : '#fef08a';
      ctx.fill();
    }
    ctx.restore();
  }

  // Estrelinhas girando ao redor da cabeça quando atordoado (mais estrelas e giro acelerado no Counter Stun)
  if (isStunned) {
    const starCount = isCounterStunned ? 5 : 3;
    const speed = isCounterStunned ? 0.032 : 0.018;
    const orbitR = VISUAL_HEAD_RADIUS + (isCounterStunned ? 11 : 8);
    const angle = performance.now() * speed;
    for (let i = 0; i < starCount; i++) {
      const a = angle + (i * Math.PI * 2) / starCount;
      const sx = headPos.x + vibX + Math.cos(a) * orbitR;
      const sy = headPos.y + vibY + Math.sin(a) * orbitR;
      ctx.save();
      drawStar(ctx, sx, sy, isCounterStunned ? 7.2 : 5.8, isCounterStunned ? 3.1 : 2.5, angle * 1.6);
      ctx.fillStyle = isCounterStunned && i % 2 === 1 ? '#ff9f1c' : '#ffd166';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0a0f1a';
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawSpringArm(
  ctx: CanvasRenderingContext2D,
  arm: ArmGeometry,
  gloveColor: string,
  accentColor: string,
  facing: 1 | -1
): void {
  const dx = arm.glove.x - arm.shoulder.x;
  const dy = arm.glove.y - arm.shoulder.y;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const coils = 8;
  const phase = performance.now() * 0.035;

  ctx.save();
  ctx.translate(arm.shoulder.x, arm.shoulder.y);
  ctx.rotate(angle);

  // Mola gigante dourada giratória (zig-zag senoidal)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const steps = coils * 4;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = len * t;
    const amp = 10 * Math.sin(t * Math.PI);
    const y = Math.sin(t * coils * Math.PI * 2 + phase) * amp;
    ctx.lineTo(x, y);
  }
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = '#0a0f1a';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  // Luva giratória na ponta da mola
  const r = FIGHTER_CONSTANTS.gloveRadius * 1.35;
  ctx.beginPath();
  ctx.arc(len, 0, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 215, 0, 0.4)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(len, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = gloveColor;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#0a0f1a';
  ctx.stroke();

  // Brilho na luva
  ctx.beginPath();
  ctx.arc(len + facing * 2, -3, r * 0.45, -Math.PI * 0.8, -Math.PI * 0.2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

function drawSpecialAuraEffect(
  ctx: CanvasRenderingContext2D,
  fighter: Fighter,
  glovePos: { x: number; y: number },
  opponent?: Fighter
): void {
  if (
    !fighter.specialActive ||
    fighter.stunTimer > 0 ||
    !fighter.punch.active ||
    fighter.punch.kind !== 'special'
  ) {
    return;
  }
  const spec = getActiveSpecialConfig(fighter);
  const color = spec.color || '#ffd166';
  const ext = getPunchExtension(fighter.punch);
  const f = fighter.facing;
  const now = performance.now();

  ctx.save();

  switch (spec.effectType) {
    case 'roar_heavy': {
      // Teté: aura vermelha pulsante + ondas de choque concêntricas no chão do ringue
      for (let i = 0; i < 3; i++) {
        const wave = ((now * 0.004 + i * 0.33) % 1);
        const r = VISUAL_HEAD_RADIUS + 10 + wave * 68;
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.globalAlpha = (1 - wave) * 0.75;
        ctx.lineWidth = 5 * (1 - wave * 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 20, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'fireball': {
      // Momó: luva em chamas + projétil/rastro flamejante laranja e vermelho em linha reta
      if (ext > 0.15) {
        const projX = glovePos.x + f * (ext * 42);
        const projY = glovePos.y;
        const tailLen = 58 * ext;

        // Cauda flamejante
        const grad = ctx.createLinearGradient(
          projX - f * tailLen,
          projY,
          projX + f * 18,
          projY
        );
        grad.addColorStop(0, 'rgba(255, 59, 48, 0)');
        grad.addColorStop(0.55, 'rgba(255, 149, 0, 0.85)');
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(projX - f * (tailLen * 0.35), projY, tailLen * 0.65, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Núcleo da bola de fogo
        const core = ctx.createRadialGradient(projX, projY, 3, projX, projY, 24);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.45, '#FF9500');
        core.addColorStop(0.85, '#FF3B30');
        core.addColorStop(1, 'rgba(255, 59, 48, 0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(projX, projY, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'dash_retreat': {
      // Murim: rastro verde-neon veloz (afterimages + linhas de vento)
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.34 - i * 0.08;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(
          fighter.x - f * i * (fighter.specialRetreatDone ? -18 : 20),
          fighter.y,
          VISUAL_HEAD_RADIUS - i * 3,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      for (const dy of [-22, -6, 10, 24]) {
        ctx.beginPath();
        ctx.moveTo(fighter.x - f * 14, fighter.y + dy);
        ctx.lineTo(fighter.x - f * 72, fighter.y + dy);
        ctx.stroke();
      }
      break;
    }

    case 'holy_beam': {
      // Nando: feixe de luz celestial descendo sobre o Nando + auréola/cruz na luva + raio curto sagrado
      const skyBeam = ctx.createLinearGradient(fighter.x, HUD_HEIGHT, fighter.x, fighter.y + 20);
      skyBeam.addColorStop(0, 'rgba(255, 215, 0, 0.05)');
      skyBeam.addColorStop(0.6, 'rgba(90, 200, 250, 0.32)');
      skyBeam.addColorStop(1, 'rgba(255, 255, 255, 0.55)');
      ctx.fillStyle = skyBeam;
      ctx.fillRect(fighter.x - 32, HUD_HEIGHT, 64, fighter.y - HUD_HEIGHT + 24);

      // Auréola dourada sobre o Nando
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(fighter.x, fighter.y - VISUAL_HEAD_RADIUS - 10, 18, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (ext > 0.15) {
        // Cruz de luz brilhante na ponta da luva
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(glovePos.x - 16, glovePos.y);
        ctx.lineTo(glovePos.x + 16, glovePos.y);
        ctx.moveTo(glovePos.x, glovePos.y - 16);
        ctx.lineTo(glovePos.x, glovePos.y + 16);
        ctx.stroke();

        // Raio curto de energia sagrada
        const rayLen = 82 * ext;
        const rayGrad = ctx.createLinearGradient(
          glovePos.x,
          glovePos.y,
          glovePos.x + f * rayLen,
          glovePos.y
        );
        rayGrad.addColorStop(0, '#ffffff');
        rayGrad.addColorStop(0.45, '#5AC8FA');
        rayGrad.addColorStop(0.8, '#FFD700');
        rayGrad.addColorStop(1, 'rgba(90, 200, 250, 0)');
        ctx.fillStyle = rayGrad;
        ctx.fillRect(
          f > 0 ? glovePos.x : glovePos.x - rayLen,
          glovePos.y - 14,
          rayLen,
          28
        );
      }
      break;
    }

    case 'tidal_wave': {
      // Crab ("Soco Chama Maré"): garra erguida + onda gigante azul-turquesa com espuma branca atravessando o ringue
      const prog = Math.min(1, fighter.punch.elapsed / Math.max(0.01, fighter.punch.duration));
      const waveProg = Math.min(1, Math.max(0, (prog - 0.18) / 0.72));
      const waveX = fighter.x + f * (54 + waveProg * 360);
      const waveH = 112 + Math.sin(now * 0.025) * 8;

      // Brilho aquático na garra erguida do Crab
      ctx.beginPath();
      ctx.arc(glovePos.x, glovePos.y, 18 + ext * 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 180, 216, 0.45)';
      ctx.fill();

      if (prog >= 0.16) {
        // Corpo da onda azul-turquesa com gradiente de profundidade
        const tailLen = 96;
        const wGrad = ctx.createLinearGradient(waveX - f * tailLen, fighter.y, waveX + f * 24, fighter.y);
        wGrad.addColorStop(0, 'rgba(0, 119, 182, 0)');
        wGrad.addColorStop(0.45, 'rgba(0, 180, 216, 0.78)');
        wGrad.addColorStop(0.85, 'rgba(144, 224, 239, 0.92)');
        wGrad.addColorStop(1, '#ffffff');

        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.ellipse(waveX - f * 26, fighter.y, tailLen * 0.65, waveH * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crista de espuma branca curvada na frente da onda
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(
          waveX - f * 12,
          fighter.y,
          waveH * 0.48,
          f > 0 ? -Math.PI * 0.44 : Math.PI * 0.56,
          f > 0 ? Math.PI * 0.44 : Math.PI * 1.44
        );
        ctx.stroke();

        // Espuma secundária turquesa brilhante
        ctx.strokeStyle = '#90E0EF';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(
          waveX - f * 26,
          fighter.y,
          waveH * 0.42,
          f > 0 ? -Math.PI * 0.38 : Math.PI * 0.62,
          f > 0 ? Math.PI * 0.38 : Math.PI * 1.38
        );
        ctx.stroke();
      }
      break;
    }

    case 'crab_stealth': {
      // Crab ("Soco Andando de Lado"): contorno ciano piscante durante furtividade + corte coral na reaparição
      const prog = Math.min(1, fighter.punch.elapsed / Math.max(0.01, fighter.punch.duration));
      if (fighter.stealthAlpha < 0.85) {
        const blink = 0.45 + Math.sin(now * 0.04) * 0.35;
        ctx.strokeStyle = `rgba(42, 157, 143, ${blink + 0.2})`;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (prog >= 0.7) {
        // Flash de corte da garra ao reaparecer!
        ctx.strokeStyle = '#FF6B35';
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(
          glovePos.x + f * 10,
          glovePos.y,
          28,
          f > 0 ? -Math.PI * 0.45 : Math.PI * 0.55,
          f > 0 ? Math.PI * 0.45 : Math.PI * 1.45
        );
        ctx.stroke();
      }
      break;
    }

    case 'aura_67_chaos': {
      // Cadu ("Soco 67"):
      // Fase 1 (~0.20s): "Farmando Aura" — aura multicolorida/magenta giratória + números "67" flutuando + confete
      // Fase 2 (>=0.20s): golpe rápido em zigue-zague/mola com rastro de confete e "67" estourando na luva
      const spin = now * 0.012;
      const chaosColors = ['#EC4899', '#FACC15', '#38BDF8', '#A855F7', '#4ADE80'];

      // Aura multicolorida/magenta giratória ao redor do Cadu
      const auraR = VISUAL_HEAD_RADIUS + 26 + ext * 16;
      const auraGrad = ctx.createRadialGradient(
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS * 0.4,
        fighter.x,
        fighter.y,
        auraR
      );
      auraGrad.addColorStop(0, 'rgba(236, 72, 153, 0.45)');
      auraGrad.addColorStop(0.55, 'rgba(168, 85, 247, 0.3)');
      auraGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Arcos multicoloridos girando
      for (let i = 0; i < 4; i++) {
        const startA = spin + (i * Math.PI) / 2;
        ctx.strokeStyle = chaosColors[i % chaosColors.length];
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 14 + (i % 2) * 6, startA, startA + 1.05);
        ctx.stroke();
      }

      if (fighter.punch.elapsed < 0.2) {
        // Fase 1: Números "67" flutuando para cima (farmando aura!)
        const p = fighter.punch.elapsed / 0.2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        for (let k = 0; k < 3; k++) {
          const ox = (k - 1) * 26;
          const oy = -VISUAL_HEAD_RADIUS - 10 - p * 22 - (k % 2) * 9;
          ctx.fillStyle = '#090e14';
          ctx.fillText('67', fighter.x + ox + 1.5, fighter.y + oy + 1.5);
          ctx.fillStyle = chaosColors[k];
          ctx.fillText('67', fighter.x + ox, fighter.y + oy);
        }
      } else {
        // Fase 2: Rastro caótico em zigue-zague/mola do corpo até a luva
        const startX = fighter.x + f * 16;
        const startY = fighter.y;
        const segs = 7;
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        for (let s = 1; s < segs; s++) {
          const t = s / segs;
          const lx = startX + (glovePos.x - startX) * t;
          const ly = startY + (glovePos.y - startY) * t + (s % 2 === 0 ? -12 : 12);
          ctx.lineTo(lx, ly);
        }
        ctx.lineTo(glovePos.x, glovePos.y);
        ctx.stroke();

        // Estouro "67" brilhante na ponta da luva
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#090e14';
        ctx.fillText('67', glovePos.x + 1.5, glovePos.y - 16.5);
        ctx.fillStyle = '#FACC15';
        ctx.fillText('67', glovePos.x, glovePos.y - 18);
      }
      break;
    }

    case 'camera_flash_punch': {
      // All-Z ("Soco Fotográfico"):
      // Fase 1 (~0.15s): moldura de visor de câmera "[   ]" + ponto vermelho REC enquadrando o rosto/nariz do oponente
      // Fase 2 (>=0.15s): flash fotográfico branco/amarelo com expansão rápida, fade-out suave e reflexos de lente
      const targetX = opponent ? opponent.x : fighter.x + f * 120;
      const targetY = opponent ? opponent.y : fighter.y;

      if (fighter.punch.elapsed < 0.15) {
        const focusProg = Math.min(1, fighter.punch.elapsed / 0.15);
        const halfW = 48 - focusProg * 11;
        const halfH = 44 - focusProg * 9;
        const cornerLen = 13;

        // Cantoneiras [   ] do visor de câmera
        ctx.strokeStyle = focusProg > 0.7 ? '#4ADE80' : '#FDE047';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.92;
        const signs: Array<[number, number]> = [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ];
        for (const [sx, sy] of signs) {
          const cx = targetX + sx * halfW;
          const cy = targetY + sy * halfH;
          ctx.beginPath();
          ctx.moveTo(cx - sx * cornerLen, cy);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx, cy - sy * cornerLen);
          ctx.stroke();
        }

        // Mira central de foco no nariz/rosto
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(targetX - 8, targetY);
        ctx.lineTo(targetX + 8, targetY);
        ctx.moveTo(targetX, targetY - 8);
        ctx.lineTo(targetX, targetY + 8);
        ctx.stroke();

        // Ponto vermelho REC no canto superior esquerdo do visor
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(targetX - halfW + 10, targetY - halfH - 9, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('REC', targetX - halfW + 18, targetY - halfH - 9);
      } else {
        // Disparo do flash branco/amarelo com expansão rápida e fade-out confortável
        const flashElapsed = fighter.punch.elapsed - 0.15;
        const flashDur = Math.max(0.15, fighter.punch.duration - 0.15);
        const flashT = Math.min(1, flashElapsed / flashDur);
        const fade = Math.max(0, 1 - flashT);

        // Cone direcional de luz do flash saindo da luva
        const coneLen = 90 + flashT * 115;
        const coneGrad = ctx.createRadialGradient(
          glovePos.x,
          glovePos.y,
          6,
          glovePos.x + f * (coneLen * 0.45),
          glovePos.y,
          coneLen
        );
        coneGrad.addColorStop(0, `rgba(255, 255, 255, ${0.62 * fade})`);
        coneGrad.addColorStop(0.42, `rgba(253, 224, 71, ${0.46 * fade})`);
        coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.arc(glovePos.x + f * (coneLen * 0.3), glovePos.y, coneLen, 0, Math.PI * 2);
        ctx.fill();

        // Anéis de reflexo de lente (lens flare)
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.75 * fade})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(glovePos.x, glovePos.y, 18 + flashT * 52, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(glovePos.x + f * 32, glovePos.y, 12 + flashT * 28, 0, Math.PI * 2);
        ctx.stroke();

        // Estrela brilhante na ponta da luva
        const starR = (16 + ext * 14) * fade;
        if (starR > 2) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(glovePos.x - starR, glovePos.y);
          ctx.lineTo(glovePos.x + starR, glovePos.y);
          ctx.moveTo(glovePos.x, glovePos.y - starR);
          ctx.lineTo(glovePos.x, glovePos.y + starR);
          ctx.stroke();
        }
      }
      break;
    }

    case 'ritalina_focus_rush': {
      // Gabiru ("Soco Ritalina"):
      // Fase 1 (~0.15s): balõezinhos e pontos de interrogação "?" acima da cabeça ("o que eu ia fazer mesmo?")
      // Fase 2 (>=0.15s): aura azul-ciano/branca de HIPERFOCO + investida veloz em linha reta com linhas de velocidade
      if (fighter.punch.elapsed < 0.15) {
        const phaseT = fighter.punch.elapsed / 0.15;
        const bob = Math.sin(phaseT * Math.PI) * 6;
        const bx = fighter.x;
        const by = fighter.y - VISUAL_HEAD_RADIUS - 20 - bob;

        // Balõezinhos de pensamento subindo da cabeça
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx - 6, by + 18, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(bx + 2, by + 10, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Nuvem/balão principal com "?"
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(bx - 24, by - 16, 48, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = '#0E7490';
        ctx.fillText('? ? ?', bx, by - 3.5);
      } else {
        // Aura azul-ciano e branca de HIPERFOCO
        const auraGrad = ctx.createRadialGradient(
          fighter.x,
          fighter.y,
          VISUAL_HEAD_RADIUS * 0.4,
          fighter.x,
          fighter.y,
          VISUAL_HEAD_RADIUS + 34 + ext * 18
        );
        auraGrad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
        auraGrad.addColorStop(0.45, 'rgba(6, 182, 212, 0.44)');
        auraGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 34 + ext * 18, 0, Math.PI * 2);
        ctx.fill();

        // Linhas de velocidade de investida em linha reta
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const dy = (i - 2) * 13;
          const len = 46 + ext * 58 + (i % 2) * 16;
          ctx.strokeStyle = i % 2 === 0 ? '#06B6D4' : '#FFFFFF';
          ctx.globalAlpha = 0.88;
          ctx.lineWidth = i % 2 === 0 ? 4 : 2.5;
          ctx.beginPath();
          ctx.moveTo(fighter.x - f * 10, fighter.y + dy);
          ctx.lineTo(fighter.x - f * (10 + len), fighter.y + dy);
          ctx.stroke();
        }

        // Brilho intenso de hiperfoco na luva atacante + estrela ciano/branca
        const glowR = 16 + ext * 12;
        ctx.fillStyle = 'rgba(103, 232, 249, 0.72)';
        ctx.beginPath();
        ctx.arc(glovePos.x, glovePos.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(glovePos.x - glowR * 1.1, glovePos.y);
        ctx.lineTo(glovePos.x + glowR * 1.1, glovePos.y);
        ctx.moveTo(glovePos.x, glovePos.y - glowR * 1.1);
        ctx.lineTo(glovePos.x, glovePos.y + glowR * 1.1);
        ctx.stroke();
      }
      break;
    }

    case 'grau_blood_strike': {
      // Xiney ("Soco do Grau"): rastro carmesim/plasma de empinada + respingos cartunescos vermelho-sangue e bordô
      const auraGrad = ctx.createRadialGradient(
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS * 0.4,
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS + 30 + ext * 18
      );
      auraGrad.addColorStop(0, 'rgba(220, 38, 38, 0.42)');
      auraGrad.addColorStop(0.55, 'rgba(127, 29, 29, 0.28)');
      auraGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 30 + ext * 18, 0, Math.PI * 2);
      ctx.fill();

      // Linhas de velocidade / "grau" carmesim saindo por trás do corpo
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const dy = (i - 1.5) * 14;
        const len = 34 + ext * 44 + (i % 2) * 12;
        ctx.strokeStyle = i % 2 === 0 ? '#DC2626' : '#7F1D1D';
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 4 - (i % 2);
        ctx.beginPath();
        ctx.moveTo(fighter.x - f * 12, fighter.y + dy);
        ctx.lineTo(fighter.x - f * (12 + len), fighter.y + dy + f * 6);
        ctx.stroke();
      }

      // Arco de plasma carmesim e respingos estilizados na luva atacante
      if (ext > 0.1) {
        const arcR = 20 + ext * 18;
        ctx.strokeStyle = '#DC2626';
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(
          glovePos.x - f * 6,
          glovePos.y,
          arcR,
          f > 0 ? -Math.PI * 0.55 : Math.PI * 0.45,
          f > 0 ? Math.PI * 0.55 : Math.PI * 1.55
        );
        ctx.stroke();

        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(
          glovePos.x - f * 4,
          glovePos.y,
          arcR - 5,
          f > 0 ? -Math.PI * 0.42 : Math.PI * 0.58,
          f > 0 ? Math.PI * 0.42 : Math.PI * 1.42
        );
        ctx.stroke();

        // Gotículas/respingos bordô e carmesim cartunescos
        for (let k = 0; k < 6; k++) {
          const a = (f > 0 ? 0 : Math.PI) + ((k - 2.5) / 2.5) * 0.85;
          const dist = 16 + ext * 26 + (k % 2) * 9;
          const sx = glovePos.x + Math.cos(a) * dist;
          const sy = glovePos.y + Math.sin(a) * dist;
          ctx.fillStyle = k % 2 === 0 ? '#DC2626' : '#7F1D1D';
          ctx.beginPath();
          ctx.ellipse(sx, sy, 5.5, 3, a, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'drumstick_melody': {
      // Denilson ("Soco das Baquetas"): aura azul-royal/dourada + ondas sonoras + brilho nas luvas
      const auraGrad = ctx.createRadialGradient(
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS * 0.45,
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS + 28 + ext * 16
      );
      auraGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      auraGrad.addColorStop(0.6, 'rgba(255, 215, 0, 0.22)');
      auraGrad.addColorStop(1, 'rgba(37, 99, 235, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 28 + ext * 16, 0, Math.PI * 2);
      ctx.fill();

      // Ondas sonoras em leque à frente da luva atacante
      for (let i = 0; i < 3; i++) {
        const waveR = 16 + i * 16 + ext * 24;
        ctx.strokeStyle = i % 2 === 0 ? '#38BDF8' : '#FFD700';
        ctx.globalAlpha = 0.8 - i * 0.2;
        ctx.lineWidth = 3.5 - i * 0.6;
        ctx.beginPath();
        ctx.arc(
          glovePos.x,
          glovePos.y,
          waveR,
          f > 0 ? -Math.PI * 0.36 : Math.PI * 0.64,
          f > 0 ? Math.PI * 0.36 : Math.PI * 1.36
        );
        ctx.stroke();
      }

      // Brilho azul/dourado intenso na luva durante a virada de bateria
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(glovePos.x, glovePos.y, 13 + ext * 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    }

    case 'coin_shower': {
      // Juju: aura real dourada e brilhante com cintilações de riqueza ao redor do lutador e da luva
      const auraGrad = ctx.createRadialGradient(
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS * 0.5,
        fighter.x,
        fighter.y,
        VISUAL_HEAD_RADIUS + 26 + ext * 14
      );
      auraGrad.addColorStop(0, 'rgba(255, 215, 0, 0.32)');
      auraGrad.addColorStop(0.65, 'rgba(236, 72, 153, 0.18)');
      auraGrad.addColorStop(1, 'rgba(255, 215, 0, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 26 + ext * 14, 0, Math.PI * 2);
      ctx.fill();

      // Anel dourado pulsante
      ctx.strokeStyle = '#FFD700';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 12 + ext * 10, 0, Math.PI * 2);
      ctx.stroke();

      // Brilho estelar na ponta da luva atacante
      if (ext > 0.12) {
        const sparkR = 14 + ext * 10;
        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(glovePos.x, glovePos.y, sparkR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(glovePos.x - sparkR, glovePos.y);
        ctx.lineTo(glovePos.x + sparkR, glovePos.y);
        ctx.moveTo(glovePos.x, glovePos.y - sparkR);
        ctx.lineTo(glovePos.x, glovePos.y + sparkR);
        ctx.stroke();
      }
      break;
    }

    case 'comeback_uppercut': {
      // El Primo ("Golpe da Virada"): rastro giratório dourado e branco + ondas de choque + gancho ascendente
      const spin = now * 0.015;
      for (let i = 0; i < 3; i++) {
        const wave = (now * 0.0045 + i * 0.33) % 1;
        const r = VISUAL_HEAD_RADIUS + 8 + wave * 64;
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 === 0 ? '#FFD700' : '#FFFFFF';
        ctx.globalAlpha = (1 - wave) * 0.8;
        ctx.lineWidth = 4.5 * (1 - wave * 0.45);
        ctx.stroke();
      }

      // Espiral giratória dourada e branca em torno do gancho
      for (let arm = 0; arm < 2; arm++) {
        const baseA = spin + arm * Math.PI;
        ctx.strokeStyle = arm === 0 ? '#FFD700' : '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const frac = s / 18;
          const a = baseA + frac * Math.PI * 2.2 * f;
          const rad = 14 + frac * (34 + ext * 26);
          const px = fighter.x + f * (frac * 36 * ext) + Math.cos(a) * rad * 0.55;
          const py = fighter.y + Math.sin(a) * rad * 0.72;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Arco luminoso do gancho ascendente na luva vermelha gigante
      if (ext > 0.12) {
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(
          glovePos.x - f * 10,
          glovePos.y,
          24 + ext * 12,
          f > 0 ? -Math.PI * 0.65 : Math.PI * 0.35,
          f > 0 ? Math.PI * 0.55 : Math.PI * 1.55
        );
        ctx.stroke();
      }
      break;
    }

    case 'gavel_slam': {
      // Imoraes ("Soco Monocrático"): feixe vertical pesado vermelho e preto + martelo/sentença
      const impactX = ext > 0.15 ? glovePos.x + f * (26 * ext) : fighter.x + f * 32;
      const impactY = ext > 0.15 ? glovePos.y : fighter.y;

      // Feixe vertical vermelho e preto descendo sobre o alvo
      const beamW = 58 + ext * 22;
      const beamGrad = ctx.createLinearGradient(impactX - beamW / 2, HUD_HEIGHT, impactX + beamW / 2, HUD_HEIGHT);
      beamGrad.addColorStop(0, 'rgba(15, 15, 15, 0)');
      beamGrad.addColorStop(0.2, 'rgba(20, 10, 14, 0.78)');
      beamGrad.addColorStop(0.5, 'rgba(255, 59, 48, 0.88)');
      beamGrad.addColorStop(0.8, 'rgba(20, 10, 14, 0.78)');
      beamGrad.addColorStop(1, 'rgba(15, 15, 15, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(impactX - beamW / 2, HUD_HEIGHT, beamW, impactY - HUD_HEIGHT + 28);

      // Anel de sentença e fissuras radiais no chão do ringue
      const slamR = 26 + ext * 44;
      ctx.strokeStyle = '#FF3B30';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(impactX, impactY, slamR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.2;
        ctx.beginPath();
        ctx.moveTo(impactX + Math.cos(a) * 14, impactY + Math.sin(a) * 14);
        ctx.lineTo(impactX + Math.cos(a) * (slamR + 18), impactY + Math.sin(a) * (slamR + 18));
        ctx.stroke();
      }

      // Ícone estilizado de martelo de juiz no ponto de impacto
      if (ext > 0.18) {
        ctx.save();
        ctx.translate(impactX, impactY - 12);
        ctx.rotate(f * -0.45 * (1 - ext * 0.7));
        ctx.fillStyle = '#111111';
        ctx.strokeStyle = '#FF3B30';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-5, -2, 10, 28);
        ctx.strokeRect(-5, -2, 10, 28);
        ctx.fillRect(-20, -14, 40, 15);
        ctx.strokeRect(-20, -14, 40, 15);
        ctx.restore();
      }
      break;
    }

    case 'crimson_vortex': {
      // Jararaca ("Soco Bolivariano"): onda expansiva vermelha com estrelas douradas + rastro duplo veloz
      const spin = now * 0.01;
      for (let i = 0; i < 3; i++) {
        const wave = (now * 0.005 + i * 0.33) % 1;
        const r = VISUAL_HEAD_RADIUS + 12 + wave * 76;
        ctx.strokeStyle = i === 0 ? '#FF1744' : '#D92626';
        ctx.globalAlpha = (1 - wave) * 0.82;
        ctx.lineWidth = 5 * (1 - wave * 0.45);
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Estrelas douradas orbitando a onda rubra
      const drawStar = (sx: number, sy: number, outerR: number, innerR: number, rot: number): void => {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? outerR : innerR;
          const a = rot + (k * Math.PI) / 5 - Math.PI / 2;
          const px = sx + Math.cos(a) * rad;
          const py = sy + Math.sin(a) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };

      ctx.fillStyle = '#FFD700';
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < 6; i++) {
        const a = spin + (i * Math.PI * 2) / 6;
        const orbR = VISUAL_HEAD_RADIUS + 20 + ext * 22;
        drawStar(
          fighter.x + Math.cos(a) * orbR,
          fighter.y + Math.sin(a) * orbR,
          8,
          3.5,
          a
        );
      }

      // Rastro duplo veloz em direção ao oponente
      if (ext > 0.12) {
        const trailLen = 88 * ext;
        for (const offsetY of [-13, 13]) {
          const grad = ctx.createLinearGradient(
            glovePos.x - f * 20,
            glovePos.y + offsetY,
            glovePos.x + f * trailLen,
            glovePos.y + offsetY
          );
          grad.addColorStop(0, 'rgba(255, 23, 68, 0.15)');
          grad.addColorStop(0.55, 'rgba(255, 23, 68, 0.92)');
          grad.addColorStop(1, '#FFD700');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(glovePos.x - f * 12, glovePos.y + offsetY);
          ctx.lineTo(glovePos.x + f * trailLen, glovePos.y + offsetY);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFD700';
        drawStar(glovePos.x + f * trailLen, glovePos.y, 13, 5.5, spin * 2);
      }
      break;
    }

    case 'trickster':
    default: {
      // Bigode / clássico: aura dourada malandra pulsante
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 14 + ext * 10, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 4;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

// ============================================================================
// REAÇÕES MODULARES DE NÊMESIS / RIVALIDADE ACIMA DA CABEÇA (HeadReactionEffect)
// ============================================================================
type HeadReactionRenderer = (
  ctx: CanvasRenderingContext2D,
  fighter: Fighter,
  reaction: HeadReactionEffect
) => void;

function drawComicSweatDrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#090e14';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.quadraticCurveTo(6.5, 1.5, 0, 7);
  ctx.quadraticCurveTo(-6.5, 1.5, 0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(-1.8, 0.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawComicHeart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#090e14';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.42);
  ctx.bezierCurveTo(-size * 0.95, -size * 0.15, -size * 0.72, -size * 0.95, 0, -size * 0.35);
  ctx.bezierCurveTo(size * 0.72, -size * 0.95, size * 0.95, -size * 0.15, 0, size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawReactionTagPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tag: string,
  borderColor: string,
  textColor: string
): void {
  const trimmed = tag.trim();
  if (!trimmed) return;
  ctx.save();
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const w = Math.min(168, Math.max(66, ctx.measureText(trimmed).width + 14));
  const h = 17;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(trimmed, cx, cy + 0.5, w - 10);
  ctx.restore();
}

const REACTION_RENDERERS: Record<NemesisIntroReaction, HeadReactionRenderer> = {
  fear: (ctx, fighter, reaction) => {
    const t = reaction.elapsed;
    const baseY = fighter.y - VISUAL_HEAD_RADIUS - 22;

    if (t < 0.6) {
      // Fase 1 (0.0s..0.6s): Ponto de exclamação vermelho grande "!" saltando acima da cabeça
      const p = t / 0.6;
      const bounce = Math.sin(p * Math.PI) * 12;
      const scale = 0.75 + Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * 0.45;
      ctx.save();
      ctx.translate(fighter.x, baseY - bounce);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 32px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090e14';
      ctx.strokeText('!', 0, 0);
      ctx.fillStyle = '#EF4444';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    } else {
      // Fase 2 (0.6s..2.5s): Gotas azuis de suor frio voando da testa + brilho pálido/azulado piscante
      const phaseT = t - 0.6;
      if (Math.floor(phaseT * 14) % 2 === 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(147, 197, 253, 0.24)';
        ctx.beginPath();
        ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = 0; i < 4; i++) {
        const cycle = (phaseT * 1.9 + i * 0.25) % 1;
        const side = i % 2 === 0 ? -1 : 1;
        const dx = side * (16 + cycle * 28);
        const dy = -12 - Math.sin(cycle * Math.PI) * 18 + cycle * 24;
        ctx.save();
        ctx.globalAlpha = 1 - cycle * 0.75;
        drawComicSweatDrop(ctx, fighter.x + dx, fighter.y - 12 + dy, 0.92 - cycle * 0.25);
        ctx.restore();
      }

      if (reaction.tag) {
        drawReactionTagPill(ctx, fighter.x, baseY - 12, reaction.tag, '#38BDF8', '#E0F2FE');
      }
    }
  },

  disdain: (ctx, fighter, reaction) => {
    // Balão de desprezo elitista (sobrancelha arqueada / olhar de nojo + "..." + tag)
    const t = reaction.elapsed;
    const bob = Math.sin(t * 4.5) * 2.5;
    const bx = fighter.x - fighter.facing * 6;
    const by = fighter.y - VISUAL_HEAD_RADIUS - 28 + bob;

    ctx.save();
    ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
    ctx.strokeStyle = '#9333EA';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bx - 28, by - 14, 56, 26, 11);
    ctx.fill();
    ctx.stroke();

    // Sobrancelha arqueada + olhinho semicerrado cartunesco de desprezo
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - 16, by - 5);
    ctx.quadraticCurveTo(bx - 10, by - 9, bx - 4, by - 5);
    ctx.moveTo(bx - 15, by + 1);
    ctx.lineTo(bx - 5, by + 1);
    ctx.stroke();

    // Reticências de desprezo "..."
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#581C87';
    ctx.fillText('...', bx + 1, by);

    // Pequena nuvem verde/roxa de nojo
    ctx.fillStyle = 'rgba(163, 230, 53, 0.85)';
    ctx.beginPath();
    ctx.arc(bx + 26, by - 10, 4.5, 0, Math.PI * 2);
    ctx.arc(bx + 32, by - 15, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (reaction.tag && t > 0.35) {
      drawReactionTagPill(ctx, bx, by - 24, reaction.tag, '#C084FC', '#F3E8FF');
    }
  },

  secret_crush: (ctx, fighter, reaction) => {
    const t = reaction.elapsed;
    const baseY = fighter.y - VISUAL_HEAD_RADIUS - 14;

    if (t < 1.3) {
      // Fase 1 (0.0s..1.3s): Corações rosa/vermelhos saltando em espiral da cabeça do Momó
      const heartColors = ['#F472B6', '#EC4899', '#FB7185', '#F43F5E', '#F9A8D4'];
      ctx.save();
      ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, VISUAL_HEAD_RADIUS + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < 5; i++) {
        const cycle = (t * 0.95 + i * 0.2) % 1;
        const spiralAngle = cycle * Math.PI * 2.4 + i * 1.2;
        const hx = fighter.x + Math.cos(spiralAngle) * (10 + cycle * 22);
        const hy = baseY - cycle * 44;
        ctx.save();
        ctx.globalAlpha = Math.sin(cycle * Math.PI);
        drawComicHeart(ctx, hx, hy, 7.5 + (i % 2) * 2.5, heartColors[i]);
        ctx.restore();
      }
    } else {
      // Fase 2 (1.3s..2.4s): Corações somem de repente e ele disfarça com suor/vergonha + "..." / "!"
      const disguiseT = t - 1.3;
      const bx = fighter.x;
      const by = baseY - 14;

      // Estouro rápido inicial dos corações (0..0.22s da fase 2)
      if (disguiseT < 0.22) {
        const popR = 14 + (disguiseT / 0.22) * 24;
        ctx.save();
        ctx.strokeStyle = `rgba(244, 114, 182, ${1 - disguiseT / 0.22})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(fighter.x, baseY - 16, popR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Balãozinho de disfarce "! ..." + gotinha de suor
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 24, by - 13, 48, 22, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#0F172A';
      ctx.fillText('! ...', bx, by - 1.5);
      ctx.restore();

      drawComicSweatDrop(ctx, fighter.x + 24, fighter.y - 18 + Math.sin(disguiseT * 10) * 3, 0.95);
      if (reaction.tag) {
        drawReactionTagPill(ctx, bx, by - 22, reaction.tag, '#F472B6', '#FCE7F3');
      }
    }
  },

  anger: (ctx, fighter, reaction) => {
    const t = reaction.elapsed;
    const pulse = 1 + Math.sin(t * 16) * 0.16;
    const vx = fighter.x + 18;
    const vy = fighter.y - VISUAL_HEAD_RADIUS - 12;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(3, 3);
      ctx.quadraticCurveTo(6, 6, 10, 3);
      ctx.stroke();
    }
    ctx.restore();
    if (reaction.tag) {
      drawReactionTagPill(ctx, fighter.x, vy - 18, reaction.tag, '#EF4444', '#FEE2E2');
    }
  },

  sweat: (ctx, fighter, reaction) => {
    const t = reaction.elapsed;
    const baseY = fighter.y - VISUAL_HEAD_RADIUS - 14;
    for (let i = 0; i < 2; i++) {
      const cycle = (t * 1.4 + i * 0.5) % 1;
      drawComicSweatDrop(
        ctx,
        fighter.x + (i === 0 ? -18 : 18),
        baseY + cycle * 18,
        0.95 - cycle * 0.2
      );
    }
    if (reaction.tag) {
      drawReactionTagPill(ctx, fighter.x, baseY - 14, reaction.tag, '#38BDF8', '#E0F2FE');
    }
  },
};

function drawHeadReactionEffect(ctx: CanvasRenderingContext2D, fighter: Fighter): void {
  const reaction = fighter.headReaction;
  if (!reaction || fighter.stunTimer > 0) return;
  const renderer = REACTION_RENDERERS[reaction.type];
  if (renderer) {
    renderer(ctx, fighter, reaction);
  }
}

function drawFighter(
  ctx: CanvasRenderingContext2D,
  fighter: Fighter,
  assets: AssetManager,
  opponent?: Fighter
): void {
  const geom = getFighterGeometry(fighter);
  const armSprite = assets.getArmSprite(fighter.profile.id);
  const activeSpec = getActiveSpecialConfig(fighter);
  const effectType = activeSpec.effectType;

  ctx.save();
  const isGlitchIntangible = Boolean(fighter.isIntangible && fighter.intangibleTimer > 0);
  const glitchTick = Math.floor(performance.now() / 36);
  const glitchAlpha = isGlitchIntangible ? (glitchTick % 2 === 0 ? 0.52 : 0.84) : 1;
  const stealthAlpha = Math.max(0.15, Math.min(1, (fighter.stealthAlpha ?? 1) * glitchAlpha));
  ctx.globalAlpha = stealthAlpha;
  if (isGlitchIntangible) {
    const jitterX = ((glitchTick * 17) % 7) - 3;
    ctx.translate(jitterX, 0);
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(fighter.x, fighter.y + 8, VISUAL_HEAD_RADIUS + 6, VISUAL_HEAD_RADIUS + 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const isSpecialVisualActive =
    fighter.specialActive &&
    fighter.stunTimer <= 0 &&
    fighter.punch.active &&
    fighter.punch.kind === 'special';

  // Efeito especial de aura/energia exclusivamente enquanto o especial estiver ativo e sem stun
  if (isSpecialVisualActive) {
    const activeGlove =
      fighter.punch.arm === 'top' ? geom.topArm.glove : geom.bottomArm.glove;
    drawSpecialAuraEffect(ctx, fighter, activeGlove, opponent);
  }

  // Xiney ("grau_blood_strike"): empinada ("grau") agressiva do corpo durante o especial!
  if (isSpecialVisualActive && effectType === 'grau_blood_strike') {
    const ext = getPunchExtension(fighter.punch);
    const tiltAngle = -fighter.facing * (0.24 + ext * 0.24);
    const wheelieScale = 1 + ext * 0.11;
    ctx.translate(fighter.x, fighter.y);
    ctx.rotate(tiltAngle);
    ctx.scale(wheelieScale, wheelieScale);
    ctx.translate(-fighter.x, -fighter.y);
  }

  // Micro-movimentos corporais/cabeça das reações de nêmesis no início do round
  if (fighter.headReaction && fighter.stunTimer <= 0) {
    const r = fighter.headReaction;
    if (r.type === 'fear' && r.elapsed >= 0.6) {
      const microShake = Math.sin(r.elapsed * 58) * 3.2;
      ctx.translate(microShake, 0);
    } else if (r.type === 'disdain') {
      const lean = Math.min(1, r.elapsed / 0.25);
      ctx.translate(fighter.x - fighter.facing * 4 * lean, fighter.y);
      ctx.rotate(-fighter.facing * 0.14 * lean);
      ctx.translate(-fighter.x, -fighter.y);
    } else if (r.type === 'secret_crush' && r.elapsed >= 1.3) {
      const wobble = Math.sin((r.elapsed - 1.3) * 18) * 0.16;
      ctx.translate(fighter.x, fighter.y);
      ctx.rotate(wobble);
      ctx.translate(-fighter.x, -fighter.y);
    } else if (r.type === 'anger') {
      ctx.translate(Math.sin(r.elapsed * 45) * 1.8, 0);
    }
  }

  // Easter egg de rivalidade (Cadu vs Bigode): ícone cômico de susto "!" e gotinha de suor acima da cabeça
  if (fighter.fearTimer > 0) {
    const bob = Math.sin(performance.now() * 0.022) * 3.5;
    const fx = fighter.x;
    const fy = fighter.y - VISUAL_HEAD_RADIUS - 18 + bob;
    ctx.save();
    // Exclamação vermelha "!"
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090e14';
    ctx.strokeText('!', fx - 10, fy);
    ctx.fillStyle = '#EF4444';
    ctx.fillText('!', fx - 10, fy);

    // Gotinha de suor azul cômica
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#090e14';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx + 10, fy - 9);
    ctx.quadraticCurveTo(fx + 17, fy + 2, fx + 10, fy + 8);
    ctx.quadraticCurveTo(fx + 3, fy + 2, fx + 10, fy - 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawHeadReactionEffect(ctx, fighter);

  // Aura pulsante ao redor das luvas quando o Especial está PRONTO (100%)
  if (fighter.isSpecialReady && !isSpecialVisualActive && fighter.stunTimer <= 0) {
    const readyPulse = 0.35 + (Math.sin(performance.now() * 0.012) * 0.5 + 0.5) * 0.45;
    const readyColor = fighter.profile.special?.color || '#ffd166';
    ctx.save();
    ctx.globalAlpha = readyPulse;
    ctx.strokeStyle = readyColor;
    ctx.lineWidth = 3.5;
    for (const g of [geom.topArm.glove, geom.bottomArm.glove]) {
      ctx.beginPath();
      ctx.arc(g.x, g.y, FIGHTER_CONSTANTS.gloveRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Camada 1: Braços articulados customizáveis (socos normais usam estritamente o visualStyle base)
  const isTopPower =
    fighter.punch.active &&
    fighter.punch.arm === 'top' &&
    (fighter.punch.kind === 'short' || (isSpecialVisualActive && fighter.punch.kind === 'special'));
  const isBottomPower =
    fighter.punch.active &&
    fighter.punch.arm === 'bottom' &&
    (fighter.punch.kind === 'short' || (isSpecialVisualActive && fighter.punch.kind === 'special'));

  // Teté ("roar_heavy") e El Primo ("comeback_uppercut"): ampliam braços/luva vermelha gigante APENAS durante especial ativo sem stun
  const effectiveStyle: VisualStyle =
    isSpecialVisualActive && effectType === 'roar_heavy'
      ? {
          ...fighter.profile.visualStyle,
          armScale: Math.min(1.6, fighter.profile.visualStyle.armScale * (fighter.armScaleMultiplier || 1.45)),
          gloveColor: '#FF3B30',
        }
      : isSpecialVisualActive && effectType === 'comeback_uppercut'
        ? {
            ...fighter.profile.visualStyle,
            armScale: Math.min(1.65, fighter.profile.visualStyle.armScale * (fighter.armScaleMultiplier || 1.42)),
            gloveColor: '#D92626',
          }
        : fighter.profile.visualStyle;

  // Bigode ("trickster"): finta com o braço oposto + mola gigante giratória APENAS durante especial ativo sem stun
  const isTricksterTop =
    isSpecialVisualActive && effectType === 'trickster' && fighter.punch.arm === 'top';
  const isTricksterBottom =
    isSpecialVisualActive && effectType === 'trickster' && fighter.punch.arm === 'bottom';

  ctx.save();
  if (isTricksterTop) {
    // Finta rápida com o braço inferior
    const feintArm: ArmGeometry = {
      ...geom.bottomArm,
      glove: {
        x: geom.bottomArm.glove.x + fighter.facing * 14,
        y: geom.bottomArm.glove.y + 12,
      },
    };
    drawStyledArm(ctx, feintArm, effectiveStyle, armSprite, fighter.facing, 1, false);
    drawSpringArm(
      ctx,
      geom.topArm,
      effectiveStyle.gloveColor,
      fighter.profile.special.color,
      fighter.facing
    );
  } else if (isTricksterBottom) {
    const feintArm: ArmGeometry = {
      ...geom.topArm,
      glove: {
        x: geom.topArm.glove.x + fighter.facing * 14,
        y: geom.topArm.glove.y - 12,
      },
    };
    drawStyledArm(ctx, feintArm, effectiveStyle, armSprite, fighter.facing, -1, false);
    drawSpringArm(
      ctx,
      geom.bottomArm,
      effectiveStyle.gloveColor,
      fighter.profile.special.color,
      fighter.facing
    );
  } else {
    drawStyledArm(ctx, geom.topArm, effectiveStyle, armSprite, fighter.facing, -1, isTopPower);
    drawStyledArm(
      ctx,
      geom.bottomArm,
      effectiveStyle,
      armSprite,
      fighter.facing,
      1,
      isBottomPower
    );
  }
  ctx.restore();

  // Camada 2: Cabeça grande e expressiva (headNormal / headHit ou fallback vetorial)
  drawExpressiveHead(ctx, fighter, geom.head, geom.nose, assets);

  // Especial 1 do Atari ("Glitch"): scanlines deslocadas e fatias horizontais piscando (#000000, #00FF88, #FF0055)
  if (isGlitchIntangible) {
    const sliceColors = ['#000000', '#00FF88', '#FF0055'];
    ctx.save();
    ctx.globalAlpha = 0.88;
    const baseLeft = Math.round(fighter.x - VISUAL_HEAD_RADIUS - 14);
    const baseTop = Math.round(fighter.y - VISUAL_HEAD_RADIUS - 8);
    const totalW = VISUAL_HEAD_RADIUS * 2 + 28;
    const totalH = VISUAL_HEAD_RADIUS * 2 + 16;
    for (let s = 0; s < 7; s++) {
      const hash = (glitchTick * 13 + s * 29) % 100;
      const sy = baseTop + Math.round(((s + 0.35) / 7) * totalH);
      const sh = 3 + (hash % 4);
      const sxOffset = ((hash % 19) - 9) * 2;
      const sw = Math.round(totalW * (0.45 + (hash % 45) / 100));
      ctx.fillStyle = sliceColors[(glitchTick + s) % sliceColors.length];
      ctx.fillRect(baseLeft + sxOffset, sy, sw, sh);
    }
    // Scanlines finas estilo TV CRT com falha de cartucho
    ctx.fillStyle = 'rgba(0, 255, 136, 0.25)';
    for (let y = baseTop; y < baseTop + totalH; y += 5) {
      ctx.fillRect(baseLeft, y, totalW, 1);
    }
    ctx.restore();
  }

  // Especial 2 do Atari ("Ping Pong"): flash branco quadrado na outra luva indicando a janela de timing (~0.35s)
  if (fighter.pingPongWindowTimer > 0 && fighter.pingPongNextArm) {
    const cueGlove =
      fighter.pingPongNextArm === 'top' ? geom.topArm.glove : geom.bottomArm.glove;
    const windowElapsed = fighter.pingPongWindowTotal - fighter.pingPongWindowTimer;
    const inSweetSpot = windowElapsed >= 0.055;
    const pulse = Math.floor(performance.now() / 45) % 2 === 0;
    const sqSize = inSweetSpot ? (pulse ? 30 : 24) : 16;
    ctx.save();
    ctx.globalAlpha = inSweetSpot ? 0.96 : 0.45;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(
      Math.round(cueGlove.x - sqSize / 2),
      Math.round(cueGlove.y - sqSize / 2),
      sqSize,
      sqSize
    );
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      Math.round(cueGlove.x - sqSize / 2),
      Math.round(cueGlove.y - sqSize / 2),
      sqSize,
      sqSize
    );
    ctx.restore();
  }

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerRadius: number,
  innerRadius: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = rotation + (i * Math.PI) / 5;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawEffects(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const sp of state.impactSparks) {
    const t = Math.min(1, sp.elapsed / sp.duration);
    const alpha = 1 - t;
    const r = sp.radius * (0.4 + t * 0.85);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sp.color;
    ctx.lineWidth = 3 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(sp.x + Math.cos(a) * (r * 0.45), sp.y + Math.sin(a) * (r * 0.45));
      ctx.lineTo(sp.x + Math.cos(a) * (r * 1.15), sp.y + Math.sin(a) * (r * 1.15));
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const p of state.particles) {
    const t = Math.min(1, p.elapsed / p.duration);
    const alpha = 1 - t * t;
    const scale = 1 - t * 0.35;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.lineWidth = 1.2;

    if (p.shape === 'star') {
      const outer = p.size * scale;
      drawStar(ctx, p.x, p.y, outer, outer * 0.46, p.rotation);
      ctx.fill();
      ctx.stroke();
    } else if (p.shape === 'bill') {
      // Nota de dinheiro giratória (Bigode - Soco da Vigarice)
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      const bw = p.size * 2.1 * scale;
      const bh = p.size * 1.15 * scale;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.max(7, Math.round(bh * 0.8))}px monospace`;
      ctx.fillText('$', 0, 0.5);
    } else if (p.shape === 'coin') {
      // Moeda dourada giratória 3D (Juju - Soco da Riqueza)
      ctx.translate(p.x, p.y);
      const radius = Math.max(3, p.size * scale);
      const spinX = Math.max(0.24, Math.abs(Math.cos(p.rotation)));

      // Borda externa dourada escura + corpo dourado brilhante
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * spinX, radius, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Aro interno luminoso da moeda
      if (spinX > 0.42) {
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.68 * spinX, radius * 0.68, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Símbolo "$" central quando a moeda está de frente
        if (spinX > 0.62) {
          ctx.fillStyle = '#92400e';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `900 ${Math.max(7, Math.round(radius * 1.15))}px monospace`;
          ctx.fillText('$', 0, 0.5);
        }
      }
    } else if (p.shape === 'note') {
      // Nota musical colorida (♪ ♫ ♩ ♬) do Soco das Baquetas do Denilson
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.rotation) * 0.35);
      const fontSize = Math.max(10, Math.round(p.size * 1.35 * scale));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#090e14';
      const glyph = p.glyph || '♪';
      ctx.strokeText(glyph, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(glyph, 0, 0);
    } else if (p.shape === 'drumstick') {
      // Baqueta de bateria giratória (Denilson - Soco das Baquetas)
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      const len = Math.max(10, p.size * 2.4 * scale);
      ctx.strokeStyle = '#090e14';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(len / 2, 0);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(len / 2, 0);
      ctx.stroke();

      // Ponta arredondada clara da baqueta
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#090e14';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(len / 2 + 1.5, 0, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.shape === 'pixel_square') {
      // Flash quadrado branco puro / pixels 8-bit (Atari - Glitch & Ping Pong)
      const side = Math.max(3, Math.round(p.size * scale));
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - side / 2), Math.round(p.y - side / 2), side, side);
    } else if (p.shape === 'dust') {
      // Nuvenzinha de poeira (fuga do Murim / fumaça do Momó)
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.size * (0.7 + t * 0.6)), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, p.size * scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const fx of state.floatingEffects) {
    const t = Math.min(1, fx.elapsed / fx.duration);
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    const pop = t < 0.14 ? 0.8 + (t / 0.14) * 0.32 : 1.12 - Math.min(0.12, (t - 0.14) * 0.3);
    const size = Math.round(20 * fx.scale * pop);

    ctx.globalAlpha = alpha;
    ctx.font = `900 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.strokeText(fx.text, fx.x, fx.y);
    ctx.fillStyle = fx.color;
    ctx.fillText(fx.text, fx.x, fx.y);
  }
  ctx.restore();
}

export const PAUSE_MENU_BUTTONS = {
  resume: { x: 204, y: 336, w: 122, h: 36 },
  restart: { x: 339, y: 336, w: 122, h: 36 },
  exit: { x: 474, y: 336, w: 122, h: 36 },
} as const;

function drawTouchControlsOverlay(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  touch: VirtualControlsVisualState,
  fighterId: 1 | 2
): void {
  if (!touch.visible) return;
  const fighter = fighterId === 2 ? state.fighters[1] : state.fighters[0];
  const { joystick, punchBtn, specialBtn, pauseBtn } = VIRTUAL_CONTROLS_LAYOUT;
  const now = performance.now();

  ctx.save();

  // 1. Analógico Virtual (Lado Esquerdo — 8 direções)
  ctx.save();
  ctx.beginPath();
  ctx.arc(joystick.cx, joystick.cy, joystick.radius, 0, Math.PI * 2);
  ctx.fillStyle = touch.joystickActive
    ? 'rgba(15, 23, 42, 0.48)'
    : 'rgba(15, 23, 42, 0.34)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = touch.joystickActive
    ? 'rgba(255, 209, 102, 0.72)'
    : 'rgba(226, 232, 240, 0.32)';
  ctx.stroke();

  // Linhas direcionais sutis dentro da base
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(joystick.cx - joystick.radius + 14, joystick.cy);
  ctx.lineTo(joystick.cx + joystick.radius - 14, joystick.cy);
  ctx.moveTo(joystick.cx, joystick.cy - joystick.radius + 14);
  ctx.lineTo(joystick.cx, joystick.cy + joystick.radius - 14);
  ctx.stroke();

  // Pino interno móvel
  const knobX = joystick.cx + touch.knobDx * (joystick.radius - joystick.knobRadius * 0.45);
  const knobY = joystick.cy + touch.knobDy * (joystick.radius - joystick.knobRadius * 0.45);
  ctx.beginPath();
  ctx.arc(knobX, knobY, joystick.knobRadius, 0, Math.PI * 2);
  ctx.fillStyle = touch.joystickActive
    ? 'rgba(255, 209, 102, 0.72)'
    : 'rgba(248, 250, 252, 0.42)';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = touch.joystickActive ? '#ffffff' : 'rgba(248, 250, 252, 0.55)';
  ctx.stroke();
  ctx.restore();

  // 2. Botão Principal de Soco (SOCO — Lado Direito Inferior)
  ctx.save();
  ctx.beginPath();
  ctx.arc(punchBtn.cx, punchBtn.cy, punchBtn.radius, 0, Math.PI * 2);
  ctx.fillStyle = touch.punchPressed
    ? 'rgba(239, 68, 68, 0.78)'
    : 'rgba(220, 38, 38, 0.42)';
  ctx.fill();
  ctx.lineWidth = touch.punchPressed ? 3.5 : 2.5;
  ctx.strokeStyle = touch.punchPressed ? '#fef08a' : 'rgba(252, 165, 165, 0.65)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = touch.punchPressed ? '#ffffff' : 'rgba(255, 255, 255, 0.88)';
  ctx.fillText('SOCO', punchBtn.cx, punchBtn.cy);
  ctx.restore();

  // 3. Botão de Golpe Especial (ESPECIAL — Diagonal acima/esquerda do Soco)
  const specialReady = fighter.isSpecialReady && state.activeSpecialPlayerId === 0;
  const chargeRatio = Math.max(0, Math.min(1, fighter.specialMeter / 100));
  const readyPulse = specialReady ? 0.55 + Math.sin(now * 0.012) * 0.25 : 0;

  ctx.save();
  if (specialReady) {
    ctx.shadowColor = 'rgba(255, 209, 102, 0.85)';
    ctx.shadowBlur = 14 + Math.sin(now * 0.012) * 5;
  }
  ctx.beginPath();
  ctx.arc(specialBtn.cx, specialBtn.cy, specialBtn.radius, 0, Math.PI * 2);
  ctx.fillStyle = specialReady
    ? touch.specialPressed
      ? 'rgba(250, 204, 21, 0.9)'
      : `rgba(245, 158, 11, ${readyPulse})`
    : 'rgba(30, 41, 59, 0.36)';
  ctx.fill();
  ctx.lineWidth = specialReady ? 3 : 2;
  ctx.strokeStyle = specialReady ? '#fef08a' : 'rgba(148, 163, 184, 0.34)';
  ctx.stroke();

  // Arco de progresso de carga quando < 100%
  if (!specialReady && chargeRatio > 0) {
    ctx.beginPath();
    ctx.arc(
      specialBtn.cx,
      specialBtn.cy,
      specialBtn.radius - 2,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * chargeRatio
    );
    ctx.strokeStyle = fighter.profile.special?.color || '#ffd166';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = specialReady ? '#1e1b08' : 'rgba(203, 213, 225, 0.6)';
  ctx.fillText('ESPECIAL', specialBtn.cx, specialBtn.cy - 4);
  ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillText(
    specialReady ? 'PRONTO!' : `${Math.floor(fighter.specialMeter)}%`,
    specialBtn.cx,
    specialBtn.cy + 9
  );
  ctx.restore();

  // 4. Botão Discreto de Pausa (||) no topo central
  ctx.save();
  ctx.fillStyle = touch.pausePressed
    ? 'rgba(255, 209, 102, 0.85)'
    : 'rgba(15, 23, 42, 0.58)';
  ctx.strokeStyle = touch.pausePressed ? '#ffffff' : 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(pauseBtn.x, pauseBtn.y, pauseBtn.w, pauseBtn.h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = touch.pausePressed ? '#0f172a' : '#e2e8f0';
  ctx.fillText('||', pauseBtn.x + pauseBtn.w / 2, pauseBtn.y + pauseBtn.h / 2 + 0.5);
  ctx.restore();

  ctx.restore();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  options: RenderOptions
): void {
  if (state.status === 'playing') {
    return;
  }

  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 18, 0.72)';
  ctx.fillRect(0, HUD_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT - HUD_HEIGHT);

  const cx = WORLD_WIDTH / 2;
  const cy = HUD_HEIGHT + (WORLD_HEIGHT - HUD_HEIGHT) / 2;

  const boxW = 480;
  const boxH = 225;
  ctx.fillStyle = '#121a24';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (state.status === 'paused') {
    ctx.font = '800 36px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('PAUSADO', cx, cy - 46);

    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      options.tournamentMatch
        ? 'P continuar · Esc voltar às chaves'
        : 'P continuar · R reiniciar · Esc selecionar lutadores',
      cx,
      cy - 6
    );

    // Botões clicáveis/tocáveis para controle total no mobile e desktop
    const btns: Array<{ rect: { x: number; y: number; w: number; h: number }; label: string; primary?: boolean }> = [
      { rect: PAUSE_MENU_BUTTONS.resume, label: '▶ CONTINUAR', primary: true },
      { rect: PAUSE_MENU_BUTTONS.restart, label: '↻ REINICIAR' },
      { rect: PAUSE_MENU_BUTTONS.exit, label: '✕ SAIR' },
    ];
    for (const b of btns) {
      if (options.tournamentMatch && b.label.includes('REINICIAR')) continue;
      ctx.fillStyle = b.primary ? '#4ade80' : '#1e293b';
      ctx.strokeStyle = b.primary ? '#86efac' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = b.primary ? '#052e16' : '#e2e8f0';
      ctx.fillText(b.label, b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2 + 0.5);
    }

    ctx.restore();
    return;
  }

  const [p1, p2] = state.fighters;
  const isKo = state.status === 'ko';
  const bannerText = isKo ? 'K.O.!' : 'TIME OVER!';
  const winnerName = state.winnerId === 1 ? p1.name.toUpperCase() : p2.name.toUpperCase();
  const subText =
    state.winReason === 'ko'
      ? `${winnerName} NOCAUTEOU!`
      : state.winReason === 'draw'
        ? 'PLACAR EMPATADO!'
        : `${winnerName} VENCE POR PONTOS!`;

  // Flash dramático estilo arcade durante a transição (~1s) antes da Tela Pós-Luta
  const pop = 1 + Math.min(0.22, state.matchEndDelay * 0.22);

  ctx.save();
  ctx.translate(cx, cy - 10);
  ctx.scale(pop, pop);

  const stripGrad = ctx.createLinearGradient(-WORLD_WIDTH / 2, 0, WORLD_WIDTH / 2, 0);
  stripGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  stripGrad.addColorStop(0.18, isKo ? 'rgba(185, 28, 28, 0.94)' : 'rgba(14, 116, 144, 0.94)');
  stripGrad.addColorStop(0.82, isKo ? 'rgba(185, 28, 28, 0.94)' : 'rgba(14, 116, 144, 0.94)');
  stripGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = stripGrad;
  ctx.fillRect(-WORLD_WIDTH / 2, -56, WORLD_WIDTH, 112);

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-WORLD_WIDTH / 2, -56);
  ctx.lineTo(WORLD_WIDTH / 2, -56);
  ctx.moveTo(-WORLD_WIDTH / 2, 56);
  ctx.lineTo(WORLD_WIDTH / 2, 56);
  ctx.stroke();

  ctx.font = '900 62px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#090e14';
  ctx.strokeText(bannerText, 0, -6);
  ctx.fillStyle = isKo ? '#ffd166' : '#f8fafc';
  ctx.fillText(bannerText, 0, -6);

  ctx.font = '800 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(subText, 0, 36);
  ctx.restore();

  ctx.restore();
}

// ============================================================================
// PORTAL TEMPORAL & DELOREAN RETRÔ (ORIGEM DO ATARI 1980)
// ============================================================================
function drawTimePortalVortex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number,
  openFactor: number
): void {
  if (openFactor <= 0.01 || radius <= 1) return;
  const r = radius * openFactor;

  ctx.save();
  ctx.translate(x, y);

  // Halo neon externo azul/ciano
  const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.35);
  grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * openFactor})`);
  grad.addColorStop(0.32, `rgba(34, 211, 238, ${0.85 * openFactor})`);
  grad.addColorStop(0.68, `rgba(37, 99, 235, ${0.55 * openFactor})`);
  grad.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // Anéis giratórios do vórtice
  for (let i = 0; i < 3; i++) {
    const ringR = r * (0.42 + i * 0.26);
    const startAngle = time * (5.5 + i * 2.2) * (i % 2 === 0 ? 1 : -1);
    ctx.strokeStyle = i === 0 ? '#ffffff' : i === 1 ? '#67e8f9' : '#38bdf8';
    ctx.lineWidth = 3 - i * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, startAngle, startAngle + Math.PI * 1.45);
    ctx.stroke();
  }

  // Raios elétricos irradiando do portal
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.8;
  for (let b = 0; b < 6; b++) {
    const baseAng = (b / 6) * Math.PI * 2 + time * 4.2;
    const len = r * (0.95 + 0.32 * Math.sin(time * 24 + b * 1.9));
    ctx.beginPath();
    ctx.moveTo(Math.cos(baseAng) * r * 0.25, Math.sin(baseAng) * r * 0.25);
    const midAng = baseAng + Math.sin(time * 31 + b * 3.1) * 0.22;
    ctx.lineTo(Math.cos(midAng) * len * 0.62, Math.sin(midAng) * len * 0.62);
    ctx.lineTo(Math.cos(baseAng) * len, Math.sin(baseAng) * len);
    ctx.stroke();
  }

  ctx.restore();
}

function drawRetroDeLorean(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Sombra suave no chão
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(-27, -12, 56, 26, 5);
  ctx.fill();

  // Fluxo azul neon ao redor do chassi (88 MPH!)
  const fluxPulse = 0.65 + 0.35 * Math.sin(time * 34);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.8 * fluxPulse})`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-29, -15, 58, 30, 5);
  ctx.stroke();

  // Carroceria aço escovado (silhueta geométrica de cunha anos 80)
  const bodyGrad = ctx.createLinearGradient(0, -14, 0, 14);
  bodyGrad.addColorStop(0, '#e2e8f0');
  bodyGrad.addColorStop(0.5, '#94a3b8');
  bodyGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(28, -11);
  ctx.lineTo(28, 11);
  ctx.lineTo(14, 14);
  ctx.lineTo(-27, 13);
  ctx.lineTo(-28, -13);
  ctx.lineTo(14, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Para-brisa e teto escuro (portas asa-de-gaivota)
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(14, -10);
  ctx.lineTo(14, 10);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fill();

  // Friso central das portas asa-de-gaivota
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(14, 0);
  ctx.stroke();

  // Persianas traseiras + reatores azul-ciano (Mr. Fusion / Capacitor de Fluxo)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-25, -10, 13, 20);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-27, -9, 4, 6);
  ctx.fillRect(-27, 3, 4, 6);

  // Faróis dianteiros brilhantes
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(26, -10, 3, 5);
  ctx.fillRect(26, 5, 3, 5);

  ctx.restore();
}

function drawAtariRingEntrance(ctx: CanvasRenderingContext2D, state: GameState): void {
  if (state.introPortalTimer <= 0 || state.introPortalDuration <= 0) return;
  const elapsed = state.introPortalDuration - state.introPortalTimer;
  const t = Math.max(0, Math.min(1, elapsed / state.introPortalDuration));

  for (const fighter of state.fighters) {
    if (fighter.profile.id !== 'atari') continue;

    const fromLeft = fighter.id === 1;
    const dir = fromLeft ? 1 : -1;
    const portalX = fromLeft ? RING.left + 44 : RING.right - 44;
    const portalY = fighter.y;

    // Abertura e fechamento do portal temporal
    const openFactor =
      t < 0.2 ? t / 0.2 : t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;

    // Duas trilhas de fogo/luz no chão deixadas pelo DeLorean
    const carT = Math.max(0, Math.min(1, (t - 0.14) / 0.64));
    const exitX = fromLeft ? RING.right + 90 : RING.left - 90;
    const carX = portalX + (exitX - portalX) * carT;
    const trailEndX = t < 0.78 ? carX : exitX;
    const trailAlpha = t > 0.72 ? Math.max(0, (1 - t) / 0.28) : Math.min(1, carT * 3);

    if (carT > 0.01 && trailAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = trailAlpha;
      const trackOffsets = [-11, 11];
      for (const oy of trackOffsets) {
        // Brilho externo laranja/fogo
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(portalX, portalY + oy);
        ctx.lineTo(trailEndX, portalY + oy);
        ctx.stroke();

        // Núcleo branco/ciano elétrico
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.95)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(portalX, portalY + oy);
        ctx.lineTo(trailEndX, portalY + oy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Vórtice temporal neon no canto do ringue
    drawTimePortalVortex(ctx, portalX, portalY, 46, elapsed, openFactor);

    // DeLorean saindo do portal e liberando o Atari no centro do seu lado
    if (t >= 0.14 && t <= 0.82) {
      const carScale = Math.min(1.15, 0.45 + carT * 2.2);
      drawRetroDeLorean(ctx, carX, portalY, fromLeft ? 0 : Math.PI, carScale, elapsed);
    }

    // Clarão de materialização do Atari no ringue (t ~ 0.52..0.76)
    if (t >= 0.5 && t <= 0.78) {
      const flashP = 1 - Math.abs((t - 0.58) / 0.2);
      const flashAlpha = Math.max(0, Math.min(1, flashP));
      ctx.save();
      const fGrad = ctx.createRadialGradient(
        fighter.x,
        fighter.y,
        4,
        fighter.x,
        fighter.y,
        58
      );
      fGrad.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`);
      fGrad.addColorStop(0.45, `rgba(34, 211, 238, ${flashAlpha * 0.75})`);
      fGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(fighter.x, fighter.y, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Banner discreto "1980 TIME WARP!" durante a chegada
    if (t > 0.08 && t < 0.88) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#67e8f9';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      const label = '⚡ 1980 · TIME WARP! ⚡';
      ctx.strokeText(label, fighter.x + dir * 8, fighter.y - 52);
      ctx.fillText(label, fighter.x + dir * 8, fighter.y - 52);
      ctx.restore();
    }
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  assets: AssetManager,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  if (state.shakeTimer > 0 && state.status !== 'paused') {
    const mag = state.shakeIntensity * (state.shakeTimer / 0.2);
    const sx = (Math.random() * 2 - 1) * mag;
    const sy = (Math.random() * 2 - 1) * mag;
    ctx.translate(sx, sy);
  }

  drawRing(ctx);
  const introT =
    state.introPortalTimer > 0 && state.introPortalDuration > 0
      ? 1 - state.introPortalTimer / state.introPortalDuration
      : 1;
  const hideP1 = state.introPortalTimer > 0 && state.fighters[0].profile.id === 'atari' && introT < 0.56;
  const hideP2 = state.introPortalTimer > 0 && state.fighters[1].profile.id === 'atari' && introT < 0.56;
  if (!hideP1) {
    drawFighter(ctx, state.fighters[0], assets, state.fighters[1]);
  }
  if (!hideP2) {
    drawFighter(ctx, state.fighters[1], assets, state.fighters[0]);
  }
  if (state.introPortalTimer > 0) {
    drawAtariRingEntrance(ctx, state);
  }
  drawEffects(ctx, state);
  ctx.restore();

  drawHud(ctx, state, assets, options);

  // Banner Callout Dramático atravessando o centro da tela no disparo do Especial (com hit-stop)
  if (state.specialBannerText && state.specialBannerTimer > 0) {
    const isFreeze = state.specialFreezeTimer > 0;
    const alpha = isFreeze ? 1 : Math.min(1, state.specialBannerTimer * 2.2);
    const attacker =
      state.specialBannerAttackerId === 1
        ? state.fighters[0]
        : state.specialBannerAttackerId === 2
          ? state.fighters[1]
          : null;

    ctx.save();
    if (isFreeze) {
      ctx.fillStyle = 'rgba(6, 10, 18, 0.42)';
      ctx.fillRect(0, HUD_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT - HUD_HEIGHT);
    }

    ctx.globalAlpha = alpha;
    const stripH = isFreeze ? 92 : 56;
    const stripY = isFreeze ? HUD_HEIGHT + (WORLD_HEIGHT - HUD_HEIGHT) / 2 - stripH / 2 : HUD_HEIGHT + 12;

    // Faixa horizontal atravessando a tela
    ctx.fillStyle = 'rgba(10, 15, 26, 0.94)';
    ctx.fillRect(0, stripY, WORLD_WIDTH, stripH);

    // Bordas luminosas na cor do especial
    ctx.fillStyle = state.specialBannerColor;
    ctx.fillRect(0, stripY, WORLD_WIDTH, 4);
    ctx.fillRect(0, stripY + stripH - 4, WORLD_WIDTH, 4);

    // Listras de velocidade sutis
    ctx.strokeStyle = state.specialBannerColor;
    ctx.globalAlpha = alpha * 0.22;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const ly = stripY + 14 + i * ((stripH - 28) / 5);
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(WORLD_WIDTH, ly);
      ctx.stroke();
    }

    ctx.globalAlpha = alpha;
    // Retrato headHud do atacante dentro do callout
    if (attacker) {
      const portraitX = attacker.id === 1 ? 112 : WORLD_WIDTH - 112;
      const portraitR = isFreeze ? 36 : 22;
      drawCircularPortrait(
        ctx,
        portraitX,
        stripY + stripH / 2,
        portraitR,
        assets.getHeadHud(attacker.profile.id),
        attacker.profile,
        attacker.facing,
        state.specialBannerColor
      );
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${isFreeze ? 32 : 20}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#05080f';
    const text = `${state.specialBannerText}!`;
    ctx.strokeText(text, WORLD_WIDTH / 2, stripY + stripH / 2);
    ctx.fillStyle = state.specialBannerColor;
    ctx.fillText(text, WORLD_WIDTH / 2, stripY + stripH / 2);
    ctx.restore();
  }

  // Alerta lateral estilo arcade "COUNTER HIT!" subindo e desaparecendo em ~0.9s
  if (state.counterHitBannerTimer > 0 && state.counterHitAttackerId !== 0) {
    const progress = 1 - Math.min(1, state.counterHitBannerTimer / 0.92);
    const alpha = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
    const rise = progress * 26;
    const isP1 = state.counterHitAttackerId === 1;
    const bx = isP1 ? 148 : WORLD_WIDTH - 148;
    const by = HUD_HEIGHT + 54 - rise;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(bx, by);
    const pop = progress < 0.14 ? 0.82 + (progress / 0.14) * 0.28 : 1.04;
    ctx.scale(pop, pop);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#090e14';
    ctx.strokeText('COUNTER HIT!', 0, 0);

    const grad = ctx.createLinearGradient(0, -12, 0, 12);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.55, '#ffd166');
    grad.addColorStop(1, '#ff7b00');
    ctx.fillStyle = grad;
    ctx.fillText('COUNTER HIT!', 0, 0);

    ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 3.5;
    ctx.strokeText('ESPECIAL QUEBRADO!', 0, 19);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('ESPECIAL QUEBRADO!', 0, 19);
    ctx.restore();
  }

  // Banner "GRANDE FINAL" animado no início do round decisivo
  if (options.isGrandFinal && options.grandFinalBannerTimer && options.grandFinalBannerTimer > 0) {
    const t = options.grandFinalBannerTimer;
    const alpha = t > 2.2 ? (2.6 - t) / 0.4 : t < 0.5 ? t / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const bw = 380;
    const bh = 52;
    const bx = WORLD_WIDTH / 2 - bw / 2;
    const by = HUD_HEIGHT + 24;

    ctx.fillStyle = 'rgba(11, 16, 23, 0.9)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    drawTrophyIcon(ctx, bx + 36, by + bh / 2, 1.15);
    drawTrophyIcon(ctx, bx + bw - 36, by + bh / 2, 1.15);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GRANDE FINAL', WORLD_WIDTH / 2, by + bh / 2);
    ctx.restore();
  }

  // Banner discreto para espectadores em Campeonato LAN
  if (options.spectatorBanner) {
    ctx.save();
    ctx.fillStyle = 'rgba(11, 16, 23, 0.84)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(WORLD_WIDTH / 2 - 180, WORLD_HEIGHT - 30, 360, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(options.spectatorBanner, WORLD_WIDTH / 2, WORLD_HEIGHT - 18);
    ctx.restore();
  }

  // Controles virtuais (Mobile/Android ou modo Touch forçado) — apenas durante o combate ativo
  if (options.touchControls?.visible && state.status === 'playing' && !options.spectatorBanner) {
    drawTouchControlsOverlay(
      ctx,
      state,
      options.touchControls,
      options.touchControlFighterId ?? 1
    );
  }

  drawOverlay(ctx, state, options);
  ctx.restore();
}

// ============================================================================
// TELA DE SELEÇÃO DE LUTADORES
// ============================================================================
function createPreviewFighter(
  id: 1 | 2,
  profile: FighterProfile,
  animTime: number
): Fighter {
  const cycle = (animTime + (id === 2 ? 1.1 : 0)) % 2.8;
  const demoPunch = cycle < 0.27;
  const bobX = Math.cos(animTime * 3.1 + id * 1.4) * 3.5;
  const bobY = Math.sin(animTime * 4.4 + id) * 3.2;
  return {
    id,
    name: profile.name,
    profile,
    x: bobX,
    y: bobY,
    facing: id === 1 ? 1 : -1,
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
      active: demoPunch,
      arm: Math.floor(animTime / 2.8) % 2 === 0 ? 'top' : 'bottom',
      kind: 'long',
      elapsed: demoPunch ? cycle : 0,
      duration: 0.27,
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

function drawPreviewPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  playerId: 1 | 2,
  profile: FighterProfile,
  ready: boolean,
  animTime: number,
  assets: AssetManager,
  mode: GameMode,
  difficulty: CpuDifficulty,
  isActiveSelector: boolean
): void {
  const accent = playerId === 1 ? '#38bdf8' : '#ff6b4a';

  ctx.save();
  ctx.fillStyle = '#121a25';
  ctx.strokeStyle = ready ? '#4ade80' : isActiveSelector ? accent : '#2b394d';
  ctx.lineWidth = ready || isActiveSelector ? 3.5 : 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = accent;
  const headerLabel =
    playerId === 1
      ? mode === 'lan_host' || mode === 'lan_client'
        ? 'P1 · HOST'
        : mode === 'story'
          ? 'SEU LUTADOR (P1)'
          : 'PLAYER 1'
      : mode === 'story'
        ? 'TURNÊ MUNDIAL · CPU'
        : mode === '1p_cpu'
          ? `CPU · ${
              difficulty === 'profissional'
                ? 'PRO'
                : difficulty === 'amador'
                  ? 'AMADOR'
                  : 'INICIANTE'
            }`
          : mode === 'lan_host' || mode === 'lan_client'
            ? 'P2 · CLIENTE'
            : 'PLAYER 2';
  ctx.fillText(headerLabel, x + 18, y + 24);

  ctx.textAlign = 'right';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = ready ? '#4ade80' : isActiveSelector ? '#ffd166' : '#64748b';
  const statusLabel = ready
    ? '✓ PRONTO!'
    : isActiveSelector
      ? 'SELECIONANDO...'
      : mode === '1p_cpu'
        ? 'AGUARDANDO P1'
        : 'ESCOLHENDO...';
  ctx.fillText(statusLabel, x + w - 18, y + 24);

  // 1. Retrato grande headSelect (fallback inteligente: headSelect -> headNormal -> vetorial)
  const selectPortrait = assets.getHeadSelect(profile.id);
  const portraitCenterX = x + w / 2;
  const portraitCenterY = y + 84;

  const aura = ctx.createRadialGradient(
    portraitCenterX,
    portraitCenterY,
    18,
    portraitCenterX,
    portraitCenterY,
    56
  );
  aura.addColorStop(0, 'rgba(255, 209, 102, 0.22)');
  aura.addColorStop(1, 'rgba(18, 26, 37, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(portraitCenterX, portraitCenterY, 56, 0, Math.PI * 2);
  ctx.fill();

  drawCircularPortrait(
    ctx,
    portraitCenterX,
    portraitCenterY,
    44,
    selectPortrait,
    profile,
    playerId === 1 ? 1 : -1,
    profile.visualStyle.gloveColor
  );

  // 2. Nome do personagem, tag de estilo e nome do Golpe Especial
  ctx.textAlign = 'center';
  ctx.font = '900 21px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(profile.name.toUpperCase(), x + w / 2, y + 144);

  const tagline = getFighterTagline(profile).toUpperCase();
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const tagWidth = Math.min(w - 40, Math.max(108, ctx.measureText(tagline).width + 22));
  const tagX = x + (w - tagWidth) / 2;
  const tagY = y + 157;
  ctx.fillStyle = '#1b293b';
  ctx.strokeStyle = profile.visualStyle.gloveColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(tagX, tagY, tagWidth, 20, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  ctx.fillText(tagline, x + w / 2, tagY + 10);

  // Destaque do Golpe Especial do personagem (com suporte a 2 especiais para o Crab!)
  const specialName = profile.special?.name || 'Super Soco Arcade';
  const specialColor = profile.special?.color || '#ffd166';
  if (profile.secondarySpecial) {
    const secIcon = profile.id === 'crab' ? '🦀' : profile.id === 'atari' ? '🕹️' : '⚡';
    ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = specialColor;
    ctx.fillText(`⚡ Esp. 1: ${specialName}`, x + w / 2, y + 183);
    ctx.fillStyle = profile.secondarySpecial.color || '#2A9D8F';
    ctx.fillText(`${secIcon} Esp. 2 (Trás+Esp.): ${profile.secondarySpecial.name}`, x + w / 2, y + 196);
  } else {
    ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = specialColor;
    ctx.fillText(`⚡ Especial: ${specialName}`, x + w / 2, y + 190);
  }

  // 3. Miniatura animada abaixo do retrato mostrando headNormal + braços customizados
  const arenaX = x + 20;
  const arenaY = y + 204;
  const arenaW = w - 40;
  const arenaH = 104;
  const grad = ctx.createRadialGradient(
    arenaX + arenaW / 2,
    arenaY + arenaH / 2,
    10,
    arenaX + arenaW / 2,
    arenaY + arenaH / 2,
    arenaW * 0.6
  );
  grad.addColorStop(0, '#369b63');
  grad.addColorStop(1, '#216740');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(arenaX, arenaY, arenaW, arenaH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const previewFighter = createPreviewFighter(playerId, profile, animTime);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(arenaX + 1, arenaY + 1, arenaW - 2, arenaH - 2, 7);
  ctx.clip();
  ctx.translate(arenaX + arenaW / 2 - (playerId === 1 ? 18 : -18), arenaY + arenaH / 2);
  ctx.scale(0.84, 0.84);
  drawFighter(ctx, previewFighter, assets);
  ctx.restore();

  const swatches = [
    profile.visualStyle.armColor,
    profile.visualStyle.wristbandColor,
    profile.visualStyle.gloveColor,
  ];
  for (let i = 0; i < swatches.length; i++) {
    ctx.beginPath();
    ctx.arc(arenaX + 14 + i * 16, arenaY + arenaH - 12, 5, 0, Math.PI * 2);
    ctx.fillStyle = swatches[i];
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#0a0f1a';
    ctx.stroke();
  }

  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = ready ? '#86efac' : '#cbd5e1';
  let hint: string;
  if (mode === 'story') {
    hint = '◀ A/D ou ←/→ ▶ escolher · Espaço/Enter iniciar';
  } else if (mode === 'roguelite') {
    hint = '◀ A/D ou ←/→ ▶ lutador · ↑/↓ ação · Enter confirmar';
  } else if (mode === '1p_cpu') {
    if (playerId === 1) {
      hint = ready ? 'Esc para voltar · Aguardando CPU' : '◀ A/D ou ←/→ ▶ · Espaço/Enter pronto';
    } else {
      hint = isActiveSelector
        ? '◀ A/D ▶ rival · W/S dif. · Espaço lutar'
        : 'Escolha P1 primeiro';
    }
  } else if (mode === 'lan_host' || mode === 'lan_client') {
    const isMyPanel =
      (mode === 'lan_host' && playerId === 1) || (mode === 'lan_client' && playerId === 2);
    if (isMyPanel) {
      hint = ready
        ? 'Aguardando oponente · Espaço para alterar'
        : '◀ A/D ou ←/→ ▶ escolher · Espaço/Enter pronto';
    } else {
      hint = ready ? 'Oponente pronto!' : 'Oponente escolhendo na rede...';
    }
  } else {
    hint =
      playerId === 1
        ? ready
          ? 'Espaço / F para alterar'
          : '◀ A / D ▶ escolher · Espaço / F pronto'
        : ready
          ? 'Enter / L para alterar'
          : '◀ ← / → ▶ escolher · Enter / L pronto';
  }
  ctx.fillText(hint, x + w / 2, y + h - 16);

  ctx.restore();
}

function drawStoryMysteryOpponentPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animTime: number
): void {
  const pulse = (Math.sin(animTime * 4) + 1) * 0.5;

  ctx.save();
  ctx.fillStyle = '#0f1722';
  ctx.strokeStyle = '#2b394d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('TURNÊ MUNDIAL · CPU', x + 18, y + 24);

  ctx.textAlign = 'right';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('ALEATÓRIO', x + w - 18, y + 24);

  // Medalhão circular "em branco" com interrogação pulsante
  const cx = x + w / 2;
  const cy = y + 92;
  ctx.fillStyle = '#09101a';
  ctx.strokeStyle = `rgba(255, 209, 102, ${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 48px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = `rgba(255, 209, 102, ${0.55 + pulse * 0.45})`;
  ctx.fillText('?', cx, cy + 2);

  // Nome oculto + badge
  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('???', cx, y + 158);

  const badgeW = 196;
  const badgeH = 22;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - badgeW / 2, y + 174, badgeW, badgeH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('ADVERSÁRIO MISTERIOSO', cx, y + 185);

  ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('Revelado no Mapa-Múndi', cx, y + 210);

  // Área de ringue em branco/misteriosa (sem revelar lutador)
  const arenaX = x + 18;
  const arenaY = y + 225;
  const arenaW = w - 36;
  const arenaH = 88;
  ctx.fillStyle = '#0c1622';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.roundRect(arenaX, arenaY, arenaW, arenaH, 8);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '800 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#64748b';
  ctx.fillText('6 PAÍSES · ORDEM ALEATÓRIA', cx, arenaY + arenaH / 2 - 10);
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('ATÉ O CHEFE FINAL', cx, arenaY + arenaH / 2 + 12);

  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Escolha seu lutador para iniciar a turnê', cx, y + h - 14);

  ctx.restore();
}

export interface SelectRosterCardRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SELECT_CAROUSEL_LAYOUT = {
  viewportX: 54,
  viewportY: 418,
  viewportW: 692,
  viewportH: 112,
  cardW: 94,
  cardH: 102,
  gap: 10,
  padX: 8,
  leftArrow: { x: 14, y: 422, w: 34, h: 102 },
  rightArrow: { x: 752, y: 422, w: 34, h: 102 },
} as const;

export function getCarouselContentWidth(count: number): number {
  if (count <= 0) return 0;
  const { cardW, gap, padX } = SELECT_CAROUSEL_LAYOUT;
  return padX * 2 + count * cardW + Math.max(0, count - 1) * gap;
}

export function getCarouselMaxScroll(count: number): number {
  return Math.max(0, getCarouselContentWidth(count) - SELECT_CAROUSEL_LAYOUT.viewportW);
}

export function computeCarouselTargetForIndex(index: number, count: number): number {
  const maxScroll = getCarouselMaxScroll(count);
  if (maxScroll <= 0) return 0;
  const { cardW, gap, padX, viewportW } = SELECT_CAROUSEL_LAYOUT;
  const cardCenter = padX + index * (cardW + gap) + cardW / 2;
  const ideal = cardCenter - viewportW / 2;
  return Math.max(0, Math.min(maxScroll, ideal));
}

export function getSelectRosterRects(count: number, scrollOffset = 0): SelectRosterCardRect[] {
  if (count <= 0) return [];
  const { viewportX, viewportY, viewportW, cardW, cardH, gap, padX } = SELECT_CAROUSEL_LAYOUT;
  const contentW = getCarouselContentWidth(count);
  const baseStartX =
    contentW < viewportW
      ? viewportX + (viewportW - contentW) / 2 + padX
      : viewportX + padX - scrollOffset;

  const rects: SelectRosterCardRect[] = [];
  for (let i = 0; i < count; i++) {
    rects.push({
      index: i,
      x: baseStartX + i * (cardW + gap),
      y: viewportY + 5,
      w: cardW,
      h: cardH,
    });
  }
  return rects;
}

export function getPostFightButtonRects(
  postFight: PostFightState
): Array<{ index: number; x: number; y: number; w: number; h: number }> {
  const isTournament =
    postFight.mode === 'tournament_local' ||
    postFight.mode === 'tournament_lan_host' ||
    postFight.mode === 'tournament_lan_client';
  if (isTournament || postFight.mode === 'lan_client') {
    return [{ index: 0, x: WORLD_WIDTH / 2 - 260, y: 468, w: 520, h: 42 }];
  }
  const btnCount = postFight.mode === 'story' ? 2 : 3;
  const btnW = btnCount === 2 ? 290 : 226;
  const btnH = 42;
  const gap = 18;
  const totalW = btnCount * btnW + (btnCount - 1) * gap;
  const startX = (WORLD_WIDTH - totalW) / 2;
  const btnY = 464;
  const rects: Array<{ index: number; x: number; y: number; w: number; h: number }> = [];
  for (let i = 0; i < btnCount; i++) {
    rects.push({
      index: i,
      x: startX + i * (btnW + gap),
      y: btnY,
      w: btnW,
      h: btnH,
    });
  }
  return rects;
}

export interface RogueliteSelectButtonRects {
  startRun: { x: number; y: number; w: number; h: number };
  permShop: { x: number; y: number; w: number; h: number };
}

export function getRogueliteSelectButtonRects(): RogueliteSelectButtonRects {
  const panelY = 66;
  const panelW = 340;
  const x = WORLD_WIDTH - 40 - panelW;
  const btnW = panelW - 36;
  const btnX = x + 18;
  return {
    startRun: { x: btnX, y: panelY + 228, w: btnW, h: 42 },
    permShop: { x: btnX, y: panelY + 280, w: btnW, h: 42 },
  };
}

function drawRogueliteProfilePanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fighter: FighterProfile,
  actionIndex: 0 | 1
): void {
  const profile = loadFighterRogueliteProfile(fighter.id);
  const slots = getShopSlotCount(profile.permanentUpgrades);
  const discountPct = Math.round(getShopDiscountRate(profile.permanentUpgrades) * 100);
  const secUnlocked = profile.permanentUpgrades.secondSpecialUnlocked;
  const btnRects = getRogueliteSelectButtonRects();

  ctx.save();
  ctx.fillStyle = '#0f1722';
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#c084fc';
  ctx.fillText('MODO ROGUE-LITE', x + 18, y + 24);

  ctx.textAlign = 'right';
  ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${ROGUELITE_TOTAL_STAGES} FASES`, x + w - 18, y + 24);

  // Cartão de progresso salvo do personagem escolhido
  const infoX = x + 18;
  const infoY = y + 46;
  const infoW = w - 36;
  const infoH = 166;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(infoX, infoY, infoW, infoH, 9);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`PROGRESSO DE ${fighter.name.toUpperCase()}`, x + w / 2, infoY + 20);

  const rows: Array<{ label: string; value: string; color: string }> = [
    {
      label: 'Créditos Permanentes',
      value: `💰 ${profile.permanentCredits}`,
      color: '#ffd166',
    },
    {
      label: 'Melhor Fase Alcançada',
      value: `Fase ${profile.bestStage} / ${ROGUELITE_TOTAL_STAGES}`,
      color: '#38bdf8',
    },
    {
      label: 'Runs Zeradas',
      value: String(profile.runsCompleted),
      color: '#4ade80',
    },
    {
      label: 'Loja Temporária',
      value: `${slots} slots${discountPct > 0 ? ` · -${discountPct}%` : ''}`,
      color: '#cbd5e1',
    },
    {
      label: '2º Golpe Especial',
      value: secUnlocked ? '★ LIBERADO' : '🔒 BLOQUEADO',
      color: secUnlocked ? '#4ade80' : '#f87171',
    },
  ];

  for (let i = 0; i < rows.length; i++) {
    const ry = infoY + 46 + i * 24;
    ctx.textAlign = 'left';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(rows[i].label, infoX + 12, ry);

    ctx.textAlign = 'right';
    ctx.font = '900 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = rows[i].color;
    ctx.fillText(rows[i].value, infoX + infoW - 12, ry);
  }

  // Botões de ação: [0] Iniciar Nova Run, [1] Loja Permanente
  const actions: Array<{ rect: { x: number; y: number; w: number; h: number }; label: string; accent: string }> = [
    { rect: btnRects.startRun, label: '▶ INICIAR NOVA RUN', accent: '#4ade80' },
    { rect: btnRects.permShop, label: '★ LOJA PERMANENTE', accent: '#ffd166' },
  ];

  for (let i = 0; i < actions.length; i++) {
    const act = actions[i];
    const sel = actionIndex === i;
    ctx.fillStyle = sel ? act.accent : 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = sel ? '#ffffff' : '#475569';
    ctx.lineWidth = sel ? 2.5 : 1.6;
    ctx.beginPath();
    ctx.roundRect(act.rect.x, act.rect.y, act.rect.w, act.rect.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = sel ? '#0f172a' : '#e2e8f0';
    ctx.fillText(act.label, act.rect.x + act.rect.w / 2, act.rect.y + act.rect.h / 2 + 0.5);
  }

  ctx.restore();
}

export function renderSelectScreen(
  ctx: CanvasRenderingContext2D,
  roster: readonly FighterProfile[],
  selectState: SelectScreenState,
  assets: AssetManager,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0d1420');
  bg.addColorStop(1, '#121c29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CRAB BOXING', WORLD_WIDTH / 2, 26);

  const modeLabel =
    selectState.mode === 'story'
      ? 'MODO HISTÓRIA · WORLD WARRIOR'
      : selectState.mode === 'roguelite'
        ? 'MODO ROGUE-LITE · 10 FASES & LOJA'
        : selectState.mode === '1p_cpu'
          ? `1P VS CPU (${selectState.difficulty.toUpperCase()})`
          : selectState.mode === 'lan_host'
            ? 'MULTIPLAYER LAN · HOST (P1)'
            : selectState.mode === 'lan_client'
              ? 'MULTIPLAYER LAN · CLIENTE (P2)'
              : '2P LOCAL';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `${modeLabel}  ·  ESC: SAIR  ·  SOM: ${options.muted ? 'OFF' : 'ON'} (M)`,
    WORLD_WIDTH / 2,
    50
  );

  if (roster.length === 0) {
    ctx.restore();
    return;
  }

  const p1Profile = roster[selectState.p1Index % roster.length];
  const p2Profile = roster[selectState.p2Index % roster.length];

  const p1Active = selectState.mode === 'lan_client' ? false : !selectState.p1Ready;
  const p2Active =
    selectState.mode === 'story'
      ? false
      : selectState.mode === '1p_cpu'
        ? selectState.p1Ready && !selectState.p2Ready
        : selectState.mode === 'lan_host'
          ? false
          : !selectState.p2Ready;

  const panelY = 66;
  const panelW = 340;
  const panelH = 342;
  drawPreviewPanel(
    ctx,
    40,
    panelY,
    panelW,
    panelH,
    1,
    p1Profile,
    selectState.p1Ready,
    selectState.animTime,
    assets,
    selectState.mode,
    selectState.difficulty,
    p1Active
  );

  ctx.font = '900 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('VS', WORLD_WIDTH / 2, panelY + 135);

  if (selectState.mode === 'story') {
    drawStoryMysteryOpponentPanel(
      ctx,
      WORLD_WIDTH - 40 - panelW,
      panelY,
      panelW,
      panelH,
      selectState.animTime
    );
  } else if (selectState.mode === 'roguelite') {
    drawRogueliteProfilePanel(
      ctx,
      WORLD_WIDTH - 40 - panelW,
      panelY,
      panelW,
      panelH,
      p1Profile,
      selectState.rogueliteActionIndex ?? 0
    );
  } else {
    drawPreviewPanel(
      ctx,
      WORLD_WIDTH - 40 - panelW,
      panelY,
      panelW,
      panelH,
      2,
      p2Profile,
      selectState.p2Ready,
      selectState.animTime,
      assets,
      selectState.mode,
      selectState.difficulty,
      p2Active
    );
  }

  // Faixa horizontal rolável (Carrossel escalável para 10, 20+ personagens)
  const { viewportX, viewportY, viewportW, viewportH, leftArrow, rightArrow } = SELECT_CAROUSEL_LAYOUT;
  const count = roster.length;
  const maxScroll = getCarouselMaxScroll(count);
  const clampedScroll = Math.max(0, Math.min(maxScroll, selectState.scrollOffset || 0));
  const cardRects = getSelectRosterRects(count, clampedScroll);

  // Fundo discreto da calha do carrossel
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 26, 0.72)';
  ctx.strokeStyle = '#1f2d40';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(viewportX - 2, viewportY - 2, viewportW + 4, viewportH + 4, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Viewport com clipping para esconder cards fora da área visível
  ctx.save();
  ctx.beginPath();
  ctx.rect(viewportX, viewportY - 10, viewportW, viewportH + 14);
  ctx.clip();

  for (let i = 0; i < count; i++) {
    const profile = roster[i];
    const rect = cardRects[i];
    const cx = rect.x;
    const cy = rect.y;
    const cardW = rect.w;
    const cardH = rect.h;

    // Culling rápido para desempenho mesmo com dezenas de lutadores
    if (cx + cardW < viewportX - 12 || cx > viewportX + viewportW + 12) {
      continue;
    }

    const isP1 = i === selectState.p1Index;
    const isP2 =
      selectState.mode !== 'story' && selectState.mode !== 'roguelite' && i === selectState.p2Index;
    const isKonamiSecret = Boolean(profile.konamiUnlock);
    const isPiSecret = Boolean(profile.piBackdoorUnlock);

    ctx.save();
    if (isPiSecret) {
      const crtGrad = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
      crtGrad.addColorStop(0, '#040a07');
      crtGrad.addColorStop(1, '#081b12');
      ctx.fillStyle = crtGrad;
    } else if (isKonamiSecret) {
      const cardGrad = ctx.createLinearGradient(cx, cy, cx, cy + cardH);
      cardGrad.addColorStop(0, '#0c3547');
      cardGrad.addColorStop(1, '#101d2e');
      ctx.fillStyle = cardGrad;
    } else {
      ctx.fillStyle = isP1 || isP2 ? '#1b2838' : '#101722';
    }
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 8);
    ctx.fill();

    if (isP1 && isP2) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (isP1) {
      ctx.strokeStyle = isPiSecret ? '#00FF88' : '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (isP2) {
      ctx.strokeStyle = isPiSecret ? '#00FF88' : '#ff6b4a';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (isPiSecret) {
      const crtPulse = 0.6 + Math.sin(selectState.animTime * 6.5) * 0.4;
      ctx.strokeStyle = `rgba(0, 255, 136, ${crtPulse})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else if (isKonamiSecret) {
      const shimmer = 0.65 + Math.sin(selectState.animTime * 6) * 0.35;
      ctx.strokeStyle = `rgba(0, 180, 216, ${shimmer})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#253345';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Selo "1980" CRT verde-neon para o Atari (backdoor π) ou "SECRETO" para o Crab
    if (isPiSecret) {
      ctx.fillStyle = '#00FF88';
      ctx.beginPath();
      ctx.roundRect(cx + cardW / 2 - 22, cy - 7, 44, 14, 4);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#031109';
      ctx.fillText('1980', cx + cardW / 2, cy);
    } else if (isKonamiSecret) {
      ctx.fillStyle = '#00B4D8';
      ctx.beginPath();
      ctx.roundRect(cx + cardW / 2 - 26, cy - 7, 52, 14, 5);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 8px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#04121c';
      ctx.fillText('SECRETO', cx + cardW / 2, cy);
    }

    // Ícone headHud com fallback inteligente (headHud -> headNormal -> vetorial)
    const iconImg = assets.getHeadHud(profile.id);
    drawCircularPortrait(
      ctx,
      cx + cardW / 2,
      cy + 36,
      24,
      iconImg,
      profile,
      1,
      profile.visualStyle.gloveColor
    );

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#e2e8f0';
    const shortName = profile.name.length > 11 ? `${profile.name.slice(0, 10)}…` : profile.name;
    ctx.fillText(shortName, cx + cardW / 2, cy + 74);

    if (isP1 || isP2) {
      const p2Short = selectState.mode === '1p_cpu' ? 'CPU' : 'P2';
      ctx.font = '800 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      if (isP1 && isP2) {
        ctx.fillStyle = '#ffd166';
        ctx.fillText(`P1 · ${p2Short}`, cx + cardW / 2, cy + 90);
      } else if (isP1) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('P1', cx + cardW / 2, cy + 90);
      } else {
        ctx.fillStyle = '#ff6b4a';
        ctx.fillText(p2Short, cx + cardW / 2, cy + 90);
      }
    }

    ctx.restore();
  }

  // Gradientes sutis de profundidade (fade) nas bordas quando há mais lutadores fora da tela
  const canScrollLeft = clampedScroll > 2;
  const canScrollRight = clampedScroll < maxScroll - 2;
  if (canScrollLeft) {
    const fadeL = ctx.createLinearGradient(viewportX, 0, viewportX + 34, 0);
    fadeL.addColorStop(0, 'rgba(13, 20, 32, 0.94)');
    fadeL.addColorStop(1, 'rgba(13, 20, 32, 0)');
    ctx.fillStyle = fadeL;
    ctx.fillRect(viewportX, viewportY, 34, viewportH);
  }
  if (canScrollRight) {
    const fadeR = ctx.createLinearGradient(viewportX + viewportW - 34, 0, viewportX + viewportW, 0);
    fadeR.addColorStop(0, 'rgba(13, 20, 32, 0)');
    fadeR.addColorStop(1, 'rgba(13, 20, 32, 0.94)');
    ctx.fillStyle = fadeR;
    ctx.fillRect(viewportX + viewportW - 34, viewportY, 34, viewportH);
  }

  ctx.restore();

  // Setas laterais luminosas ◀ e ▶ (pulsam quando há mais lutadores na direção)
  const drawCarouselArrow = (
    rect: { x: number; y: number; w: number; h: number },
    symbol: '◀' | '▶',
    active: boolean,
    offscreenTag: string | null,
    tagColor: string
  ): void => {
    const pulse = active ? 0.72 + Math.sin(selectState.animTime * 6.5) * 0.28 : 0.25;
    ctx.save();
    ctx.fillStyle = active ? 'rgba(26, 41, 60, 0.9)' : 'rgba(15, 23, 36, 0.45)';
    ctx.strokeStyle = active ? `rgba(255, 209, 102, ${pulse})` : '#1e293b';
    ctx.lineWidth = active ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = active ? `rgba(255, 209, 102, ${pulse})` : '#475569';
    ctx.fillText(symbol, rect.x + rect.w / 2, rect.y + rect.h / 2);

    if (offscreenTag) {
      ctx.font = '900 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = tagColor;
      ctx.fillText(offscreenTag, rect.x + rect.w / 2, rect.y + rect.h - 12);
    }
    ctx.restore();
  };

  // Verifica se algum cursor (P1 ou P2) ficou fora da janela visível para exibir indicador na seta
  const p1Rect = cardRects[selectState.p1Index];
  const p2Rect = selectState.mode !== 'story' ? cardRects[selectState.p2Index] : undefined;
  const p1OffLeft = Boolean(p1Rect && p1Rect.x + p1Rect.w < viewportX + 8);
  const p1OffRight = Boolean(p1Rect && p1Rect.x > viewportX + viewportW - 8);
  const p2OffLeft = Boolean(p2Rect && p2Rect.x + p2Rect.w < viewportX + 8);
  const p2OffRight = Boolean(p2Rect && p2Rect.x > viewportX + viewportW - 8);

  const leftTag = p1OffLeft ? 'P1' : p2OffLeft ? (selectState.mode === '1p_cpu' ? 'CPU' : 'P2') : null;
  const leftTagColor = p1OffLeft ? '#38bdf8' : '#ff6b4a';
  const rightTag = p1OffRight ? 'P1' : p2OffRight ? (selectState.mode === '1p_cpu' ? 'CPU' : 'P2') : null;
  const rightTagColor = p1OffRight ? '#38bdf8' : '#ff6b4a';

  drawCarouselArrow(leftArrow, '◀', canScrollLeft, leftTag, leftTagColor);
  drawCarouselArrow(rightArrow, '▶', canScrollRight, rightTag, rightTagColor);

  // Barra fina de progresso + indicador de paginação abaixo da faixa
  const barW = 220;
  const barH = 5;
  const barX = (WORLD_WIDTH - barW) / 2;
  const barY = 540;
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.fill();

  if (maxScroll > 0) {
    const thumbRatio = Math.min(1, viewportW / Math.max(viewportW, getCarouselContentWidth(count)));
    const thumbW = Math.max(36, barW * thumbRatio);
    const thumbX = barX + (clampedScroll / maxScroll) * (barW - thumbW);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(thumbX, barY, thumbW, barH, 3);
    ctx.fill();
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 3);
    ctx.fill();
  }

  // Indicador textual discreto de página / total de lutadores
  const visiblePerPage = Math.max(1, Math.floor(viewportW / (SELECT_CAROUSEL_LAYOUT.cardW + SELECT_CAROUSEL_LAYOUT.gap)));
  const totalPages = Math.max(1, Math.ceil(count / visiblePerPage));
  const currentPage =
    maxScroll <= 0
      ? 1
      : Math.min(totalPages, Math.max(1, Math.round((clampedScroll / maxScroll) * (totalPages - 1)) + 1));
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    `PÁG ${currentPage}/${totalPages} · ${count} LUTADORES · ARRASTE / SCROLL / Q·E`,
    viewportX + viewportW,
    543
  );
  ctx.restore();

  // Efeito dramático de desbloqueio do Crab, o Guaiamu (Konami Code!)
  const unlockBanner = selectState.crabUnlockBannerTimer ?? 0;
  const unlockFlash = selectState.crabUnlockFlashTimer ?? 0;
  if (unlockBanner > 0 || unlockFlash > 0) {
    ctx.save();

    // Flash azul-água / dourado inicial
    if (unlockFlash > 0) {
      const fAlpha = Math.min(0.75, (unlockFlash / 0.7) * 0.75);
      const flashGrad = ctx.createRadialGradient(
        WORLD_WIDTH / 2,
        WORLD_HEIGHT / 2,
        20,
        WORLD_WIDTH / 2,
        WORLD_HEIGHT / 2,
        WORLD_WIDTH * 0.65
      );
      flashGrad.addColorStop(0, `rgba(255, 215, 0, ${fAlpha})`);
      flashGrad.addColorStop(0.55, `rgba(0, 180, 216, ${fAlpha * 0.85})`);
      flashGrad.addColorStop(1, 'rgba(0, 180, 216, 0)');
      ctx.fillStyle = flashGrad;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    if (unlockBanner > 0) {
      const bAlpha = unlockBanner < 0.45 ? unlockBanner / 0.45 : 1;
      const elapsed = 2.4 - unlockBanner;

      // Partículas de bolhas / espuma do mar subindo
      ctx.save();
      ctx.globalAlpha = bAlpha * 0.85;
      for (let i = 0; i < 24; i++) {
        const bx = ((i * 73 + Math.sin(elapsed * 3 + i) * 24) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH;
        const by = WORLD_HEIGHT - ((elapsed * (110 + (i % 5) * 32) + i * 41) % (WORLD_HEIGHT + 40));
        const br = 4 + (i % 4) * 2.4;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 215, 0, 0.55)' : 'rgba(144, 224, 239, 0.6)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();

      // Banner central
      ctx.globalAlpha = bAlpha;
      const stripY = WORLD_HEIGHT / 2 - 48;
      const stripH = 96;
      const stripGrad = ctx.createLinearGradient(0, stripY, WORLD_WIDTH, stripY);
      stripGrad.addColorStop(0, 'rgba(4, 24, 38, 0.94)');
      stripGrad.addColorStop(0.5, 'rgba(7, 52, 74, 0.97)');
      stripGrad.addColorStop(1, 'rgba(4, 24, 38, 0.94)');
      ctx.fillStyle = stripGrad;
      ctx.fillRect(0, stripY, WORLD_WIDTH, stripH);

      ctx.fillStyle = '#00B4D8';
      ctx.fillRect(0, stripY, WORLD_WIDTH, 4);
      ctx.fillStyle = '#FFD700';
      ctx.fillRect(0, stripY + stripH - 4, WORLD_WIDTH, 4);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#04121c';
      const msg = '★ CHALLENGER DESBLOQUEADO: CRAB, O GUAIAMU! ★';
      ctx.strokeText(msg, WORLD_WIDTH / 2, stripY + 38);
      ctx.fillStyle = '#FFD700';
      ctx.fillText(msg, WORLD_WIDTH / 2, stripY + 38);

      ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#90E0EF';
      ctx.fillText(
        'COSTA DA CAUCAIA  ·  GUAIAMU MARINHO ADICIONADO AO ELENCO SECRETO!',
        WORLD_WIDTH / 2,
        stripY + 68
      );
    }

    ctx.restore();
  }

  // Símbolo π discreto no canto inferior direito (backdoor "The Net" 1995 — CTRL + SHIFT + Clique)
  {
    const pi = SELECT_PI_BACKDOOR_RECT;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 13px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(134, 182, 156, 0.32)';
    ctx.fillText('π', pi.x + pi.w / 2, pi.y + pi.h / 2);
    ctx.restore();
  }

  // Flash + Banner de terminal CRT retrô ao acionar o Backdoor π (Atari desbloqueado!)
  const atariBanner = selectState.atariUnlockBannerTimer ?? 0;
  const atariFlash = selectState.atariUnlockFlashTimer ?? 0;
  if (atariBanner > 0 || atariFlash > 0) {
    ctx.save();

    if (atariFlash > 0) {
      const fAlpha = Math.min(0.8, (atariFlash / 0.55) * 0.8);
      ctx.fillStyle = `rgba(0, 255, 136, ${fAlpha * 0.45})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      // Scanlines de glitch verde-CRT
      ctx.fillStyle = `rgba(0, 0, 0, ${fAlpha * 0.55})`;
      for (let sy = 0; sy < WORLD_HEIGHT; sy += 6) {
        ctx.fillRect(0, sy, WORLD_WIDTH, 2);
      }
    }

    if (atariBanner > 0) {
      const bAlpha = atariBanner < 0.4 ? atariBanner / 0.4 : 1;
      ctx.globalAlpha = bAlpha;
      const stripY = WORLD_HEIGHT / 2 - 48;
      const stripH = 96;

      ctx.fillStyle = 'rgba(3, 10, 6, 0.96)';
      ctx.fillRect(0, stripY, WORLD_WIDTH, stripH);

      // Scanlines sutis dentro do terminal
      ctx.fillStyle = 'rgba(0, 255, 136, 0.08)';
      for (let sy = stripY; sy < stripY + stripH; sy += 4) {
        ctx.fillRect(0, sy, WORLD_WIDTH, 1);
      }

      ctx.fillStyle = '#00FF88';
      ctx.fillRect(0, stripY, WORLD_WIDTH, 3);
      ctx.fillRect(0, stripY + stripH - 3, WORLD_WIDTH, 3);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 21px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#00FF88';
      ctx.fillText('π BACKDOOR ACESSADO: ATARI DESBLOQUEADO!', WORLD_WIDTH / 2, stripY + 36);

      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText(
        '1980 (VIAGEM NO TEMPO)  ·  O CLÁSSICO MONOCROMÁTICO ENTROU NO ELENCO!',
        WORLD_WIDTH / 2,
        stripY + 68
      );
    }

    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// MENU INICIAL
// ============================================================================
interface MenuOptionDef {
  id: MenuItemId;
  label: string;
  subtitle: string;
}

const MENU_OPTIONS: readonly MenuOptionDef[] = [
  {
    id: 'story',
    label: 'Modo História',
    subtitle: 'Turnê mundial pelos 6 países até o Chefe Final',
  },
  {
    id: 'roguelite',
    label: 'Rogue-Lite',
    subtitle: '10 fases crescentes com loja de buffs e evolução permanente',
  },
  {
    id: '1p_cpu',
    label: '1P vs CPU',
    subtitle: 'Enfrente a IA clássica de ringue',
  },
  {
    id: '2p_local',
    label: '2P Local',
    subtitle: 'Dois jogadores no mesmo teclado ou controle',
  },
  {
    id: 'lan',
    label: 'Multiplayer LAN',
    subtitle: 'Crie ou entre em uma sala na rede local',
  },
  {
    id: 'tournament',
    label: 'Modo Campeonato',
    subtitle: 'Torneio eliminatório para 4 a 8 jogadores',
  },
];

const TOURNAMENT_SUBMODE_LABELS: Record<TournamentMode, string> = {
  local: 'CAMPEONATO LOCAL',
  lan_host: 'CAMPEONATO LAN (HOST)',
  lan_client: 'ENTRAR EM CAMPEONATO LAN',
};

export interface MainMenuButtonRect {
  index: number;
  id: MenuItemId;
  x: number;
  y: number;
  w: number;
  h: number;
  hasSubBar: boolean;
  subBarY: number;
}

export function getMainMenuButtonRects(): MainMenuButtonRect[] {
  const btnW = 376;
  const btnX = (WORLD_WIDTH - btnW) / 2;
  let currentY = 114;
  const rects: MainMenuButtonRect[] = [];
  for (let i = 0; i < MENU_OPTIONS.length; i++) {
    const item = MENU_OPTIONS[i];
    const hasSubBar = item.id === '1p_cpu' || item.id === 'tournament';
    const btnH = hasSubBar ? 70 : 48;
    rects.push({
      index: i,
      id: item.id,
      x: btnX,
      y: currentY,
      w: btnW,
      h: btnH,
      hasSubBar,
      subBarY: currentY + 42,
    });
    currentY += btnH + 6;
  }
  return rects;
}

export function renderMainMenu(
  ctx: CanvasRenderingContext2D,
  menuState: MainMenuState,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions,
  changelog?: ChangelogData
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a111a');
  bg.addColorStop(1, '#121d2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  ctx.strokeStyle = 'rgba(54, 155, 99, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, WORLD_WIDTH - 72, WORLD_HEIGHT - 72);
  ctx.beginPath();
  ctx.arc(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 120, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  if (roster.length >= 2) {
    const leftFighter = createPreviewFighter(1, roster[0], menuState.animTime);
    const rightFighter = createPreviewFighter(2, roster[1], menuState.animTime);

    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.translate(115, 290);
    ctx.scale(1.08, 1.08);
    drawFighter(ctx, leftFighter, assets);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.translate(WORLD_WIDTH - 115, 290);
    ctx.scale(1.08, 1.08);
    drawFighter(ctx, rightFighter, assets);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 46px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#090e14';
  ctx.fillText('CRAB BOXING', WORLD_WIDTH / 2 + 3, 76);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CRAB BOXING', WORLD_WIDTH / 2, 73);

  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('TOP-DOWN ARCADE BOXING  ·  INSPIRED BY ATARI 1980', WORLD_WIDTH / 2, 108);

  const btnRects = getMainMenuButtonRects();
  for (let i = 0; i < MENU_OPTIONS.length; i++) {
    const item = MENU_OPTIONS[i];
    const rect = btnRects[i];
    const selected = i === menuState.selectedIndex;
    const isCpuItem = item.id === '1p_cpu';
    const isTournamentItem = item.id === 'tournament';
    const isRogueliteItem = item.id === 'roguelite';
    const btnX = rect.x;
    const btnW = rect.w;
    const btnH = rect.h;
    const currentY = rect.y;

    ctx.save();
    ctx.fillStyle = selected ? (isRogueliteItem ? '#251a3d' : '#1a293c') : '#111924';
    ctx.strokeStyle = selected ? (isRogueliteItem ? '#c084fc' : '#ffd166') : '#253345';
    ctx.lineWidth = selected ? 3 : 1.8;
    ctx.beginPath();
    ctx.roundRect(btnX, currentY, btnW, btnH, 10);
    ctx.fill();
    ctx.stroke();

    if (selected) {
      const pulse = Math.sin(menuState.animTime * 8) * 3;
      ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = isRogueliteItem ? '#c084fc' : '#ffd166';
      ctx.textAlign = 'left';
      ctx.fillText('▶', btnX + 14 + pulse, currentY + 17);
    }

    ctx.textAlign = 'center';
    ctx.font = '800 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = selected ? '#ffffff' : isRogueliteItem ? '#e9d5ff' : '#d6e1ee';
    ctx.fillText(item.label, WORLD_WIDTH / 2, currentY + 17);

    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#8fa1b8';
    ctx.fillText(item.subtitle, WORLD_WIDTH / 2, currentY + 34);

    if (isCpuItem) {
      const diffY = currentY + 54;
      const diffLabel =
        menuState.difficulty === 'profissional'
          ? 'PROFISSIONAL'
          : menuState.difficulty === 'amador'
            ? 'AMADOR'
            : 'INICIANTE';
      const diffColor =
        menuState.difficulty === 'profissional'
          ? '#ff6b4a'
          : menuState.difficulty === 'amador'
            ? '#ffd166'
            : '#4ade80';

      ctx.fillStyle = '#0d1520';
      ctx.beginPath();
      ctx.roundRect(btnX + 30, diffY - 10, btnW - 60, 20, 6);
      ctx.fill();

      ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = selected ? diffColor : '#64748b';
      ctx.fillText(`◀  DIFICULDADE: ${diffLabel}  ▶`, WORLD_WIDTH / 2, diffY);
    }

    if (isTournamentItem) {
      const subY = currentY + 54;
      ctx.fillStyle = '#0d1520';
      ctx.beginPath();
      ctx.roundRect(btnX + 22, subY - 10, btnW - 44, 20, 6);
      ctx.fill();

      ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = selected ? '#4ade80' : '#64748b';
      ctx.fillText(
        `◀  ${TOURNAMENT_SUBMODE_LABELS[menuState.tournamentSubmode]}  ▶`,
        WORLD_WIDTH / 2,
        subY
      );
    }

    ctx.restore();
  }

  if (menuState.noticeText && menuState.noticeTimer > 0) {
    const alpha = Math.min(1, menuState.noticeTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(WORLD_WIDTH / 2 - 220, 488, 440, 32, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(menuState.noticeText, WORLD_WIDTH / 2, 504);
    ctx.restore();
  }

  if (options.devMode) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(74, 222, 128, 0.78)';
    ctx.fillText('DEV MODE (F9: Warp)', 18, WORLD_HEIGHT - 36);
    ctx.restore();
  }

  // Botão discreto "Novidades (v1.4)" no canto superior esquerdo
  if (changelog) {
    const b = MAIN_MENU_CHANGELOG_BTN;
    ctx.save();
    ctx.fillStyle = menuState.changelogOpen ? '#1e293b' : 'rgba(15, 23, 42, 0.84)';
    ctx.strokeStyle = menuState.changelogOpen ? '#ffd166' : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 7);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`★ Novidades (${changelog.currentVersion})`, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
    ctx.restore();
  }

  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#7e90a8';
  ctx.fillText(
    `↑↓ / W S navegar  ·  ←→ / A D opção  ·  Espaço / Enter confirmar  ·  N novidades  ·  Som: ${options.muted ? 'OFF' : 'ON'} (M)`,
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 18
  );

  // Modal de Novidades (Changelog embutido)
  if (menuState.changelogOpen && changelog && changelog.releases.length > 0) {
    const m = CHANGELOG_MODAL_RECT;
    const closeBtn = CHANGELOG_MODAL_CLOSE_BTN;
    const idx = Math.max(0, Math.min(changelog.releases.length - 1, menuState.changelogIndex));
    const release = changelog.releases[idx];

    ctx.save();
    ctx.fillStyle = 'rgba(4, 8, 15, 0.82)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Card principal
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(m.x, m.y, m.w, m.h, 12);
    ctx.fill();
    ctx.stroke();

    // Cabeçalho do modal
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`★ NOVIDADES — CRAB BOXING ${release.version}`, m.x + 22, m.y + 28);

    // Botão Fechar
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('✕ FECHAR', closeBtn.x + closeBtn.w / 2, closeBtn.y + closeBtn.h / 2 + 0.5);

    // Subtítulo da versão
    ctx.textAlign = 'left';
    ctx.font = '800 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`${release.title}  (${release.date})`, m.x + 22, m.y + 58);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m.x + 20, m.y + 76);
    ctx.lineTo(m.x + m.w - 20, m.y + 76);
    ctx.stroke();

    // Lista de destaques com quebra de linha automática
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    let itemY = m.y + 102;
    const maxTextW = m.w - 64;
    for (const hl of release.highlights) {
      const lines = wrapCanvasText(ctx, hl, maxTextW, 3);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('▸', m.x + 24, itemY);
      ctx.fillStyle = '#f1f5f9';
      for (let li = 0; li < lines.length; li++) {
        ctx.fillText(lines[li], m.x + 42, itemY + li * 19);
      }
      itemY += lines.length * 19 + 16;
      if (itemY > m.y + m.h - 54) break;
    }

    // Rodapé do modal com navegação entre versões
    ctx.textAlign = 'center';
    ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    const versionHint =
      changelog.releases.length > 1
        ? `◀ ▶ / A D versão (${idx + 1}/${changelog.releases.length})  ·  `
        : '';
    ctx.fillText(
      `${versionHint}Esc / N / Espaço ou clique fora para fechar`,
      WORLD_WIDTH / 2,
      m.y + m.h - 22
    );
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// LOBBY MULTIPLAYER LAN
// ============================================================================
export function renderLanLobby(
  ctx: CanvasRenderingContext2D,
  lobby: LanLobbyState,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a111a');
  bg.addColorStop(1, '#121d2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 32px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('MULTIPLAYER LAN', WORLD_WIDTH / 2, 54);

  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `REDE LOCAL AUTORITATIVA (60Hz)  ·  ESC: VOLTAR  ·  SOM: ${options.muted ? 'OFF' : 'ON'} (M)`,
    WORLD_WIDTH / 2,
    84
  );

  if (lobby.phase === 'choose') {
    const items = [
      {
        title: 'Criar Sala LAN (Host)',
        desc: 'Hospede a partida (P1) e exiba o IP + QR Code para o P2 entrar',
        accent: '#ffd166',
      },
      {
        title: 'Entrar na Sala LAN (Informar IP)',
        desc: 'Conecte como P2 digitando o IP do Host (ou pressione E)',
        accent: '#38bdf8',
      },
      {
        title: '📷 ESCANEAR QR CODE',
        desc: 'Aponte a câmera para o QR Code do Host e entre automaticamente',
        accent: '#4ade80',
      },
    ];

    for (let i = 0; i < items.length; i++) {
      const rect = LAN_LOBBY_CHOOSE_RECTS[i];
      const selected = i === lobby.selectedIndex;

      ctx.save();
      ctx.fillStyle = selected ? '#1a293c' : '#111924';
      ctx.strokeStyle = selected ? items[i].accent : '#253345';
      ctx.lineWidth = selected ? 3 : 1.8;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.stroke();

      if (selected) {
        const pulse = Math.sin(lobby.animTime * 8) * 3;
        ctx.textAlign = 'left';
        ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.fillStyle = items[i].accent;
        ctx.fillText('▶', rect.x + 16 + pulse, rect.y + 27);
      }

      ctx.textAlign = 'center';
      ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = selected ? '#ffffff' : '#d6e1ee';
      ctx.fillText(items[i].title, WORLD_WIDTH / 2, rect.y + 27);

      ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#8fa1b8';
      ctx.fillText(items[i].desc, WORLD_WIDTH / 2, rect.y + 52);
      ctx.restore();
    }

    ctx.fillStyle = '#101824';
    ctx.strokeStyle = '#243447';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(WORLD_WIDTH / 2 - 270, 372, 540, 56, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('ENDEREÇO LOCAL DESTE SERVIDOR:', WORLD_WIDTH / 2, 390);

    ctx.font = '800 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(lobby.hostUrl, WORLD_WIDTH / 2, 412);
  } else if (lobby.phase === 'hosting') {
    const boxW = 684;
    const boxH = 304;
    const bx = (WORLD_WIDTH - boxW) / 2;
    const by = 114;

    ctx.fillStyle = '#121b27';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    const leftCenterX = bx + 228;

    ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('SALA LAN CRIADA · VOCÊ É O HOST (P1)', leftCenterX, by + 38);

    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Escaneie o QR Code no celular ou abra no navegador:', leftCenterX, by + 74);

    ctx.fillStyle = '#0a1018';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx + 26, by + 100, 404, 54, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(lobby.hostUrl, leftCenterX, by + 127);

    const dots = '.'.repeat((Math.floor(lobby.animTime * 3) % 3) + 1);
    ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`Aguardando Player 2 conectar${dots}`, leftCenterX, by + 196);

    ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Funciona no app Android (câmera nativa ou in-app)', leftCenterX, by + 234);
    ctx.fillText('Pressione Esc para fechar a sala e voltar', leftCenterX, by + 258);

    // QR Code nítido com fundo branco à direita
    const qrBoxSize = 204;
    const qrX = bx + boxW - qrBoxSize - 28;
    const qrY = by + 36;

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 10);
    ctx.fill();
    ctx.stroke();

    if (lobby.qrCanvas) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lobby.qrCanvas, qrX + 8, qrY + 8, qrBoxSize - 16, qrBoxSize - 16);
    } else {
      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#0f172a';
      ctx.fillText('Gerando QR...', qrX + qrBoxSize / 2, qrY + qrBoxSize / 2);
    }
    ctx.restore();

    ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('📷 ESCANEIE PARA ENTRAR', qrX + qrBoxSize / 2, qrY + qrBoxSize + 20);
  } else {
    const dots = '.'.repeat((Math.floor(lobby.animTime * 3) % 3) + 1);
    ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`Conectando à sala LAN${dots}`, WORLD_WIDTH / 2, 260);
  }

  const banner = lobby.errorMessage || lobby.statusMessage;
  if (banner) {
    const isErr = Boolean(lobby.errorMessage);
    ctx.fillStyle = isErr ? '#2b1519' : '#13261d';
    ctx.strokeStyle = isErr ? '#f87171' : '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(WORLD_WIDTH / 2 - 280, 456, 560, 40, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = isErr ? '#fca5a5' : '#86efac';
    ctx.fillText(banner, WORLD_WIDTH / 2, 476);
  }

  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#7e90a8';
  ctx.fillText(
    '↑↓ / W S navegar  ·  Espaço / Enter confirmar  ·  E informar outro IP  ·  Esc voltar',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 22
  );

  ctx.restore();
}

// ============================================================================
// MODO CAMPEONATO — LOBBY DE INSCRIÇÃO (4 A 8 PARTICIPANTES)
// ============================================================================
export const TOURNAMENT_CAROUSEL_LAYOUT = {
  viewportX: 60,
  viewportY: 474,
  viewportW: 680,
  viewportH: 52,
  cardW: 78,
  cardH: 46,
  gap: 8,
  padX: 6,
  leftArrow: { x: 26, y: 474, w: 30, h: 52 },
  rightArrow: { x: 744, y: 474, w: 30, h: 52 },
} as const;

export function getTournamentCarouselScrollForIndex(index: number, count: number): number {
  const { viewportW, cardW, gap, padX } = TOURNAMENT_CAROUSEL_LAYOUT;
  const contentW = padX * 2 + count * cardW + Math.max(0, count - 1) * gap;
  const maxScroll = Math.max(0, contentW - viewportW);
  if (maxScroll <= 0) return 0;
  const center = padX + index * (cardW + gap) + cardW / 2;
  return Math.max(0, Math.min(maxScroll, center - viewportW / 2));
}

export function getTournamentRosterRects(count: number, selectedIndex: number): SelectRosterCardRect[] {
  const { viewportX, viewportY, viewportW, cardW, cardH, gap, padX } = TOURNAMENT_CAROUSEL_LAYOUT;
  const contentW = padX * 2 + count * cardW + Math.max(0, count - 1) * gap;
  const scroll = getTournamentCarouselScrollForIndex(selectedIndex, count);
  const startX =
    contentW < viewportW ? viewportX + (viewportW - contentW) / 2 + padX : viewportX + padX - scroll;
  const rects: SelectRosterCardRect[] = [];
  for (let i = 0; i < count; i++) {
    rects.push({ index: i, x: startX + i * (cardW + gap), y: viewportY + 3, w: cardW, h: cardH });
  }
  return rects;
}

export function renderTournamentSetup(
  ctx: CanvasRenderingContext2D,
  tournament: TournamentState,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a111a');
  bg.addColorStop(1, '#121d2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Cabeçalho
  ctx.font = '900 26px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('MODO CAMPEONATO — INSCRIÇÃO', WORLD_WIDTH / 2, 26);

  const modeTitle =
    tournament.mode === 'lan_host'
      ? `LAN HOST · ${tournament.hostUrl}`
      : tournament.mode === 'lan_client'
        ? `LAN CLIENTE · CONECTADO (${tournament.myPeerId ?? '...'})`
        : 'CAMPEONATO LOCAL';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = tournament.mode === 'lan_host' ? '#38bdf8' : '#94a3b8';
  ctx.fillText(`${modeTitle}  ·  SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH / 2, 48);

  // Barra superior de configuração de vagas e BYEs
  const byeCount = getByeCountForPlayers(tournament.targetCount);
  const bracketSize = tournament.targetCount <= 4 ? 4 : 8;
  ctx.fillStyle = '#111a26';
  ctx.strokeStyle = '#243447';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(36, 64, WORLD_WIDTH - 72, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#f8fafc';
  const slotCtrlHint = tournament.mode === 'lan_client' ? '' : '  ([-] / [+])';
  ctx.fillText(
    `PARTICIPANTES: ${tournament.targetCount} / 8${slotCtrlHint}`,
    52,
    81
  );

  ctx.textAlign = 'right';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = byeCount > 0 ? '#ffd166' : '#4ade80';
  const byeInfo =
    byeCount > 0
      ? `CHAVE DE ${bracketSize} · ${byeCount} BYE${byeCount > 1 ? 'S' : ''} AUTOMÁTICO${byeCount > 1 ? 'S' : ''}`
      : `CHAVE DE ${bracketSize} COMPLETA (0 BYEs)`;
  ctx.fillText(byeInfo, WORLD_WIDTH - 52, 81);

  // Grade 2 colunas x 4 linhas para até 8 participantes
  const duplicates = countFighterDuplicates(tournament.participants);
  const colW = 356;
  const rowH = 86;
  const colGap = 16;
  const rowGap = 10;
  const startX = (WORLD_WIDTH - (colW * 2 + colGap)) / 2;
  const startY = 108;

  for (let i = 0; i < tournament.participants.length; i++) {
    const p = tournament.participants[i];
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = startX + col * (colW + colGap);
    const y = startY + row * (rowH + rowGap);

    const isSelected = i === tournament.selectedSlot;
    const isMyLanSlot =
      tournament.mode === 'lan_client' &&
      Boolean(tournament.myPeerId) &&
      p.peerId === tournament.myPeerId;

    const fighter =
      roster.find((f) => f.id === p.fighterId) ?? roster[p.fighterIndex % Math.max(1, roster.length)];
    const isRepeated = (duplicates.get(p.fighterId) ?? 0) > 1;

    ctx.save();
    ctx.fillStyle = isSelected ? '#1a283a' : '#111924';
    ctx.strokeStyle =
      isSelected && tournament.editingName
        ? '#4ade80'
        : isSelected
          ? '#ffd166'
          : isMyLanSlot
            ? '#38bdf8'
            : '#253345';
    ctx.lineWidth = isSelected ? 2.8 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, colW, rowH, 10);
    ctx.fill();
    ctx.stroke();

    // Retrato headSelect (ou fallback vetorial)
    if (fighter) {
      const portrait = assets.getHeadSelect(fighter.id);
      drawCircularPortrait(
        ctx,
        x + 42,
        y + rowH / 2,
        29,
        portrait,
        fighter,
        1,
        fighter.visualStyle.gloveColor
      );
    }

    // Nome do participante (com cursor piscante se estiver editando)
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const cursor =
      isSelected && tournament.editingName && Math.floor(tournament.animTime * 4) % 2 === 0
        ? '_'
        : '';
    ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = isSelected && tournament.editingName ? '#86efac' : '#f8fafc';
    const displayName = `${p.name}${cursor}`;
    ctx.fillText(displayName.slice(0, 18), x + 82, y + 25);

    // Lutador escolhido + alerta discreto se repetido
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#cbd5e1';
    const fighterLabel = fighter ? `◀ ${fighter.name} ▶` : p.fighterId;
    ctx.fillText(fighterLabel, x + 82, y + 48);

    if (isRepeated) {
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('⚠ REPETIDO (LUVA ALT.)', x + 82, y + 68);
    } else if (fighter) {
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#7e90a8';
      ctx.fillText(getFighterTagline(fighter).toUpperCase(), x + 82, y + 68);
    }

    // Badge de tipo (HUMANO / CPU / LAN)
    let badgeText = 'LOCAL';
    let badgeBg = '#1e3a5f';
    let badgeFg = '#7dd3fc';
    if (p.kind === 'cpu') {
      badgeText = 'CPU';
      badgeBg = '#3b2454';
      badgeFg = '#d8b4fe';
    } else if (p.kind === 'lan') {
      if (p.peerId) {
        badgeText = isMyLanSlot ? 'VOCÊ' : 'LAN OK';
        badgeBg = '#14432a';
        badgeFg = '#86efac';
      } else {
        badgeText = 'LIVRE';
        badgeBg = '#242f3d';
        badgeFg = '#94a3b8';
      }
    }

    ctx.fillStyle = badgeBg;
    ctx.beginPath();
    ctx.roundRect(x + colW - 72, y + 12, 60, 22, 6);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = badgeFg;
    ctx.fillText(badgeText, x + colW - 42, y + 23);

    // Número da vaga
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`#${i + 1}`, x + colW - 42, y + 68);

    ctx.restore();
  }

  // Faixa compacta rolável de lutadores para a vaga selecionada no Campeonato
  const activeSlot = tournament.participants[tournament.selectedSlot];
  if (activeSlot && roster.length > 0) {
    const tLayout = TOURNAMENT_CAROUSEL_LAYOUT;
    const tRects = getTournamentRosterRects(roster.length, activeSlot.fighterIndex);
    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 26, 0.85)';
    ctx.strokeStyle = '#243447';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(tLayout.viewportX - 2, tLayout.viewportY - 1, tLayout.viewportW + 4, tLayout.viewportH + 2, 8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(tLayout.viewportX, tLayout.viewportY, tLayout.viewportW, tLayout.viewportH);
    ctx.clip();

    for (let i = 0; i < roster.length; i++) {
      const f = roster[i];
      const r = tRects[i];
      if (r.x + r.w < tLayout.viewportX - 8 || r.x > tLayout.viewportX + tLayout.viewportW + 8) continue;
      const isChosen = i === activeSlot.fighterIndex;
      ctx.save();
      ctx.fillStyle = isChosen
        ? '#1d324d'
        : f.piBackdoorUnlock
          ? '#06150e'
          : f.konamiUnlock
            ? '#0b2b3b'
            : '#111a26';
      ctx.strokeStyle = isChosen
        ? '#ffd166'
        : f.piBackdoorUnlock
          ? '#00FF88'
          : f.konamiUnlock
            ? '#00B4D8'
            : '#253345';
      ctx.lineWidth = isChosen ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 6);
      ctx.fill();
      ctx.stroke();

      drawCircularPortrait(
        ctx,
        r.x + 20,
        r.y + r.h / 2,
        14,
        assets.getHeadHud(f.id),
        f,
        1,
        f.visualStyle.gloveColor
      );
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = isChosen ? '#ffd166' : '#cbd5e1';
      const sn = f.name.length > 7 ? `${f.name.slice(0, 6)}…` : f.name;
      ctx.fillText(sn, r.x + 38, r.y + r.h / 2);
      ctx.restore();
    }
    ctx.restore();

    // Setinhas indicadoras laterais da faixa do campeonato
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('◀', tLayout.viewportX - 18, tLayout.viewportY + tLayout.viewportH / 2);
    ctx.fillText('▶', tLayout.viewportX + tLayout.viewportW + 18, tLayout.viewportY + tLayout.viewportH / 2);
    ctx.restore();
  }

  // Mensagem de status/erro
  const banner = tournament.errorMessage || tournament.statusMessage;
  if (banner) {
    const isErr = Boolean(tournament.errorMessage);
    ctx.fillStyle = isErr ? '#2b1519' : '#13261d';
    ctx.strokeStyle = isErr ? '#f87171' : '#4ade80';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(36, 444, WORLD_WIDTH - 72, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = isErr ? '#fca5a5' : '#86efac';
    ctx.fillText(banner, WORLD_WIDTH / 2, 456);
  }

  // Rodapé de comandos
  ctx.textAlign = 'center';
  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  const footer = tournament.editingName
    ? 'Digite o nome do jogador · Enter salvar · Backspace apagar · Esc cancelar'
    : tournament.mode === 'lan_client'
      ? '↑↓ vaga · ←→ lutador · N nome · Espaço/Enter reivindicar vaga · E outro IP · Esc sair'
      : '↑↓ vaga · ←→ lutador · N nome · C humano/CPU · -/+ vagas · Enter gerar chaves · Esc menu';
  ctx.fillText(footer, WORLD_WIDTH / 2, WORLD_HEIGHT - 16);

  ctx.restore();
}

// ============================================================================
// MODO CAMPEONATO — ÁRVORE DE CHAVES (BRACKET) & CAMPEÃO
// ============================================================================
function drawBracketMatchCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  match: BracketMatch,
  isCurrent: boolean,
  isLastFinished: boolean,
  animTime: number,
  roster: readonly FighterProfile[],
  assets: AssetManager
): void {
  ctx.save();

  // Halo pulsante dourado na próxima luta
  if (isCurrent) {
    const pulse = 0.2 + (Math.sin(animTime * 6.5) * 0.5 + 0.5) * 0.25;
    ctx.fillStyle = `rgba(255, 209, 102, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 11);
    ctx.fill();
  }

  ctx.fillStyle = isCurrent ? '#1b2b3f' : match.isBye ? '#101c1a' : '#111a26';
  ctx.strokeStyle = isCurrent
    ? '#ffd166'
    : isLastFinished
      ? '#4ade80'
      : match.status === 'finished'
        ? '#2e6f4c'
        : '#2b3b50';
  ctx.lineWidth = isCurrent ? 2.6 + Math.sin(animTime * 6.5) * 0.7 : isLastFinished ? 2.4 : 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Badge superior para Próxima Luta ou Última Concluída
  if (isCurrent || isLastFinished) {
    const badgeW = isCurrent ? 92 : 78;
    const badgeX = x + w - badgeW - 6;
    const badgeY = y - 9;
    ctx.fillStyle = isCurrent ? '#ffd166' : '#4ade80';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, 15, 5);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#0a0f1a';
    ctx.fillText(isCurrent ? '▶ PRÓXIMA' : '✓ CONCLUÍDA', badgeX + badgeW / 2, badgeY + 7.5);
  }

  const drawRow = (
    rowY: number,
    participant: BracketMatch['playerA'],
    score: number,
    isWinner: boolean,
    isByeSlot: boolean
  ): void => {
    ctx.textBaseline = 'middle';
    if (isByeSlot) {
      ctx.textAlign = 'left';
      ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#4ade80';
      ctx.fillText('BYE (AVANÇO DIRETO)', x + 12, rowY);
      return;
    }

    if (!participant) {
      ctx.textAlign = 'left';
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#64748b';
      ctx.fillText('A definir...', x + 12, rowY);
      return;
    }

    const fighter = roster.find((f) => f.id === participant.fighterId) ?? roster[0];
    if (fighter) {
      const hudImg = assets.getHeadHud(fighter.id);
      drawCircularPortrait(
        ctx,
        x + 19,
        rowY,
        12,
        hudImg,
        fighter,
        1,
        isWinner ? '#4ade80' : fighter.visualStyle.gloveColor
      );
    }

    // Nome do jogador + nome do lutador
    ctx.textAlign = 'left';
    ctx.font = `${isWinner ? '800' : '700'} 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.fillStyle = isWinner ? '#86efac' : '#f1f5f9';
    const playerLabel =
      participant.name.length > 12 ? `${participant.name.slice(0, 11)}…` : participant.name;
    ctx.fillText(playerLabel, x + 36, rowY - 5);

    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#8fa1b8';
    const fighterLabel = fighter ? fighter.name : participant.fighterId;
    ctx.fillText(fighterLabel, x + 36, rowY + 7);

    if (match.status === 'finished' && !match.isBye) {
      ctx.textAlign = 'right';
      ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = isWinner ? '#ffd166' : '#94a3b8';
      ctx.fillText(String(score), x + w - 10, rowY);
    }
  };

  drawRow(
    y + h * 0.27,
    match.playerA,
    match.scoreA,
    Boolean(match.winner && match.playerA && match.winner.id === match.playerA.id),
    false
  );

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h * 0.5);
  ctx.lineTo(x + w - 8, y + h * 0.5);
  ctx.stroke();

  drawRow(
    y + h * 0.74,
    match.playerB,
    match.scoreB,
    Boolean(match.winner && match.playerB && match.winner.id === match.playerB.id),
    match.isBye
  );

  ctx.restore();
}

export function renderTournamentBracket(
  ctx: CanvasRenderingContext2D,
  tournament: TournamentState,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a111a');
  bg.addColorStop(1, '#121d2b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = '900 26px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    tournament.phase === 'champion' ? 'CAMPEÃO DO TORNEIO!' : 'CHAVES DO CAMPEONATO',
    WORLD_WIDTH / 2,
    26
  );

  const modeTag =
    tournament.mode === 'lan_host'
      ? `LAN HOST (${tournament.hostUrl})`
      : tournament.mode === 'lan_client'
        ? 'LAN SINCRONIZADO'
        : 'LOCAL';
  ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `${tournament.participants.length} PARTICIPANTES · ${modeTag} · SOM: ${options.muted ? 'OFF' : 'ON'} (M)`,
    WORLD_WIDTH / 2,
    48
  );

  const rounds = tournament.rounds;
  const totalRounds = rounds.length;
  if (totalRounds > 0) {
    const areaLeft = 32;
    const areaRight = WORLD_WIDTH - 32;
    const areaTop = 86;
    const areaBottom = 486;
    const areaH = areaBottom - areaTop;

    const cardW = totalRounds === 3 ? 214 : 272;
    const cardH = 74;
    const colSpan = (areaRight - areaLeft - cardW) / Math.max(1, totalRounds - 1);

    const centers: Array<Array<{ x: number; y: number }>> = [];

    for (let r = 0; r < totalRounds; r++) {
      const colX = totalRounds === 1 ? WORLD_WIDTH / 2 - cardW / 2 : areaLeft + r * colSpan;
      const roundMatches = rounds[r];

      ctx.textAlign = 'center';
      ctx.font = '800 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = r === totalRounds - 1 ? '#ffd166' : '#38bdf8';
      ctx.fillText(roundMatches[0]?.roundLabel.toUpperCase() || '', colX + cardW / 2, 71);

      const roundCenters: Array<{ x: number; y: number }> = [];
      const slotH = areaH / roundMatches.length;

      for (let m = 0; m < roundMatches.length; m++) {
        const match = roundMatches[m];
        const cy = areaTop + slotH * (m + 0.5);
        const y = cy - cardH / 2;
        roundCenters.push({ x: colX, y: cy });

        if (r > 0) {
          const prevA = centers[r - 1][m * 2];
          const prevB = centers[r - 1][m * 2 + 1];
          if (prevA && prevB) {
            const fromX = prevA.x + cardW;
            const midX = (fromX + colX) * 0.5;
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(fromX, prevA.y);
            ctx.lineTo(midX, prevA.y);
            ctx.lineTo(midX, prevB.y);
            ctx.lineTo(fromX, prevB.y);
            ctx.moveTo(midX, cy);
            ctx.lineTo(colX, cy);
            ctx.stroke();
          }
        }

        drawBracketMatchCard(
          ctx,
          colX,
          y,
          cardW,
          cardH,
          match,
          match.id === tournament.currentMatchId,
          match.id === tournament.lastFinishedMatchId,
          tournament.animTime,
          roster,
          assets
        );
      }
      centers.push(roundCenters);
    }
  }

  if (tournament.phase === 'champion') {
    const btnW = 360;
    const btnH = 34;
    const bx = WORLD_WIDTH / 2 - btnW / 2;
    const by = WORLD_HEIGHT - 54;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(bx, by, btnW, btnH, 8);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#0a0f1a';
    ctx.fillText('🏆 [ESPAÇO / ENTER / ESC] VOLTAR AO PÓDIO', WORLD_WIDTH / 2, by + btnH / 2);

    ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Chaves completas do campeonato encerrado', WORLD_WIDTH / 2, WORLD_HEIGHT - 12);
  } else {
    const nextMatch = findMatchById(tournament.rounds, tournament.currentMatchId);
    if (tournament.mode !== 'lan_client' && nextMatch && nextMatch.playerA && nextMatch.playerB) {
      const btnW = 420;
      const btnH = 34;
      const bx = WORLD_WIDTH / 2 - btnW / 2;
      const by = WORLD_HEIGHT - 54;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 8);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#0a0f1a';
      ctx.fillText(
        `▶ [ESPAÇO / ENTER] INICIAR: ${nextMatch.playerA.name} × ${nextMatch.playerB.name}`,
        WORLD_WIDTH / 2,
        by + btnH / 2
      );
    }

    ctx.textAlign = 'center';
    ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    const footer =
      tournament.mode === 'lan_client'
        ? 'Aguardando Host iniciar a próxima luta (você assiste ao vivo se não for sua vez) · Esc sair'
        : 'R: reembaralhar chaves (antes da 1ª luta) · Esc: voltar à inscrição';
    ctx.fillText(footer, WORLD_WIDTH / 2, WORLD_HEIGHT - 12);
  }

  ctx.restore();
}

// ============================================================================
// TELA DE PÓDIO E CERIMÔNIA DE ENCERRAMENTO DO CAMPEONATO
// ============================================================================
const CONFETTI_COLORS = ['#ffd166', '#38bdf8', '#ff6b4a', '#4ade80', '#c084fc', '#f472b6'];

function drawConfetti(ctx: CanvasRenderingContext2D, animTime: number): void {
  const count = 64;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const speedY = 48 + (i % 7) * 14;
    const baseX = ((seed * 13.7) % WORLD_WIDTH);
    const sway = Math.sin(animTime * (1.8 + (i % 4) * 0.5) + seed) * 26;
    const x = (baseX + sway + WORLD_WIDTH) % WORLD_WIDTH;
    const y = ((animTime * speedY + seed * 19) % (WORLD_HEIGHT + 40)) - 20;
    const rot = animTime * (2.2 + (i % 5) * 0.8) + seed;
    const w = 7 + (i % 4) * 2;
    const h = 4 + (i % 3) * 1.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

export function renderTournamentPodium(
  ctx: CanvasRenderingContext2D,
  tournament: TournamentState,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions
): void {
  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#09101c');
  bg.addColorStop(0.55, '#132033');
  bg.addColorStop(1, '#0b121e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Confetes coloridos caindo
  drawConfetti(ctx, tournament.animTime);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Título da Cerimônia
  ctx.font = '900 32px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#090e14';
  ctx.fillText('CERIMÔNIA DE ENCERRAMENTO', WORLD_WIDTH / 2 + 2, 38);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CERIMÔNIA DE ENCERRAMENTO', WORLD_WIDTH / 2, 36);

  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `CRAB BOXING CHAMPIONSHIP  ·  ${tournament.participants.length} PARTICIPANTES  ·  SOM: ${options.muted ? 'OFF' : 'ON'} (M)`,
    WORLD_WIDTH / 2,
    62
  );

  // 1º LUGAR — CAMPEÃO (Destaque central maior)
  if (tournament.champion) {
    const champ = tournament.champion;
    const fighter = roster.find((f) => f.id === champ.fighterId) ?? roster[0];
    const cardW = 330;
    const cardH = 310;
    const cx = 420;
    const cy = 248;

    // Aura dourada pulsante
    const aura = ctx.createRadialGradient(cx, cy - 25, 20, cx, cy - 25, 165);
    aura.addColorStop(0, 'rgba(255, 209, 102, 0.32)');
    aura.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy - 25, 165, 0, Math.PI * 2);
    ctx.fill();

    // Cartão do Campeão
    ctx.fillStyle = 'rgba(17, 25, 38, 0.94)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    // Coroa dourada flutuante acima do retrato
    const crownBob = Math.sin(tournament.animTime * 4.5) * 4;
    drawCrownIcon(ctx, cx, cy - 118 + crownBob, 1.25);

    // Troféus dourados laterais
    drawTrophyIcon(ctx, cx - 106, cy - 42, 1.35);
    drawTrophyIcon(ctx, cx + 106, cy - 42, 1.35);

    // Retrato grande headSelect do Campeão
    if (fighter) {
      drawCircularPortrait(
        ctx,
        cx,
        cy - 40,
        58,
        assets.getHeadSelect(fighter.id),
        fighter,
        1,
        '#ffd166'
      );
    }

    // Faixa 1º Lugar
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(cx - 88, cy + 28, 176, 24, 12);
    ctx.fill();
    ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#0a0f1a';
    ctx.fillText('1º LUGAR · CAMPEÃO', cx, cy + 40);

    // Nome do jogador campeão
    ctx.font = '900 26px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(champ.name.toUpperCase(), cx, cy + 74);

    // Nome do lutador
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(fighter ? fighter.name.toUpperCase() : '', cx, cy + 98);

    // Campanha resumida (ex: "3 Vitórias - 2 KOs")
    const { wins, kos } = tournament.championStats;
    const winLabel = wins === 1 ? '1 Vitória' : `${wins} Vitórias`;
    const koLabel = kos === 1 ? '1 KO' : `${kos} KOs`;
    ctx.fillStyle = '#0e1726';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - 120, cy + 114, 240, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`${winLabel} - ${koLabel}`, cx, cy + 128);
  }

  // 2º LUGAR — VICE-CAMPEÃO (Destaque lateral esquerdo)
  if (tournament.runnerUp) {
    const vice = tournament.runnerUp;
    const fighter = roster.find((f) => f.id === vice.fighterId) ?? roster[0];
    const cardW = 196;
    const cardH = 240;
    const vx = 132;
    const vy = 282;

    ctx.fillStyle = 'rgba(17, 25, 38, 0.92)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(vx - cardW / 2, vy - cardH / 2, cardW, cardH, 14);
    ctx.fill();
    ctx.stroke();

    // Medalha de prata
    drawSilverMedal(ctx, vx, vy - 96, 1.1);

    if (fighter) {
      drawCircularPortrait(
        ctx,
        vx,
        vy - 24,
        42,
        assets.getHeadSelect(fighter.id),
        fighter,
        1,
        '#cbd5e1'
      );
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(vx - 72, vy + 30, 144, 20, 10);
    ctx.fill();
    ctx.font = '900 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#0f172a';
    ctx.fillText('2º LUGAR · VICE', vx, vy + 40);

    ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fafc';
    const viceName = vice.name.length > 13 ? `${vice.name.slice(0, 12)}…` : vice.name;
    ctx.fillText(viceName.toUpperCase(), vx, vy + 72);

    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(fighter ? fighter.name : '', vx, vy + 96);
  }

  // Botões de ação no rodapé do Pódio
  const buttons = [
    'Ver Chaves Completas',
    'Novo Campeonato (Mesmos)',
    'Voltar ao Menu Inicial',
  ];
  const btnW = 234;
  const btnH = 42;
  const gap = 14;
  const totalW = btnW * buttons.length + gap * (buttons.length - 1);
  const startX = (WORLD_WIDTH - totalW) / 2;
  const btnY = 468;

  for (let i = 0; i < buttons.length; i++) {
    const bx = startX + i * (btnW + gap);
    const selected = i === tournament.podiumSelectedButton;
    const disabledForClient = tournament.mode === 'lan_client' && i === 1;

    ctx.save();
    ctx.fillStyle = selected ? '#ffd166' : '#131d2b';
    ctx.strokeStyle = selected ? '#ffffff' : '#334155';
    ctx.lineWidth = selected ? 2.8 : 1.6;
    ctx.globalAlpha = disabledForClient ? 0.45 : 1;
    ctx.beginPath();
    ctx.roundRect(bx, btnY, btnW, btnH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = selected ? '#0a0f1a' : '#e2e8f0';
    ctx.fillText(buttons[i], bx + btnW / 2, btnY + btnH / 2);
    ctx.restore();
  }

  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    '◀ A/D ou ←/→ ▶ escolher opção  ·  Espaço / Enter confirmar  ·  Esc menu',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 18
  );

  ctx.restore();
}

// ============================================================================
// TELA DE ANÚNCIO "VS" ANTES DE CADA LUTA DO CAMPEONATO
// ============================================================================
export function renderTournamentVs(
  ctx: CanvasRenderingContext2D,
  tournament: TournamentState,
  match: BracketMatch,
  matchNumber: number,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions
): void {
  if (!match.playerA || !match.playerB) return;

  const [profileA, profileB] = resolveMatchFighterProfiles(roster, match.playerA, match.playerB);
  const baseFighterA = roster.find((f) => f.id === match.playerA!.fighterId) ?? roster[0];
  const baseFighterB = roster.find((f) => f.id === match.playerB!.fighterId) ?? roster[0];

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#09101a');
  bg.addColorStop(1, '#142030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Cabeçalho da Luta
  ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(
    `${match.roundLabel.toUpperCase()}  ·  LUTA ${matchNumber}`,
    WORLD_WIDTH / 2,
    34
  );

  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    `${match.playerA.name} (${baseFighterA.name})  VS  ${match.playerB.name} (${baseFighterB.name})`,
    WORLD_WIDTH / 2,
    66
  );

  const drawVsCard = (
    x: number,
    playerId: 1 | 2,
    participant: typeof match.playerA,
    resolvedProfile: FighterProfile,
    baseFighter: FighterProfile
  ): void => {
    if (!participant) return;
    const w = 316;
    const h = 340;
    const y = 104;
    const accent = playerId === 1 ? '#38bdf8' : '#ff6b4a';

    ctx.save();
    ctx.fillStyle = '#111925';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();

    // Retrato headSelect
    drawCircularPortrait(
      ctx,
      x + w / 2,
      y + 74,
      50,
      assets.getHeadSelect(baseFighter.id),
      resolvedProfile,
      playerId === 1 ? 1 : -1,
      resolvedProfile.visualStyle.gloveColor
    );

    ctx.textAlign = 'center';
    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(participant.name.toUpperCase(), x + w / 2, y + 144);

    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = accent;
    ctx.fillText(baseFighter.name.toUpperCase(), x + w / 2, y + 168);

    // Mini prévia top-down
    const arenaX = x + 22;
    const arenaY = y + 188;
    const arenaW = w - 44;
    const arenaH = 102;
    const grad = ctx.createRadialGradient(
      arenaX + arenaW / 2,
      arenaY + arenaH / 2,
      10,
      arenaX + arenaW / 2,
      arenaY + arenaH / 2,
      arenaW * 0.6
    );
    grad.addColorStop(0, '#369b63');
    grad.addColorStop(1, '#216740');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(arenaX, arenaY, arenaW, arenaH, 8);
    ctx.fill();

    const preview = createPreviewFighter(playerId, resolvedProfile, tournament.animTime);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(arenaX + 1, arenaY + 1, arenaW - 2, arenaH - 2, 7);
    ctx.clip();
    ctx.translate(arenaX + arenaW / 2 - (playerId === 1 ? 14 : -14), arenaY + arenaH / 2);
    ctx.scale(0.84, 0.84);
    drawFighter(ctx, preview, assets);
    ctx.restore();

    // Etiqueta de controle
    let ctrlLabel = playerId === 1 ? 'CONTROLE: WASD + ESPAÇO/F' : 'CONTROLE: SETAS + ENTER/L';
    if (participant.kind === 'cpu') {
      ctrlLabel = 'CONTROLADO PELA CPU';
    } else if (participant.kind === 'lan') {
      ctrlLabel =
        tournament.myPeerId && participant.peerId === tournament.myPeerId
          ? 'VOCÊ CONTROLA (LAN)!'
          : 'JOGADOR NA REDE (LAN)';
    }

    ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(ctrlLabel, x + w / 2, y + h - 22);
    ctx.restore();
  };

  drawVsCard(42, 1, match.playerA, profileA, baseFighterA);
  drawVsCard(WORLD_WIDTH - 42 - 316, 2, match.playerB, profileB, baseFighterB);

  // "VS" pulsante no centro
  const vsScale = 1 + Math.sin(tournament.animTime * 6) * 0.08;
  ctx.save();
  ctx.translate(WORLD_WIDTH / 2, 274);
  ctx.scale(vsScale, vsScale);
  ctx.font = '900 42px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#090e14';
  ctx.strokeText('VS', 0, 0);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('VS', 0, 0);
  ctx.restore();

  // Botão / instrução no rodapé
  if (tournament.mode !== 'lan_client') {
    const btnW = 450;
    const btnH = 40;
    const bx = WORLD_WIDTH / 2 - btnW / 2;
    const by = 474;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.roundRect(bx, by, btnW, btnH, 8);
    ctx.fill();

    ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#052e16';
    ctx.fillText('🔔 [ESPAÇO / ENTER] SOAR O GONGO E LUTAR!', WORLD_WIDTH / 2, by + btnH / 2);

    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `Passe o controle para os competidores · Esc voltar às chaves · Som: ${options.muted ? 'OFF' : 'ON'} (M)`,
      WORLD_WIDTH / 2,
      534
    );
  } else {
    const isMyFight =
      Boolean(tournament.myPeerId) &&
      (match.playerA.peerId === tournament.myPeerId ||
        match.playerB.peerId === tournament.myPeerId);
    ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = isMyFight ? '#4ade80' : '#7dd3fc';
    ctx.fillText(
      isMyFight
        ? 'PREPARE-SE! É A SUA VEZ NO RINGUE! Aguardando Host soar o gongo...'
        : '👁 Você assistirá esta luta como ESPECTADOR ao vivo...',
      WORLD_WIDTH / 2,
      496
    );
  }

  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        return lines;
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawPostFightPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  profile: FighterProfile | undefined,
  x: number,
  y: number,
  size: number,
  options: {
    borderColor: string;
    bgTop: string;
    bgBottom: string;
    desaturate?: boolean;
    stunned?: boolean;
    facing?: 1 | -1;
  }
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  const bgGrad = ctx.createLinearGradient(x, y, x, y + size);
  bgGrad.addColorStop(0, options.bgTop);
  bgGrad.addColorStop(1, options.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.clip();

  if (img) {
    ctx.save();
    if (options.desaturate) {
      ctx.filter = 'grayscale(88%) brightness(0.76)';
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, x + (size - drawW) / 2, y + (size - drawH) / 2, drawW, drawH);
    ctx.restore();
  } else if (profile) {
    ctx.save();
    if (options.desaturate) {
      ctx.filter = 'grayscale(88%) brightness(0.76)';
    }
    const scale = (size * 0.34) / VISUAL_HEAD_RADIUS;
    ctx.translate(x + size / 2, y + size / 2 + 2);
    ctx.scale(scale, scale);
    drawProceduralHead(
      ctx,
      0,
      0,
      options.facing ?? 1,
      profile,
      false,
      Boolean(options.stunned)
    );
    ctx.restore();
  }

  if (options.desaturate) {
    ctx.fillStyle = 'rgba(127, 29, 29, 0.24)';
    ctx.fillRect(x, y, size, size);
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = options.borderColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.stroke();
  ctx.restore();
}

export function renderPostFightScreen(
  ctx: CanvasRenderingContext2D,
  postFight: PostFightState,
  roster: readonly FighterProfile[],
  assets: AssetManager,
  options: RenderOptions
): void {
  const findProfile = (fighterId: string): FighterProfile | undefined =>
    roster.find((p) => p.id === fighterId);

  const p1Profile = findProfile(postFight.p1.fighterId);
  const p2Profile = findProfile(postFight.p2.fighterId);
  const isDraw = postFight.winnerId === 0;
  const winnerStats: FighterMatchStats = postFight.winnerId === 2 ? postFight.p2 : postFight.p1;
  const loserStats: FighterMatchStats = postFight.winnerId === 2 ? postFight.p1 : postFight.p2;
  const winnerProfile = findProfile(winnerStats.fighterId);
  const loserProfile = findProfile(loserStats.fighterId);

  ctx.save();

  // 1. Fundo estilo arcade SF2 escuro com feixes de luz dramáticos
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Feixes de luz diagonais destacando o lado do vencedor (ou centro no empate)
  ctx.save();
  const beamOriginX = isDraw ? WORLD_WIDTH / 2 : 250;
  const beamOriginY = 190;
  const pulse = 0.08 + Math.sin(postFight.animTime * 2.8) * 0.025;
  for (let i = 0; i < 8; i++) {
    const baseAngle = (i / 8) * Math.PI * 2 + postFight.animTime * 0.14;
    ctx.beginPath();
    ctx.moveTo(beamOriginX, beamOriginY);
    ctx.lineTo(
      beamOriginX + Math.cos(baseAngle) * 520,
      beamOriginY + Math.sin(baseAngle) * 520
    );
    ctx.lineTo(
      beamOriginX + Math.cos(baseAngle + 0.18) * 520,
      beamOriginY + Math.sin(baseAngle + 0.18) * 520
    );
    ctx.closePath();
    ctx.fillStyle = isDraw
      ? `rgba(250, 204, 21, ${pulse * 0.7})`
      : `rgba(255, 209, 102, ${pulse})`;
    ctx.fill();
  }

  // Vinheta avermelhada discreta no lado do derrotado
  if (!isDraw) {
    const loseGlow = ctx.createRadialGradient(640, 210, 20, 640, 210, 240);
    loseGlow.addColorStop(0, 'rgba(185, 28, 28, 0.22)');
    loseGlow.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = loseGlow;
    ctx.fillRect(420, 40, 380, 340);
  }
  ctx.restore();

  // Scanlines sutis estilo arcade 16-bit
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let y = 0; y < WORLD_HEIGHT; y += 4) {
    ctx.fillRect(0, y, WORLD_WIDTH, 1);
  }

  // Moldura externa
  ctx.strokeStyle = isDraw ? '#eab308' : '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, WORLD_WIDTH - 28, WORLD_HEIGHT - 28);

  // Indicador discreto de som no canto superior direito
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#64748b' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 24, 30);
  ctx.restore();

  // 2. Cabeçalho superior
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const methodLabel =
    postFight.winReason === 'ko'
      ? 'POR NOCAUTE (K.O.)'
      : postFight.winReason === 'draw'
        ? 'TEMPO ESGOTADO · PLACAR IGUAL'
        : 'POR DECISÃO DE PONTOS';

  if (isDraw) {
    ctx.font = '900 30px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#090e14';
    ctx.strokeText('EMPATE! (DRAW GAME)', WORLD_WIDTH / 2, 42);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('EMPATE! (DRAW GAME)', WORLD_WIDTH / 2, 42);
  } else {
    const headerTitle = postFight.isGrandFinal
      ? '🏆 FIM DA GRANDE FINAL!'
      : `${winnerStats.name.toUpperCase()} VENCEU!`;
    ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#090e14';
    ctx.strokeText(headerTitle, WORLD_WIDTH / 2, 38);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(headerTitle, WORLD_WIDTH / 2, 38);
  }

  // Pílula do método de vitória
  const pillW = 280;
  const pillH = 22;
  ctx.fillStyle =
    postFight.winReason === 'ko'
      ? 'rgba(220, 38, 38, 0.85)'
      : postFight.winReason === 'draw'
        ? 'rgba(202, 138, 4, 0.85)'
        : 'rgba(2, 132, 199, 0.85)';
  ctx.beginPath();
  ctx.roundRect(WORLD_WIDTH / 2 - pillW / 2, 57, pillW, pillH, 11);
  ctx.fill();
  ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(methodLabel, WORLD_WIDTH / 2, 68);

  // 3. Área Principal (Vencedor x Perdedor ou Empate)
  if (isDraw) {
    const drawSide = (
      x: number,
      stats: FighterMatchStats,
      profile: FighterProfile | undefined,
      facing: 1 | -1
    ): void => {
      const cardW = 344;
      const cardH = 226;
      const cardY = 92;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, cardY, cardW, cardH, 12);
      ctx.fill();
      ctx.stroke();

      const loseRes = assets.getHeadLose(stats.fighterId);
      drawPostFightPortrait(ctx, loseRes.img, profile, x + (cardW - 138) / 2, cardY + 26, 138, {
        borderColor: '#eab308',
        bgTop: '#1e293b',
        bgBottom: '#0f172a',
        desaturate: loseRes.shouldDesaturate,
        stunned: true,
        facing,
      });

      ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`${stats.name.toUpperCase()} (${stats.playerLabel})`, x + cardW / 2, cardY + 186);

      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText('NINGUÉM CEDEU NO RINGUE!', x + cardW / 2, cardY + 208);
    };

    drawSide(38, postFight.p1, p1Profile, 1);
    drawSide(WORLD_WIDTH - 38 - 344, postFight.p2, p2Profile, -1);
  } else {
    // --- LADO DO VENCEDOR (Destaque Maior à esquerda) ---
    const winX = 30;
    const winY = 90;
    const winW = 456;
    const winH = 232;

    const glowAlpha = 0.25 + Math.sin(postFight.animTime * 5) * 0.1;
    ctx.save();
    ctx.shadowColor = `rgba(255, 209, 102, ${glowAlpha + 0.35})`;
    ctx.shadowBlur = 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Selo "VENCEDOR!"
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.roundRect(winX + 16, winY - 12, 166, 24, 6);
    ctx.fill();
    ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#1e1b08';
    ctx.fillText('★  VENCEDOR!  ★', winX + 99, winY);

    // Retrato grande headWin (com fallback headSelect -> headNormal -> vetorial)
    const winImg = assets.getHeadWin(winnerStats.fighterId);
    const winPortraitSize = 166;
    drawPostFightPortrait(
      ctx,
      winImg,
      winnerProfile,
      winX + 16,
      winY + 34,
      winPortraitSize,
      {
        borderColor: '#ffd166',
        bgTop: '#1e293b',
        bgBottom: '#0f172a',
        facing: 1,
      }
    );

    // Caixa de diálogo estilo Street Fighter II ao lado do retrato
    const dlgX = winX + 196;
    const dlgY = winY + 26;
    const dlgW = winW - 212;
    const dlgH = 184;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(dlgX, dlgY, dlgW, dlgH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(winnerStats.name.toUpperCase(), dlgX + 14, dlgY + 24);

    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#7dd3fc';
    const winTag = winnerProfile?.tagline ? ` · ${winnerProfile.tagline.toUpperCase()}` : '';
    ctx.fillText(`${winnerStats.playerLabel}${winTag}`, dlgX + 14, dlgY + 42);

    // Selo discreto "⚡ RIVALIDADE!" no canto superior direito da caixa quando a frase é de nêmesis
    if (postFight.isNemesisQuote) {
      const badgeW = 98;
      const badgeH = 19;
      const badgeX = dlgX + dlgW - badgeW - 10;
      const badgeY = dlgY + 12;
      ctx.save();
      ctx.fillStyle = 'rgba(234, 88, 12, 0.25)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#ffd166';
      ctx.fillText('⚡ RIVALIDADE!', badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);
      ctx.restore();
      ctx.textAlign = 'left';
    }

    // Linha divisória da caixa de diálogo
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dlgX + 12, dlgY + 56);
    ctx.lineTo(dlgX + dlgW - 12, dlgY + 56);
    ctx.stroke();

    // Frase de vitória com efeito typewriter estável (pré-quebrada sem o cursor para evitar reflow/piscar)
    ctx.font = '700 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fafc';

    const fullQuote = `"${postFight.quote}"`;
    const wrappedLines = wrapCanvasText(ctx, fullQuote, dlgW - 36, 5);
    const totalChars = wrappedLines.reduce((sum, line) => sum + line.length, 0);
    const revealedChars = Math.min(totalChars, Math.floor(postFight.animTime * 44));
    const isTyping = revealedChars < totalChars;
    const showCursor = isTyping || Math.floor(postFight.animTime * 3) % 2 === 0;

    let remaining = revealedChars;
    let cursorX = dlgX + 14;
    let cursorY = dlgY + 78;

    for (let i = 0; i < wrappedLines.length; i++) {
      const line = wrappedLines[i];
      const lineY = dlgY + 78 + i * 21;
      if (remaining <= 0) {
        break;
      }
      const visible = line.slice(0, Math.min(line.length, remaining));
      ctx.fillText(visible, dlgX + 14, lineY);
      cursorX = dlgX + 14 + ctx.measureText(visible).width;
      cursorY = lineY;
      remaining -= line.length;
    }

    if (showCursor) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('▌', cursorX + 2, cursorY);
    }

    // --- LADO DO PERDEDOR (Menor e Sombreado à direita) ---
    const loseX = 506;
    const loseY = 108;
    const loseW = 264;
    const loseH = 204;

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24, 12, 16, 0.88)';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(loseX, loseY, loseW, loseH, 12);
    ctx.fill();
    ctx.stroke();

    // Selo "DERROTADO"
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.roundRect(loseX + loseW / 2 - 66, loseY - 11, 132, 22, 6);
    ctx.fill();
    ctx.font = '900 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#fecaca';
    ctx.fillText('DERROTADO', loseX + loseW / 2, loseY);

    // Retrato headLose (com fallback headHit -> headNormal dessaturado -> vetorial)
    const loseRes = assets.getHeadLose(loserStats.fighterId);
    const losePortraitSize = 128;
    drawPostFightPortrait(
      ctx,
      loseRes.img,
      loserProfile,
      loseX + (loseW - losePortraitSize) / 2,
      loseY + 24,
      losePortraitSize,
      {
        borderColor: '#7f1d1d',
        bgTop: '#1f1215',
        bgBottom: '#0c080a',
        desaturate: loseRes.shouldDesaturate,
        stunned: true,
        facing: -1,
      }
    );

    // Easter egg pós-luta (Cadu derrotou Bigode): exclamação de susto "!" + gotinha de suor no retrato do Bigode
    if (winnerStats.fighterId === 'cadu' && loserStats.fighterId === 'bigode') {
      const bob = Math.sin(postFight.animTime * 8) * 3;
      const sx = loseX + (loseW + losePortraitSize) / 2 - 14;
      const sy = loseY + 34 + bob;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090e14';
      ctx.strokeText('!', sx - 12, sy);
      ctx.fillStyle = '#EF4444';
      ctx.fillText('!', sx - 12, sy);

      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#090e14';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy - 9);
      ctx.quadraticCurveTo(sx + 13, sy + 2, sx + 6, sy + 8);
      ctx.quadraticCurveTo(sx - 1, sy + 2, sx + 6, sy - 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(loserStats.name.toUpperCase(), loseX + loseW / 2, loseY + 170);

    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${loserStats.playerLabel} · ${loserStats.score} pts`, loseX + loseW / 2, loseY + 188);

    // Balão de fala/pensamento acima do retrato headLose quando há loseQuote de nêmesis
    if (postFight.loseQuote) {
      ctx.save();
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      const bubbleW = loseW - 16;
      const quoteLines = wrapCanvasText(ctx, `"${postFight.loseQuote}"`, bubbleW - 18, 2);
      const bubbleH = quoteLines.length > 1 ? 34 : 22;
      const bubbleX = loseX + 8;
      const bubbleY = loseY - bubbleH - 12;

      ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bubbleX, bubbleY, bubbleW, bubbleH, 8);
      ctx.fill();
      ctx.stroke();

      // Pontinha do balão apontando para o retrato do perdedor
      const tipX = loseX + loseW / 2;
      const tipY = bubbleY + bubbleH;
      ctx.beginPath();
      ctx.moveTo(tipX - 6, tipY - 1);
      ctx.lineTo(tipX, tipY + 7);
      ctx.lineTo(tipX + 6, tipY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7f1d1d';
      const startY = bubbleY + (quoteLines.length > 1 ? 11 : bubbleH / 2 + 0.5);
      for (let i = 0; i < quoteLines.length; i++) {
        ctx.fillText(quoteLines[i], tipX, startY + i * 12, bubbleW - 14);
      }
      ctx.restore();
    }
  }

  // 4. Painel de Resumo da Luta (Placar Final + Contagem de Golpes 1pt, 2pts e Especiais)
  const statX = 30;
  const statY = 336;
  const statW = WORLD_WIDTH - 60;
  const statH = 112;

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(statX, statY, statW, statH, 10);
  ctx.fill();
  ctx.stroke();

  // Placar central (calcula largura real do placar para evitar sobreposição com os nomes)
  const scoreText = `${postFight.p1.score}  ×  ${postFight.p2.score}`;
  ctx.textAlign = 'center';
  ctx.font = '900 26px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const scoreHalfW = Math.ceil(ctx.measureText(scoreText).width / 2);
  const nameGap = 28;
  const p1NameX = WORLD_WIDTH / 2 - scoreHalfW - nameGap;
  const p2NameX = WORLD_WIDTH / 2 + scoreHalfW + nameGap;
  const maxSideNameW = Math.max(80, p1NameX - (statX + 20));

  ctx.fillStyle = '#ffd166';
  ctx.fillText(scoreText, WORLD_WIDTH / 2, statY + 28);

  ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${postFight.p1.name.toUpperCase()} (${postFight.p1.playerLabel})`,
    p1NameX,
    statY + 28,
    maxSideNameW
  );

  ctx.fillStyle = '#fb923c';
  ctx.textAlign = 'left';
  ctx.fillText(
    `(${postFight.p2.playerLabel}) ${postFight.p2.name.toUpperCase()}`,
    p2NameX,
    statY + 28,
    maxSideNameW
  );

  // Divisória
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(statX + 16, statY + 50);
  ctx.lineTo(statX + statW - 16, statY + 50);
  ctx.stroke();

  // Estatísticas de golpes por lado
  const drawStatGroup = (
    centerX: number,
    stats: FighterMatchStats,
    accent: string
  ): void => {
    const cols: Array<{ label: string; value: number; color: string }> = [
      { label: 'GOLPES 1 PT', value: stats.lightHits, color: '#e2e8f0' },
      { label: 'GOLPES 2 PTS', value: stats.heavyHits, color: '#ffd166' },
      { label: 'ESPECIAIS', value: stats.specialHits, color: accent },
    ];
    const spacing = 108;
    ctx.textAlign = 'center';
    for (let i = 0; i < cols.length; i++) {
      const cx = centerX + (i - 1) * spacing;
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(cols[i].label, cx, statY + 68);

      ctx.font = '900 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = cols[i].color;
      ctx.fillText(String(cols[i].value), cx, statY + 91);
    }
  };

  drawStatGroup(statX + statW * 0.25, postFight.p1, '#38bdf8');
  drawStatGroup(statX + statW * 0.75, postFight.p2, '#fb923c');

  // Separador vertical central das estatísticas
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.8)';
  ctx.beginPath();
  ctx.moveTo(WORLD_WIDTH / 2, statY + 56);
  ctx.lineTo(WORLD_WIDTH / 2, statY + statH - 10);
  ctx.stroke();

  // 5. Rodapé: Botões navegáveis ou contagem regressiva do Campeonato
  ctx.textAlign = 'center';
  const isTournament =
    postFight.mode === 'tournament_local' ||
    postFight.mode === 'tournament_lan_host' ||
    postFight.mode === 'tournament_lan_client';

  if (isTournament) {
    const secs = Math.max(0, Math.ceil(postFight.tournamentAutoAdvanceTimer));
    const destLabel = postFight.isGrandFinal ? 'o PÓDIO' : 'as CHAVES';

    const btnW = 520;
    const btnH = 42;
    const bx = WORLD_WIDTH / 2 - btnW / 2;
    const by = 468;

    ctx.fillStyle = postFight.mode === 'tournament_lan_client' ? '#1e293b' : '#4ade80';
    ctx.strokeStyle = postFight.mode === 'tournament_lan_client' ? '#475569' : '#86efac';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, btnW, btnH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 14.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = postFight.mode === 'tournament_lan_client' ? '#e2e8f0' : '#052e16';
    ctx.fillText(
      postFight.mode === 'tournament_lan_client'
        ? `Aguardando Host avançar para ${destLabel}... (${secs}s)`
        : `[ESPAÇO / ENTER] AVANÇAR PARA ${destLabel.toUpperCase()} (${secs}s)`,
      WORLD_WIDTH / 2,
      by + btnH / 2
    );
  } else if (postFight.mode === 'lan_client') {
    const boxW = 540;
    const boxH = 42;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(WORLD_WIDTH / 2 - boxW / 2, 468, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(
      'Aguardando Host iniciar Revanche ou voltar à Seleção... (Esc para sair)',
      WORLD_WIDTH / 2,
      489
    );
  } else {
    const buttons =
      postFight.mode === 'roguelite'
        ? postFight.winnerId === 1
          ? ['RESUMO & LOJA (ENTER)', 'ENCERRAR RUN']
          : ['CONTINUAR (ENTER)', 'ENCERRAR RUN']
        : postFight.mode === 'story'
        ? postFight.winnerId === 1
          ? postFight.storyRealEndingUnlocked
            ? ['FINAL REAL (ENTER)', 'MENU PRINCIPAL']
            : postFight.storyUnderworldUnlocked
              ? ['ENTRAR NO UNDERWORLD (ENTER)', 'MENU PRINCIPAL']
              : postFight.isGrandFinal
                ? ['FINAL DO CAMPEÃO (ENTER)', 'MENU PRINCIPAL']
                : ['PRÓXIMO PAÍS (ENTER)', 'MENU PRINCIPAL']
          : ['CONTINUE? (ENTER)', 'MENU PRINCIPAL']
        : postFight.mode === 'lan_host'
          ? ['REVANCHE', 'VOLTAR À SELEÇÃO', 'MENU PRINCIPAL']
          : ['REVANCHE', 'TROCAR LUTADORES', 'MENU PRINCIPAL'];

    const btnW = buttons.length === 2 ? 290 : 226;
    const btnH = 42;
    const gap = 18;
    const totalW = buttons.length * btnW + (buttons.length - 1) * gap;
    const startX = (WORLD_WIDTH - totalW) / 2;
    const btnY = 464;

    for (let i = 0; i < buttons.length; i++) {
      const bx = startX + i * (btnW + gap);
      const selected = postFight.selectedOption === i;

      ctx.fillStyle = selected ? '#ffd166' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = selected ? '#ffffff' : '#475569';
      ctx.lineWidth = selected ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(bx, btnY, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = selected ? '#0f172a' : '#e2e8f0';
      ctx.fillText(selected ? `▸ ${buttons[i]}` : buttons[i], bx + btnW / 2, btnY + btnH / 2);
    }

    ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      '← → / A D navegar · Espaço / Enter / Gamepad confirmar · R revanche rápida · M som',
      WORLD_WIDTH / 2,
      528
    );
  }

  ctx.restore();
}

// ============================================================================
// MODO HISTÓRIA — TRANSIÇÃO CINEMATOGRÁFICA NO MAPA-MÚNDI (WORLD WARRIOR)
// ============================================================================
function drawFallbackVectorWorldMap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  story: StoryState
): void {
  ctx.save();
  const ocean = ctx.createLinearGradient(x, y, x, y + h);
  ocean.addColorStop(0, '#0c3b66');
  ocean.addColorStop(0.5, '#0e4c80');
  ocean.addColorStop(1, '#082c4d');
  ctx.fillStyle = ocean;
  ctx.fillRect(x, y, w, h);

  // Grade náutica de latitude / longitude
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const gx = x + (w * i) / 8;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let j = 1; j < 5; j++) {
    const gy = y + (h * j) / 5;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  // Ilhas estilizadas em torno das coordenadas cadastradas
  const drawIsland = (cx: number, cy: number, color: string): void => {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38, 22, 0.15, 0, Math.PI * 2);
    ctx.fill();
  };

  drawIsland(
    x + story.playerOriginCoords.x * w,
    y + story.playerOriginCoords.y * h,
    '#22c55e'
  );
  for (const opp of story.opponents) {
    drawIsland(
      x + opp.mapCoords.x * w,
      y + opp.mapCoords.y * h,
      opp.isFinalBoss ? '#b45309' : '#16a34a'
    );
  }
  ctx.restore();
}

function drawArcadeAirplane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  altitude: number,
  animTime: number
): void {
  const scale = 1 + altitude * 0.24;
  const shadowOffset = 6 + altitude * 14;

  // Sombra projetada no mapa
  ctx.save();
  ctx.translate(x + shadowOffset, y + shadowOffset);
  ctx.rotate(angle);
  ctx.scale(scale * 0.92, scale * 0.92);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-3, -17, 7, 34, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-15, -7, 4, 14, 2);
  ctx.fill();
  ctx.restore();

  // Corpo do aviãozinho monomotor visto de cima (apontando para +X)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Asas principais
  ctx.fillStyle = '#ef4444';
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-4, -18, 8.5, 36, 3.5);
  ctx.fill();
  ctx.stroke();

  // Faixas amarelas nas pontas das asas
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-2.5, -16, 5.5, 3.5);
  ctx.fillRect(-2.5, 12.5, 5.5, 3.5);

  // Estabilizador traseiro (cauda)
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(-16, -7.5, 5, 15, 2);
  ctx.fill();
  ctx.stroke();

  // Fuselagem central
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nariz vermelho + faixa central
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.ellipse(10.5, 0, 6.2, 3.8, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-10, -1.3, 18, 2.6);

  // Cabine (cockpit)
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(2, 0, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hélice girando no nariz
  const propHalfSpan = 4 + Math.abs(Math.sin(animTime * 58)) * 7.5;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(17.5, -propHalfSpan);
  ctx.lineTo(17.5, propHalfSpan);
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(17, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFallbackUnderworldMap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  story: StoryState
): void {
  ctx.save();
  const lava = ctx.createLinearGradient(x, y, x, y + h);
  lava.addColorStop(0, '#190609');
  lava.addColorStop(0.5, '#3b0a0d');
  lava.addColorStop(1, '#5c1409');
  ctx.fillStyle = lava;
  ctx.fillRect(x, y, w, h);

  // Veios de lava e rochas vulcânicas
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 7; i++) {
    const gx = x + (w * i) / 7;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + 16, y + h);
    ctx.stroke();
  }

  for (const boss of story.underworldBosses) {
    const cx = x + boss.mapCoords.x * w;
    const cy = y + boss.mapCoords.y * h;
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 56, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f1215';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface StoryWorldMapRect {
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

/**
 * Calcula a geometria exata da imagem do mapa (world_map.jpeg ou underworld_map.jpeg) dentro do Canvas.
 * Compartilhada entre a renderização e a calibração de coordenadas por clique do mouse.
 */
export function getStoryWorldMapRect(
  assets: AssetManager,
  isUnderworld = false
): StoryWorldMapRect {
  const topBarH = 56;
  const frameX = 18;
  const frameY = topBarH + 10;
  const frameW = WORLD_WIDTH - 36;
  const frameH = WORLD_HEIGHT - frameY - 34;

  const innerPad = 5;
  const boxX = frameX + innerPad;
  const boxY = frameY + innerPad;
  const boxW = frameW - innerPad * 2;
  const boxH = frameH - innerPad * 2;

  const mapImg = isUnderworld ? assets.getUnderworldMap() : assets.getWorldMap();
  let drawX = boxX;
  let drawY = boxY;
  let drawW = boxW;
  let drawH = boxH;

  if (mapImg && mapImg.naturalWidth > 0 && mapImg.naturalHeight > 0) {
    const imgRatio = mapImg.naturalWidth / mapImg.naturalHeight;
    const boxRatio = boxW / boxH;
    if (imgRatio > boxRatio) {
      drawW = boxW;
      drawH = boxW / imgRatio;
      drawX = boxX;
      drawY = boxY + (boxH - drawH) / 2;
    } else {
      drawH = boxH;
      drawW = boxH * imgRatio;
      drawX = boxX + (boxW - drawW) / 2;
      drawY = boxY;
    }
  }

  return { frameX, frameY, frameW, frameH, boxX, boxY, boxW, boxH, drawX, drawY, drawW, drawH };
}

export function renderStoryWorldMap(
  ctx: CanvasRenderingContext2D,
  story: StoryState,
  transition: StoryMapTransitionState,
  assets: AssetManager,
  options: RenderOptions
): void {
  const isUnderworld = transition.isUnderworld;
  const activeRoster = isUnderworld ? story.underworldBosses : story.opponents;
  const currentOpp = getCurrentStoryOpponent(story);
  const stageNumber = currentOpp ? currentOpp.stageNumber : activeRoster.length;
  const totalStages = Math.max(1, activeRoster.length);
  const stageDiff = getCurrentStoryStageDifficulty(story);

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Fundo arcade escuro (azul marinho no mundo normal, abissal/carmesim no Underworld)
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  if (isUnderworld) {
    bg.addColorStop(0, '#160508');
    bg.addColorStop(1, '#27090e');
  } else {
    bg.addColorStop(0, '#070d16');
    bg.addColorStop(1, '#101b2b');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 1. Barra superior arcade
  const topBarH = 56;
  const topGrad = ctx.createLinearGradient(0, 0, 0, topBarH);
  if (isUnderworld) {
    topGrad.addColorStop(0, '#330a10');
    topGrad.addColorStop(1, '#180508');
  } else {
    topGrad.addColorStop(0, '#132033');
    topGrad.addColorStop(1, '#0b1422');
  }
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, topBarH);

  ctx.strokeStyle = isUnderworld ? '#ef4444' : '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, topBarH);
  ctx.lineTo(WORLD_WIDTH, topBarH);
  ctx.stroke();

  // Retrato headHud do jogador na esquerda da barra superior
  const playerHudImg = assets.getHeadHud(story.playerFighter.id);
  drawCircularPortrait(
    ctx,
    34,
    topBarH / 2,
    19,
    playerHudImg,
    story.playerFighter,
    1,
    isUnderworld ? '#f97316' : '#38bdf8'
  );

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = isUnderworld ? '#fca5a5' : '#38bdf8';
  ctx.fillText(story.playerFighter.name.toUpperCase(), 62, 20, 140);

  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`SCORE ${story.totalScore} · ${story.kos} KO`, 62, 38, 150);

  // Título central
  ctx.textAlign = 'center';
  ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = isUnderworld ? '#ff4d4f' : '#ffd166';
  ctx.fillText(
    isUnderworld
      ? `UNDERWORLD - CHEFE ${stageNumber} DE ${totalStages}`
      : `MODO HISTÓRIA - LUTA ${stageNumber} DE ${totalStages}`,
    WORLD_WIDTH / 2,
    20
  );

  ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = isUnderworld
    ? '#ffd166'
    : currentOpp?.isFinalBoss
      ? '#ff6b4a'
      : '#7dd3fc';
  ctx.fillText(stageDiff.title, WORLD_WIDTH / 2, 40);

  // Status de som na direita
  ctx.textAlign = 'right';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 16, 20);

  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`CONTINUES: ${story.continuesUsed}`, WORLD_WIDTH - 16, 38);

  // 2. Moldura e viewport proporcional do Mapa (world_map.jpeg ou underworld_map.jpeg)
  const { frameX, frameY, frameW, frameH, boxX, boxY, boxW, boxH, drawX, drawY, drawW, drawH } =
    getStoryWorldMapRect(assets, isUnderworld);
  const mapImg = isUnderworld ? assets.getUnderworldMap() : assets.getWorldMap();

  ctx.fillStyle = isUnderworld ? '#140507' : '#091524';
  ctx.strokeStyle = isUnderworld ? '#991b1b' : '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameW, frameH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 7);
  ctx.clip();

  if (mapImg) {
    ctx.drawImage(mapImg, drawX, drawY, drawW, drawH);
    const vignette = ctx.createRadialGradient(
      drawX + drawW / 2,
      drawY + drawH / 2,
      drawW * 0.22,
      drawX + drawW / 2,
      drawY + drawH / 2,
      drawW * 0.65
    );
    vignette.addColorStop(0, isUnderworld ? 'rgba(40, 0, 0, 0.06)' : 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(
      1,
      isUnderworld ? 'rgba(30, 2, 6, 0.56)' : 'rgba(5, 10, 20, 0.32)'
    );
    ctx.fillStyle = vignette;
    ctx.fillRect(boxX, boxY, boxW, boxH);
  } else if (isUnderworld) {
    drawFallbackUnderworldMap(ctx, drawX, drawY, drawW, drawH, story);
  } else {
    drawFallbackVectorWorldMap(ctx, drawX, drawY, drawW, drawH, story);
  }

  const toPixel = (coords: { x: number; y: number }): { x: number; y: number } => ({
    x: drawX + coords.x * drawW,
    y: drawY + coords.y * drawH,
  });

  // Marcador do ponto de partida (país natal no mundo normal, ou Portal abissal no Underworld)
  const originPx = toPixel(isUnderworld ? story.underworldOriginCoords : story.playerOriginCoords);
  ctx.save();
  ctx.fillStyle = isUnderworld ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = isUnderworld ? '#f97316' : '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(originPx.x, originPx.y, isUnderworld ? 11 : 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isUnderworld ? '#ffd166' : '#38bdf8';
  ctx.font = '900 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isUnderworld ? '⚡' : '★', originPx.x, originPx.y + 0.5);
  ctx.restore();

  // 3. Marcadores dos países / domínios (derrotados, superados/ignorados, futuros e destino atual)
  for (const opp of activeRoster) {
    const pos = toPixel(opp.mapCoords);

    if (opp.status === 'skipped') {
      // Chefe do Underworld pulado (jogador entrou direto em estágio superior)
      ctx.save();
      ctx.fillStyle = 'rgba(15, 15, 22, 0.84)';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '900 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('—', pos.x, pos.y);

      const tagW = 78;
      const tagH = 16;
      const tagX = Math.max(boxX + 6, Math.min(boxX + boxW - tagW - 6, pos.x - tagW / 2));
      const tagY = pos.y + 17;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, tagH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('SUPERADO', tagX + tagW / 2, tagY + tagH / 2 + 0.5);
      ctx.restore();
    } else if (opp.status === 'defeated') {
      // País/chefe já vencido: marcador escuro com "X" vermelho
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = isUnderworld ? '#f97316' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pos.x - 6, pos.y - 6);
      ctx.lineTo(pos.x + 6, pos.y + 6);
      ctx.moveTo(pos.x + 6, pos.y - 6);
      ctx.lineTo(pos.x - 6, pos.y + 6);
      ctx.stroke();
      ctx.restore();
    } else if (opp.status === 'pending') {
      // País/chefe futuro: marcador discreto estilo alfinete
      ctx.save();
      ctx.fillStyle =
        isUnderworld || opp.isFinalBoss ? 'rgba(127, 29, 29, 0.9)' : 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = isUnderworld ? '#ef4444' : opp.isFinalBoss ? '#f59e0b' : '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, isUnderworld || opp.isFinalBoss ? 9.5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isUnderworld || opp.isFinalBoss ? '#ffd166' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // País atual (próximo destino): marcador pulsante dourado/vermelho + mini-ícone headHud + placa
  if (currentOpp) {
    const destPx = toPixel(currentOpp.mapCoords);
    const pulse = (Math.sin(story.animTime * 7) + 1) * 0.5;

    // Anéis pulsantes de radar
    const ringRadius = 21 + pulse * 11;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.85 - pulse * 0.55})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(destPx.x, destPx.y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(239, 68, 68, ${0.75 - pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(destPx.x, destPx.y, ringRadius + 6, 0, Math.PI * 2);
    ctx.stroke();

    // Efeito de impacto/pouso ao chegar
    if (transition.landingFlash > 0) {
      const impactR = 20 + (1 - transition.landingFlash) * 42;
      ctx.strokeStyle = `rgba(255, 255, 255, ${transition.landingFlash})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(destPx.x, destPx.y, impactR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mini-retrato headHud do oponente dentro do marcador
    const oppHudImg = assets.getHeadHud(currentOpp.fighter.id);
    drawCircularPortrait(
      ctx,
      destPx.x,
      destPx.y,
      18,
      oppHudImg,
      currentOpp.fighter,
      -1,
      pulse > 0.5 ? '#ffd166' : '#ef4444'
    );

    // Placa estilo arcade com o nome do país
    const plaqueText = currentOpp.countryName.toUpperCase();
    ctx.font = '900 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const textW = ctx.measureText(plaqueText).width;
    const plaqueW = Math.min(200, Math.max(96, textW + 18));
    const plaqueH = 20;
    const plaqueX = Math.max(
      boxX + 8,
      Math.min(boxX + boxW - plaqueW - 8, destPx.x - plaqueW / 2)
    );
    const placeAbove = destPx.y + 44 > boxY + boxH - 10;
    const plaqueY = placeAbove ? destPx.y - 42 : destPx.y + 23;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = currentOpp.isFinalBoss ? '#ef4444' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plaqueText, plaqueX + plaqueW / 2, plaqueY + plaqueH / 2 + 0.5, plaqueW - 10);
    ctx.restore();
  }

  // 4. Rota pontilhada progressiva + Aviãozinho monomotor animado
  const fromPx = toPixel(transition.fromCoords);
  const toPx = toPixel(transition.toCoords);
  const dx = toPx.x - fromPx.x;
  const dy = toPx.y - fromPx.y;
  const dist = Math.hypot(dx, dy);
  const midX = (fromPx.x + toPx.x) / 2;
  const midY = (fromPx.y + toPx.y) / 2;
  const arcLift = Math.min(72, Math.max(26, dist * 0.24));
  const ctrlX = midX;
  const ctrlY = Math.max(boxY + 24, midY - arcLift);

  const rawT = Math.max(0, Math.min(1, transition.elapsed / Math.max(0.1, transition.flightDuration)));
  // Smoothstep para decolagem e pouso suaves
  const easedT = rawT * rawT * (3 - 2 * rawT);

  const evalQuad = (t: number): { x: number; y: number } => {
    const inv = 1 - t;
    return {
      x: inv * inv * fromPx.x + 2 * inv * t * ctrlX + t * t * toPx.x,
      y: inv * inv * fromPx.y + 2 * inv * t * ctrlY + t * t * toPx.y,
    };
  };

  const evalQuadTangent = (t: number): number => {
    const inv = 1 - t;
    const tx = 2 * inv * (ctrlX - fromPx.x) + 2 * t * (toPx.x - ctrlX);
    const ty = 2 * inv * (ctrlY - fromPx.y) + 2 * t * (toPx.y - ctrlY);
    return Math.atan2(ty, tx);
  };

  // Linha de trajetória: Portal Temporal + DeLorean (Atari 1980) ou Aviãozinho clássico
  const steps = Math.max(12, Math.floor(easedT * 48));
  if (transition.isTimeTravel) {
    // Portais temporais brilhantes na origem e no destino
    const originOpen = rawT < 0.35 ? 1 : Math.max(0, 1 - (rawT - 0.35) * 3);
    const destOpen = rawT > 0.65 ? Math.min(1, (rawT - 0.65) * 3.5) : 0.25;
    drawTimePortalVortex(ctx, fromPx.x, fromPx.y, 32, story.animTime, originOpen);
    drawTimePortalVortex(ctx, toPx.x, toPx.y, 36, story.animTime, destOpen);

    // Duas trilhas de fogo/luz neon seguindo o DeLorean
    if (easedT > 0.01) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const offset of [-4, 4]) {
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const tStep = (easedT * i) / steps;
          const pt = evalQuad(tStep);
          const ang = evalQuadTangent(Math.min(0.99, tStep)) + Math.PI / 2;
          const ox = Math.cos(ang) * offset;
          const oy = Math.sin(ang) * offset;
          if (i === 0) ctx.moveTo(pt.x + ox, pt.y + oy);
          else ctx.lineTo(pt.x + ox, pt.y + oy);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(103, 232, 249, 0.92)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    const carPos = evalQuad(easedT);
    const carAngle = evalQuadTangent(Math.min(0.99, easedT));
    const carScale = 0.72 + Math.sin(easedT * Math.PI) * 0.22;
    drawRetroDeLorean(ctx, carPos.x, carPos.y, carAngle, carScale, story.animTime);
  } else {
    // Linha pontilhada vermelha/amarela traçada progressivamente atrás do aviãozinho
    if (easedT > 0.01) {
      ctx.save();
      ctx.lineCap = 'round';

      // Borda amarela pontilhada
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 5.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(fromPx.x, fromPx.y);
      for (let i = 1; i <= steps; i++) {
        const pt = evalQuad((easedT * i) / steps);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Miolo vermelho pontilhado
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(fromPx.x, fromPx.y);
      for (let i = 1; i <= steps; i++) {
        const pt = evalQuad((easedT * i) / steps);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Aviãozinho monomotor
    const planePos = evalQuad(easedT);
    const planeAngle = evalQuadTangent(Math.min(0.99, easedT));
    const altitude = Math.sin(easedT * Math.PI);
    drawArcadeAirplane(ctx, planePos.x, planePos.y, planeAngle, altitude, story.animTime);
  }

  // 5. Flash dramático e banner de abertura do Portal do Underworld
  if (transition.portalIntro && transition.elapsed < 1.55) {
    const flashAlpha = Math.max(0, 1 - transition.elapsed * 2.4);
    if (flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 240, 220, ${flashAlpha * 0.78})`;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.restore();
    }

    const portalBannerAlpha =
      transition.elapsed < 1.2 ? 1 : Math.max(0, (1.55 - transition.elapsed) / 0.35);
    ctx.save();
    ctx.globalAlpha = portalBannerAlpha;
    const pbW = Math.min(640, boxW - 24);
    const pbH = 54;
    const pbX = boxX + (boxW - pbW) / 2;
    const pbY = boxY + 18;

    ctx.fillStyle = 'rgba(28, 4, 8, 0.94)';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(pbX, pbY, pbW, pbH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(
      '⚡ UM PORTAL PARA O UNDERWORLD SE ABRIU! ⚡',
      pbX + pbW / 2,
      pbY + pbH / 2 + 0.5,
      pbW - 24
    );
    ctx.restore();
  }

  // 6. Banner dramático ao pousar: "PRÓXIMO DESAFIANTE: [NOME] - [PAÍS]"
  if (transition.landed && currentOpp) {
    const bannerAlpha = Math.min(
      1,
      (transition.elapsed - transition.flightDuration) * 5.5
    );
    ctx.save();
    ctx.globalAlpha = bannerAlpha;

    const bannerW = Math.min(620, boxW - 32);
    const bannerH = 74;
    const bannerX = boxX + (boxW - bannerW) / 2;
    const bannerY = boxY + boxH - bannerH - 14;

    ctx.fillStyle = 'rgba(9, 14, 24, 0.94)';
    ctx.strokeStyle = currentOpp.isFinalBoss ? '#ef4444' : '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 10);
    ctx.fill();
    ctx.stroke();

    const oppBannerImg = assets.getHeadSelect(currentOpp.fighter.id);
    drawCircularPortrait(
      ctx,
      bannerX + 40,
      bannerY + bannerH / 2,
      24,
      oppBannerImg,
      currentOpp.fighter,
      -1,
      currentOpp.isFinalBoss ? '#ef4444' : '#ffd166'
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = currentOpp.isFinalBoss ? '#fca5a5' : '#7dd3fc';
    ctx.fillText(
      currentOpp.isFinalBoss ? '★ CHEFE FINAL · GRAND MASTER ★' : 'PRÓXIMO DESAFIANTE',
      bannerX + 78,
      bannerY + 22
    );

    ctx.font = '900 19px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(
      `${currentOpp.fighter.name.toUpperCase()} - ${currentOpp.countryName.toUpperCase()}`,
      bannerX + 78,
      bannerY + 48,
      bannerW - 96
    );
    ctx.restore();
  }

  ctx.restore();

  // Rodapé com instruções
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'ESPAÇO / ENTER / GAMEPAD: PULAR ANIMAÇÃO  ·  ESC: MENU PRINCIPAL  ·  M: SOM',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 14
  );

  ctx.restore();
}

// ============================================================================
// MODO HISTÓRIA — TELA ARCADE "CONTINUE?" (CONTAGEM 9..0) E "GAME OVER"
// ============================================================================
export function renderStoryContinueScreen(
  ctx: CanvasRenderingContext2D,
  story: StoryState,
  continueState: StoryContinueState,
  assets: AssetManager,
  options: RenderOptions
): void {
  const currentOpp = getCurrentStoryOpponent(story);

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Fundo arcade dramático escuro avermelhado
  const bg = ctx.createRadialGradient(
    WORLD_WIDTH / 2,
    WORLD_HEIGHT * 0.45,
    40,
    WORLD_WIDTH / 2,
    WORLD_HEIGHT * 0.5,
    WORLD_WIDTH * 0.72
  );
  bg.addColorStop(0, continueState.gameOver ? '#2c0b12' : '#24101c');
  bg.addColorStop(1, '#07090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Moldura externa
  ctx.strokeStyle = continueState.gameOver ? '#ef4444' : '#f59e0b';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36);

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 30, 36);

  ctx.textAlign = 'center';

  if (continueState.gameOver) {
    // Tela GAME OVER
    const pulse = 1 + Math.sin(continueState.animTime * 6) * 0.04;
    ctx.save();
    ctx.translate(WORLD_WIDTH / 2, 168);
    ctx.scale(pulse, pulse);
    ctx.font = '900 72px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#090e14';
    ctx.strokeText('GAME OVER', 0, 0);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('GAME OVER', 0, 0);
    ctx.restore();

    const loseRes = assets.getHeadLose(story.playerFighter.id);
    drawPostFightPortrait(
      ctx,
      loseRes.img,
      story.playerFighter,
      WORLD_WIDTH / 2 - 76,
      230,
      152,
      {
        borderColor: '#991b1b',
        bgTop: '#1f1215',
        bgBottom: '#0c080a',
        desaturate: loseRes.shouldDesaturate,
        stunned: true,
        facing: 1,
      }
    );

    ctx.font = '800 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(
      `${story.playerFighter.name.toUpperCase()} CAIU NO CAMINHO DA GLÓRIA`,
      WORLD_WIDTH / 2,
      416
    );

    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `VITÓRIAS: ${story.wins}  ·  PONTUAÇÃO: ${story.totalScore}  ·  CONTINUES: ${story.continuesUsed}`,
      WORLD_WIDTH / 2,
      448
    );

    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('Retornando ao Menu Inicial...', WORLD_WIDTH / 2, 504);

    ctx.restore();
    return;
  }

  // Cabeçalho "CONTINUE?"
  ctx.font = '900 50px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#090e14';
  ctx.strokeText('CONTINUE?', WORLD_WIDTH / 2, 74);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CONTINUE?', WORLD_WIDTH / 2, 74);

  if (currentOpp) {
    ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(
      `ESTÁGIO ${currentOpp.stageNumber} · ${currentOpp.countryName.toUpperCase()} (${currentOpp.fighter.name.toUpperCase()})`,
      WORLD_WIDTH / 2,
      114
    );
  }

  // Retrato headHit / headLose do jogador à esquerda
  const hitRes = assets.getHeadHit(story.playerFighter.id);
  const loseRes = assets.getHeadLose(story.playerFighter.id);
  const portraitImg = loseRes.img ?? hitRes.img;
  const portraitSize = 188;
  drawPostFightPortrait(
    ctx,
    portraitImg,
    story.playerFighter,
    158,
    158,
    portraitSize,
    {
      borderColor: '#ef4444',
      bgTop: '#241118',
      bgBottom: '#0d090d',
      desaturate: loseRes.img ? loseRes.shouldDesaturate : false,
      stunned: true,
      facing: 1,
    }
  );

  ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(story.playerFighter.name.toUpperCase(), 158 + portraitSize / 2, 368);

  // Contador gigante 9..0 à direita
  const digit = Math.max(0, Math.min(9, Math.floor(continueState.countdown)));
  const frac = continueState.countdown - Math.floor(continueState.countdown);
  const scale = 1 + Math.pow(frac, 2.5) * 0.32;

  ctx.save();
  ctx.translate(546, 256);
  ctx.scale(scale, scale);
  ctx.font = '900 156px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#090e14';
  ctx.strokeText(String(digit), 0, 0);
  ctx.fillStyle = digit <= 3 ? '#ef4444' : '#ffd166';
  ctx.fillText(String(digit), 0, 0);
  ctx.restore();

  // Botão piscante de Continue
  const blink = Math.sin(continueState.animTime * 8) > -0.25;
  const btnW = 460;
  const btnH = 48;
  const btnX = (WORLD_WIDTH - btnW) / 2;
  const btnY = 414;

  ctx.fillStyle = blink ? '#ffd166' : '#ca8a04';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('▶ APERTE ENTER / ESPAÇO PARA CONTINUAR', WORLD_WIDTH / 2, btnY + btnH / 2);

  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `CONTINUES USADOS: ${story.continuesUsed}  ·  ESC: DESISTIR (MENU PRINCIPAL)`,
    WORLD_WIDTH / 2,
    492
  );

  ctx.restore();
}

// ============================================================================
// MODO HISTÓRIA — TELA DE ZERAMENTO / CAMPEÃO MUNDIAL + CONFETES
// ============================================================================
const ENDING_CONFETTI_COLORS = [
  '#ffd166',
  '#ef4444',
  '#38bdf8',
  '#4ade80',
  '#f472b6',
  '#a78bfa',
  '#fb923c',
];

export function renderStoryEndingScreen(
  ctx: CanvasRenderingContext2D,
  story: StoryState,
  assets: AssetManager,
  options: RenderOptions
): void {
  const rank = getStoryRank(story);
  const t = story.animTime;

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Fundo celebratório dourado / azul-marinho
  const bg = ctx.createRadialGradient(
    WORLD_WIDTH / 2,
    180,
    50,
    WORLD_WIDTH / 2,
    WORLD_HEIGHT / 2,
    WORLD_WIDTH * 0.75
  );
  bg.addColorStop(0, '#1e2948');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#050811');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Moldura dourada
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, WORLD_WIDTH - 28, WORLD_HEIGHT - 28);

  // Cabeçalho
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 26, 30);

  ctx.textAlign = 'center';
  ctx.font = '900 34px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#090e14';
  ctx.strokeText('★ CAMPEÃO MUNDIAL! ★', WORLD_WIDTH / 2, 46);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('★ CAMPEÃO MUNDIAL! ★', WORLD_WIDTH / 2, 46);

  ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(
    `${story.playerFighter.name.toUpperCase()} CONQUISTOU TODOS OS PAÍSES DO CRAB BOXING!`,
    WORLD_WIDTH / 2,
    76
  );

  // LADO ESQUERDO: Retrato headWin gigante + Coroa dourada + Cinturão Mundial
  const leftCardX = 32;
  const leftCardY = 98;
  const leftCardW = 290;
  const leftCardH = 326;

  ctx.save();
  ctx.shadowColor = 'rgba(255, 209, 102, 0.38)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(leftCardX, leftCardY, leftCardW, leftCardH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const winImg = assets.getHeadWin(story.playerFighter.id);
  const portraitSize = 190;
  const portraitX = leftCardX + (leftCardW - portraitSize) / 2;
  const portraitY = leftCardY + 40;

  drawPostFightPortrait(ctx, winImg, story.playerFighter, portraitX, portraitY, portraitSize, {
    borderColor: '#ffd166',
    bgTop: '#1e293b',
    bgBottom: '#0b1220',
    facing: 1,
  });

  // Coroa dourada flutuando sobre o retrato
  const crownX = leftCardX + leftCardW / 2;
  const crownY = portraitY - 6 + Math.sin(t * 4) * 3;
  ctx.save();
  ctx.translate(crownX, crownY);
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, 8);
  ctx.lineTo(-30, -14);
  ctx.lineTo(-12, -2);
  ctx.lineTo(0, -20);
  ctx.lineTo(12, -2);
  ctx.lineTo(30, -14);
  ctx.lineTo(26, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Joias da coroa
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-15, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(15, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nome + Cinturão Mundial
  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(story.playerFighter.name.toUpperCase(), crownX, portraitY + portraitSize + 24);

  // Faixa de Cinturão Mundial
  const beltW = 244;
  const beltH = 34;
  const beltX = crownX - beltW / 2;
  const beltY = portraitY + portraitSize + 44;
  const beltGrad = ctx.createLinearGradient(beltX, beltY, beltX + beltW, beltY);
  beltGrad.addColorStop(0, '#92400e');
  beltGrad.addColorStop(0.25, '#f59e0b');
  beltGrad.addColorStop(0.5, '#fef08a');
  beltGrad.addColorStop(0.75, '#f59e0b');
  beltGrad.addColorStop(1, '#92400e');
  ctx.fillStyle = beltGrad;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(beltX, beltY, beltW, beltH, 17);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#1e1b08';
  ctx.fillText('★ CINTURÃO MUNDIAL ★', crownX, beltY + beltH / 2 + 0.5);

  // LADO DIREITO SUPERIOR: Mapa-Múndi com todos os países conquistados
  const mapCardX = 338;
  const mapCardY = 98;
  const mapCardW = 430;
  const mapCardH = 224;

  ctx.fillStyle = '#091524';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mapCardX, mapCardY, mapCardW, mapCardH, 10);
  ctx.fill();
  ctx.stroke();

  const worldMapImg = assets.getWorldMap();
  const mPad = 4;
  const mbX = mapCardX + mPad;
  const mbY = mapCardY + mPad;
  const mbW = mapCardW - mPad * 2;
  const mbH = mapCardH - mPad * 2;

  let mdX = mbX;
  let mdY = mbY;
  let mdW = mbW;
  let mdH = mbH;
  if (worldMapImg && worldMapImg.naturalWidth > 0 && worldMapImg.naturalHeight > 0) {
    const imgRatio = worldMapImg.naturalWidth / worldMapImg.naturalHeight;
    const boxRatio = mbW / mbH;
    if (imgRatio > boxRatio) {
      mdW = mbW;
      mdH = mbW / imgRatio;
      mdY = mbY + (mbH - mdH) / 2;
    } else {
      mdH = mbH;
      mdW = mbH * imgRatio;
      mdX = mbX + (mbW - mdW) / 2;
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mbX, mbY, mbW, mbH, 7);
  ctx.clip();
  if (worldMapImg) {
    ctx.drawImage(worldMapImg, mdX, mdY, mdW, mdH);
  } else {
    drawFallbackVectorWorldMap(ctx, mdX, mdY, mdW, mdH, story);
  }

  // Rota dourada conectando todos os países conquistados
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(
    mdX + story.playerOriginCoords.x * mdW,
    mdY + story.playerOriginCoords.y * mdH
  );
  for (const opp of story.opponents) {
    ctx.lineTo(mdX + opp.mapCoords.x * mdW, mdY + opp.mapCoords.y * mdH);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Estrelas douradas de conquista em todos os países
  for (const opp of story.opponents) {
    const px = mdX + opp.mapCoords.x * mdW;
    const py = mdY + opp.mapCoords.y * mdH;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.font = '900 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillText('★', px, py + 0.5);
  }
  ctx.restore();

  // LADO DIREITO INFERIOR: Estatísticas da Campanha + Rank
  const statsY = 334;
  const statsH = 90;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mapCardX, statsY, mapCardW, statsH, 10);
  ctx.fill();
  ctx.stroke();

  const metrics: Array<{ label: string; value: string; color: string }> = [
    { label: 'PONTOS', value: String(story.totalScore), color: '#ffd166' },
    { label: 'VITÓRIAS', value: String(story.wins), color: '#4ade80' },
    { label: 'KOs', value: String(story.kos), color: '#38bdf8' },
    { label: 'CONTINUES', value: String(story.continuesUsed), color: '#fb923c' },
  ];
  const colW = (mapCardW - 92) / metrics.length;
  for (let i = 0; i < metrics.length; i++) {
    const cx = mapCardX + 10 + colW * i + colW / 2;
    ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(metrics[i].label, cx, statsY + 24);

    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = metrics[i].color;
    ctx.fillText(metrics[i].value, cx, statsY + 54);
  }

  // Selo de Rank (S / A / B / C)
  const rankX = mapCardX + mapCardW - 44;
  const rankY = statsY + statsH / 2;
  ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(rankX, rankY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('RANK', rankX, rankY - 14);
  ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(rank.grade, rankX, rankY + 8);

  // Título do Rank + Botão de retorno
  ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(rank.title, WORLD_WIDTH / 2, 448);

  const btnW = 360;
  const btnH = 42;
  const btnX = (WORLD_WIDTH - btnW) / 2;
  const btnY = 468;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 9);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 14.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('▶ VOLTAR AO MENU PRINCIPAL (ENTER)', WORLD_WIDTH / 2, btnY + btnH / 2);

  // Chuva de confetes coloridos animados por toda a tela
  for (let i = 0; i < 64; i++) {
    const seed = i * 137.508;
    const speedY = 58 + (i % 7) * 14;
    const xBase = ((seed * 19.3) % WORLD_WIDTH);
    const x = (xBase + Math.sin(t * 2.2 + seed) * 28 + WORLD_WIDTH) % WORLD_WIDTH;
    const y = ((seed * 7.1 + t * speedY) % (WORLD_HEIGHT + 30)) - 15;
    const rot = t * (2.5 + (i % 5) * 0.7) + seed;
    const w = 6 + (i % 4) * 2;
    const h = 4 + (i % 3) * 1.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = ENDING_CONFETTI_COLORS[i % ENDING_CONFETTI_COLORS.length];
    ctx.globalAlpha = 0.88;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// MODO HISTÓRIA — FINAL REAL ("SALVADOR DO MUNDO" — APÓS DERROTAR JARARACA)
// ============================================================================
function drawRaisedVictoryGlove(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: -1 | 1,
  gloveColor: string,
  wristbandColor: string,
  t: number
): void {
  const bob = Math.sin(t * 5.2 + (side < 0 ? 0 : 0.7)) * 6;
  const tilt = side * (0.18 + Math.sin(t * 5.2 + (side < 0 ? 0 : 0.7)) * 0.08);

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(tilt);

  // Halo dourado atrás da luva erguida
  ctx.fillStyle = 'rgba(255, 215, 0, 0.22)';
  ctx.beginPath();
  ctx.arc(0, -14, 34, 0, Math.PI * 2);
  ctx.fill();

  // Munhequeira / punho
  ctx.fillStyle = wristbandColor;
  ctx.strokeStyle = '#1e1b08';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-14, 4, 28, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Luva de boxe erguida
  ctx.fillStyle = gloveColor;
  ctx.beginPath();
  ctx.roundRect(-21, -34, 42, 42, 16);
  ctx.fill();
  ctx.stroke();

  // Polegar lateral voltado para o retrato
  ctx.beginPath();
  ctx.ellipse(-side * 19, -12, 8, 13, side * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brilho especular na luva
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-6 * side, -22, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderStoryRealEndingScreen(
  ctx: CanvasRenderingContext2D,
  story: StoryState,
  assets: AssetManager,
  options: RenderOptions
): void {
  const t = story.animTime;
  const fighter = story.playerFighter;
  const defeatedBosses = getDefeatedUnderworldBossNames(story);
  const bossListText =
    defeatedBosses.length > 0 ? defeatedBosses.join(', ') : 'Jararaca';

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 1. Cenário celestial e dourado épico (contrastando com o Underworld)
  const bg = ctx.createRadialGradient(
    WORLD_WIDTH / 2,
    210,
    30,
    WORLD_WIDTH / 2,
    250,
    WORLD_WIDTH * 0.72
  );
  bg.addColorStop(0, '#fffbeb');
  bg.addColorStop(0.24, '#fde68a');
  bg.addColorStop(0.55, '#d97706');
  bg.addColorStop(0.82, '#1e3a8a');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Feixes de luz radiantes girando atrás do retrato central
  ctx.save();
  ctx.translate(WORLD_WIDTH / 2, 224);
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const a = (i * Math.PI * 2) / rayCount + t * 0.22;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 251, 235, 0.2)' : 'rgba(254, 240, 138, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, WORLD_WIDTH * 0.75, a, a + Math.PI / rayCount);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Moldura externa dourada ornamentada
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, WORLD_WIDTH - 24, WORLD_HEIGHT - 24);
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, WORLD_WIDTH - 36, WORLD_HEIGHT - 36);

  // Status de som
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#fecaca' : '#fef08a';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 28, 32);

  // 2. Banner principal e subtítulo épico
  ctx.textAlign = 'center';
  const bannerW = 510;
  const bannerH = 38;
  const bannerX = (WORLD_WIDTH - bannerW) / 2;
  const bannerY = 26;
  const bannerGrad = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY);
  bannerGrad.addColorStop(0, '#92400e');
  bannerGrad.addColorStop(0.25, '#f59e0b');
  bannerGrad.addColorStop(0.5, '#fef08a');
  bannerGrad.addColorStop(0.75, '#f59e0b');
  bannerGrad.addColorStop(1, '#92400e');
  ctx.fillStyle = bannerGrad;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(bannerX, bannerY, bannerW, bannerH, 19);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#1e1b08';
  ctx.fillText('★ FINAL REAL ALCANÇADO! ★', WORLD_WIDTH / 2, bannerY + bannerH / 2 + 1);

  ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#1e1b08';
  const subtitle = `${fighter.name.toUpperCase()} - O SALVADOR DO MUNDO!`;
  ctx.strokeText(subtitle, WORLD_WIDTH / 2, 86, WORLD_WIDTH - 64);
  ctx.fillStyle = '#fffbeb';
  ctx.fillText(subtitle, WORLD_WIDTH / 2, 86, WORLD_WIDTH - 64);

  // 3. Quadro Comemorativo Central + Coroa/Laurel + Luvas Erguidas em Vitória
  const frameSize = 186;
  const frameX = (WORLD_WIDTH - frameSize) / 2;
  const frameY = 128;

  // Luvas erguidas à esquerda e à direita do retrato
  drawRaisedVictoryGlove(
    ctx,
    frameX - 74,
    frameY + frameSize * 0.56,
    -1,
    fighter.visualStyle.gloveColor,
    fighter.visualStyle.wristbandColor,
    t
  );
  drawRaisedVictoryGlove(
    ctx,
    frameX + frameSize + 74,
    frameY + frameSize * 0.56,
    1,
    fighter.visualStyle.gloveColor,
    fighter.visualStyle.wristbandColor,
    t
  );

  // Moldura ornamentada dourada tipo retrato histórico/arcade
  ctx.save();
  ctx.shadowColor = 'rgba(255, 251, 235, 0.85)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(frameX - 10, frameY - 10, frameSize + 20, frameSize + 20, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Ornamentos nos 4 cantos da moldura
  const corners: Array<[number, number]> = [
    [frameX - 8, frameY - 8],
    [frameX + frameSize + 8, frameY - 8],
    [frameX - 8, frameY + frameSize + 8],
    [frameX + frameSize + 8, frameY + frameSize + 8],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Retrato headWin do personagem escolhido
  const winImg = assets.getHeadWin(fighter.id);
  drawPostFightPortrait(ctx, winImg, fighter, frameX, frameY, frameSize, {
    borderColor: '#f59e0b',
    bgTop: '#1e293b',
    bgBottom: '#0f172a',
    facing: 1,
  });

  // Laurel dourado abraçando a base/laterais do quadro + Coroa no topo
  const crownX = WORLD_WIDTH / 2;
  const crownY = frameY - 16 + Math.sin(t * 4) * 3;
  ctx.save();
  ctx.translate(crownX, crownY);
  // Ramos de louro dourados ao lado da coroa
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(side * 28, 6, 18, side > 0 ? -Math.PI * 0.65 : Math.PI * 0.35, side > 0 ? Math.PI * 0.2 : Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-28, 10);
  ctx.lineTo(-34, -14);
  ctx.lineTo(-14, -2);
  ctx.lineTo(0, -22);
  ctx.lineTo(14, -2);
  ctx.lineTo(34, -14);
  ctx.lineTo(28, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(-16, 1, 2.6, 0, Math.PI * 2);
  ctx.arc(16, 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Texto comemorativo
  const msgBoxW = 708;
  const msgBoxH = 54;
  const msgBoxX = (WORLD_WIDTH - msgBoxW) / 2;
  const msgBoxY = 334;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(msgBoxX, msgBoxY, msgBoxW, msgBoxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#fef9c3';
  const lines = wrapCanvasText(
    ctx,
    'O Underworld foi selado e a paz voltou aos ringues! Você superou os desafios ocultos e entrou para a história!',
    msgBoxW - 32,
    2
  );
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], WORLD_WIDTH / 2, msgBoxY + 18 + i * 20);
  }

  // 5. Resumo da Campanha Secreta (Chefes Derrotados + Pontuação + KOs + Continues)
  const sumW = 708;
  const sumH = 74;
  const sumX = (WORLD_WIDTH - sumW) / 2;
  const sumY = 398;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(sumX, sumY, sumW, sumH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`CHEFES DERROTADOS: ${bossListText.toUpperCase()}`, WORLD_WIDTH / 2, sumY + 20, sumW - 24);

  const statsRow = [
    { label: 'PONTUAÇÃO TOTAL', value: String(story.totalScore), color: '#fef08a' },
    { label: 'KOs', value: String(story.kos), color: '#38bdf8' },
    { label: 'CONTINUES USADOS', value: String(story.continuesUsed), color: '#fb923c' },
  ];
  const statColW = sumW / statsRow.length;
  for (let i = 0; i < statsRow.length; i++) {
    const sx = sumX + statColW * i + statColW / 2;
    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(statsRow[i].label, sx, sumY + 41);

    ctx.font = '900 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = statsRow[i].color;
    ctx.fillText(statsRow[i].value, sx, sumY + 59);
  }

  // 6. Botão de retorno ao Menu Principal
  const btnW = 410;
  const btnH = 40;
  const btnX = (WORLD_WIDTH - btnW) / 2;
  const btnY = 486;
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 9);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#1e1b08';
  ctx.fillText('▶ VOLTAR AO MENU PRINCIPAL (ENTER / ESPAÇO)', WORLD_WIDTH / 2, btnY + btnH / 2 + 0.5);

  // 7. Partículas douradas e confetes subindo na tela
  for (let i = 0; i < 68; i++) {
    const seed = i * 113.7;
    const speedY = 42 + (i % 7) * 12;
    const xBase = (seed * 23.1) % WORLD_WIDTH;
    const x = (xBase + Math.sin(t * 2.1 + seed) * 24 + WORLD_WIDTH) % WORLD_WIDTH;
    // Movimento ascendente contínuo
    const rawY = (seed * 9.3 - t * speedY) % (WORLD_HEIGHT + 30);
    const y = rawY < -15 ? rawY + WORLD_HEIGHT + 30 : rawY;

    ctx.save();
    ctx.translate(x, y);
    if (i % 3 === 0) {
      // Partícula dourada brilhante
      const r = 2.5 + (i % 3) * 1.4;
      ctx.fillStyle = i % 6 === 0 ? '#fffbeb' : '#ffd166';
      ctx.globalAlpha = 0.55 + Math.sin(t * 6 + seed) * 0.35;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Confete festivo girando enquanto sobe
      ctx.rotate(t * (2.4 + (i % 4) * 0.6) + seed);
      ctx.fillStyle = ENDING_CONFETTI_COLORS[i % ENDING_CONFETTI_COLORS.length];
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-4, -2.5, 8, 5);
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// FERRAMENTA DE DEPURAÇÃO (APENAS EM DEV) — OVERLAY DE LEVEL WARP (F9)
// ============================================================================
export interface DevWarpMenuItem {
  id: 1 | 2 | 3 | 4 | 5;
  label: string;
}

export const DEV_WARP_ITEMS: readonly DevWarpMenuItem[] = [
  { id: 1, label: '[1] Warp: Underworld - El Primo (3 Chefes)' },
  { id: 2, label: '[2] Warp: Underworld - Imoraes (2 Chefes)' },
  { id: 3, label: '[3] Warp: Underworld - Jararaca (1 Chefe)' },
  { id: 4, label: '[4] Testar Tela de Final Real (Salvador)' },
  { id: 5, label: '[5] Testar Tela de Final Comum (Campeão)' },
];

export interface DevWarpOverlayLayout {
  panelX: number;
  panelY: number;
  panelW: number;
  panelH: number;
  rows: Array<{ id: 1 | 2 | 3 | 4 | 5; x: number; y: number; w: number; h: number }>;
}

export function getDevWarpOverlayLayout(): DevWarpOverlayLayout {
  const panelW = 342;
  const panelH = 210;
  const panelX = WORLD_WIDTH - panelW - 14;
  const panelY = 14;
  const rows = DEV_WARP_ITEMS.map((item, idx) => ({
    id: item.id,
    x: panelX + 10,
    y: panelY + 34 + idx * 29,
    w: panelW - 20,
    h: 25,
  }));
  return { panelX, panelY, panelW, panelH, rows };
}

export function renderDevWarpOverlay(ctx: CanvasRenderingContext2D): void {
  const layout = getDevWarpOverlayLayout();

  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(layout.panelX, layout.panelY, layout.panelW, layout.panelH, 9);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#4ade80';
  ctx.fillText('⚙ DEV WARP MENU', layout.panelX + 12, layout.panelY + 18);

  ctx.textAlign = 'right';
  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('F9: fechar', layout.panelX + layout.panelW - 12, layout.panelY + 18);

  for (let i = 0; i < layout.rows.length; i++) {
    const row = layout.rows[i];
    const item = DEV_WARP_ITEMS[i];

    ctx.fillStyle = 'rgba(30, 41, 59, 0.88)';
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(row.x, row.y, row.w, row.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = i < 3 ? '#fca5a5' : '#fef08a';
    ctx.fillText(item.label, row.x + 8, row.y + row.h / 2 + 0.5, row.w - 16);
  }

  ctx.textAlign = 'center';
  ctx.font = '700 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'Em luta: F10 = K.O. Instantâneo · F11 = Especial 100%',
    layout.panelX + layout.panelW / 2,
    layout.panelY + layout.panelH - 14
  );

  ctx.restore();
}

// ============================================================================
// MODO ROGUE-LITE — RESUMO DE PONTOS PÓS-LUTA, LOJA TEMPORÁRIA E LOJA PERMANENTE
// ============================================================================
export interface RogueliteUiRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RogueliteSummaryLayout {
  shopBtn: RogueliteUiRect;
  skipBtn: RogueliteUiRect;
}

export function getRogueliteSummaryLayout(): RogueliteSummaryLayout {
  const btnW = 290;
  const btnH = 48;
  const gap = 24;
  const startX = (WORLD_WIDTH - (btnW * 2 + gap)) / 2;
  const btnY = 462;
  return {
    shopBtn: { x: startX, y: btnY, w: btnW, h: btnH },
    skipBtn: { x: startX + btnW + gap, y: btnY, w: btnW, h: btnH },
  };
}

export function renderRogueliteSummaryScreen(
  ctx: CanvasRenderingContext2D,
  run: RogueliteActiveRun,
  breakdown: MatchPointsBreakdown,
  fighter: FighterProfile,
  selectedIndex: 0 | 1,
  assets: AssetManager,
  options: RenderOptions
): void {
  const completedStage = Math.max(1, run.currentStage - 1);
  const layout = getRogueliteSummaryLayout();

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a0f1d');
  bg.addColorStop(1, '#1a1030');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.strokeStyle = breakdown.isNemesisMatch ? '#ffd166' : '#a855f7';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, WORLD_WIDTH - 32, WORLD_HEIGHT - 32);

  // Cabeçalho
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 28, 34);

  const hudImg = assets.getHeadHud(fighter.id);
  drawCircularPortrait(ctx, 52, 48, 22, hudImg, fighter, 1, '#c084fc');

  ctx.textAlign = 'center';
  ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    `VITÓRIA NA FASE ${completedStage} DE ${ROGUELITE_TOTAL_STAGES}!`,
    WORLD_WIDTH / 2,
    46
  );

  ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#c084fc';
  ctx.fillText(
    `MODO ROGUE-LITE · SALDO DA RUN: ${run.runPoints} PTS`,
    WORLD_WIDTH / 2,
    74
  );

  // Cartão de detalhamento de pontos
  const cardX = 86;
  const cardY = 102;
  const cardW = WORLD_WIDTH - 172;
  const cardH = 336;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('RESUMO DE PONTOS GANHOS NA LUTA', WORLD_WIDTH / 2, cardY + 24);

  const rows: Array<{ label: string; value: string; color: string; highlight?: boolean }> = [
    { label: 'Vitória Base', value: `+${breakdown.baseWinPoints} pts`, color: '#e2e8f0' },
  ];
  if (breakdown.koBonus > 0) {
    rows.push({
      label: 'Bônus K.O. (100 pts no placar)',
      value: `+${breakdown.koBonus} pts`,
      color: '#4ade80',
    });
  }
  rows.push({
    label: 'Diferença de Placar',
    value: `+${breakdown.scoreDiffBonus} pts`,
    color: '#38bdf8',
  });
  if (breakdown.specialFinishBonus > 0) {
    rows.push({
      label: 'Finalizador com Golpe Especial',
      value: `+${breakdown.specialFinishBonus} pts`,
      color: '#c084fc',
    });
  }
  if (breakdown.isNemesisMatch && breakdown.nemesisBonus > 0) {
    rows.push({
      label: '⚡ RIVALIDADE / NÊMESIS DERROTADO!',
      value: `+${breakdown.nemesisBonus} pts`,
      color: '#ffd166',
      highlight: true,
    });
  }

  let ry = cardY + 60;
  for (const row of rows) {
    if (row.highlight) {
      ctx.save();
      const grad = ctx.createLinearGradient(cardX + 18, ry - 18, cardX + cardW - 18, ry + 18);
      grad.addColorStop(0, 'rgba(185, 28, 28, 0.42)');
      grad.addColorStop(0.5, 'rgba(234, 179, 8, 0.32)');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0.42)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cardX + 18, ry - 18, cardW - 36, 36, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.textAlign = 'left';
    ctx.font = row.highlight
      ? '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      : '700 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = row.highlight ? '#fef08a' : '#cbd5e1';
    ctx.fillText(row.label, cardX + 32, ry);

    ctx.textAlign = 'right';
    ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = row.color;
    ctx.fillText(row.value, cardX + cardW - 32, ry);

    ry += row.highlight ? 46 : 38;
  }

  // Linha divisória e Total
  const totalY = cardY + cardH - 44;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 24, totalY - 24);
  ctx.lineTo(cardX + cardW - 24, totalY - 24);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('TOTAL GANHO NESTA LUTA', cardX + 32, totalY);

  ctx.textAlign = 'right';
  ctx.font = '900 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`+${breakdown.totalPoints} PTS`, cardX + cardW - 32, totalY);

  // Botões: Ir para a Loja / Próxima Luta (Pular Loja)
  const btns: Array<{ rect: RogueliteUiRect; label: string; accent: string }> = [
    { rect: layout.shopBtn, label: '🛒 IR PARA A LOJA', accent: '#ffd166' },
    { rect: layout.skipBtn, label: '⚔ PRÓXIMA LUTA (PULAR LOJA)', accent: '#38bdf8' },
  ];
  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    const sel = selectedIndex === i;
    ctx.fillStyle = sel ? b.accent : 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = sel ? '#ffffff' : '#475569';
    ctx.lineWidth = sel ? 3 : 1.8;
    ctx.beginPath();
    ctx.roundRect(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = sel ? '#0f172a' : '#e2e8f0';
    ctx.fillText(sel ? `▸ ${b.label}` : b.label, b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2 + 0.5);
  }

  ctx.textAlign = 'center';
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    '← → / A D navegar · Espaço / Enter / Toque confirmar · M som',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 24
  );

  ctx.restore();
}

export interface RogueliteTempShopLayout {
  cards: Array<RogueliteUiRect & { upgradeId: string }>;
  rerollBtn: RogueliteUiRect | null;
  nextFightBtn: RogueliteUiRect;
}

export function getRogueliteTempShopLayout(
  offerIds: readonly string[],
  rerollUnlocked: boolean
): RogueliteTempShopLayout {
  const cols = 3;
  const cardW = 236;
  const cardH = 132;
  const gapX = 16;
  const gapY = 14;
  const totalGridW = cols * cardW + (cols - 1) * gapX;
  const startX = (WORLD_WIDTH - totalGridW) / 2;
  const startY = 122;

  const cards = offerIds.map((upgradeId, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      upgradeId,
      x: startX + col * (cardW + gapX),
      y: startY + row * (cardH + gapY),
      w: cardW,
      h: cardH,
    };
  });

  const footerY = 472;
  const btnH = 44;
  if (rerollUnlocked) {
    return {
      cards,
      rerollBtn: { x: 74, y: footerY, w: 300, h: btnH },
      nextFightBtn: { x: WORLD_WIDTH - 74 - 320, y: footerY, w: 320, h: btnH },
    };
  }
  return {
    cards,
    rerollBtn: null,
    nextFightBtn: { x: (WORLD_WIDTH - 360) / 2, y: footerY, w: 360, h: btnH },
  };
}

export function renderRogueliteTempShopScreen(
  ctx: CanvasRenderingContext2D,
  run: RogueliteActiveRun,
  profile: FighterRogueliteProfile,
  fighter: FighterProfile,
  selectedIndex: number,
  assets: AssetManager,
  options: RenderOptions
): void {
  const upgrades = profile.permanentUpgrades;
  const layout = getRogueliteTempShopLayout(run.currentShopOfferIds, upgrades.rerollUnlocked);
  const discountPct = Math.round(getShopDiscountRate(upgrades) * 100);

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#0a101d');
  bg.addColorStop(1, '#19132c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Barra superior
  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.fillRect(0, 0, WORLD_WIDTH, 60);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 60);
  ctx.lineTo(WORLD_WIDTH, 60);
  ctx.stroke();

  const hudImg = assets.getHeadHud(fighter.id);
  drawCircularPortrait(ctx, 34, 30, 19, hudImg, fighter, 1, '#c084fc');

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`LOJA TEMPORÁRIA · PRÓXIMA: FASE ${run.currentStage}/${ROGUELITE_TOTAL_STAGES}`, 64, 22);

  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    discountPct > 0 ? `Desconto Cartão Fidelidade: -${discountPct}%` : 'Compre buffs para esta run',
    64,
    42
  );

  // Saldo de runPoints na direita
  ctx.textAlign = 'right';
  ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${run.runPoints} PTS`, WORLD_WIDTH - 18, 24);

  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 18, 44);

  // Faixa de buffs já equipados nesta run
  const equippedEntries = Object.entries(run.tempUpgrades).filter(([, qty]) => qty > 0);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(24, 70, WORLD_WIDTH - 48, 38, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('BUFFS ATIVOS:', 36, 89);

  if (equippedEntries.length === 0) {
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('Nenhum buff equipado ainda nesta run.', 140, 89);
  } else {
    let bx = 136;
    for (const [id, qty] of equippedEntries) {
      const def = getTempUpgradeDef(id);
      if (!def) continue;
      const chip = `${def.icon}×${qty}`;
      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.strokeStyle = def.isRiskReward ? '#f97316' : '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, 77, 54, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(chip, bx + 27, 89.5);
      bx += 60;
      if (bx > WORLD_WIDTH - 80) break;
    }
  }

  // Cards de melhorias temporárias disponíveis (3 a 6 slots)
  if (layout.cards.length === 0) {
    ctx.textAlign = 'center';
    ctx.font = '800 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Todos os itens desta vitrine foram comprados!', WORLD_WIDTH / 2, 260);
  }

  for (let i = 0; i < layout.cards.length; i++) {
    const card = layout.cards[i];
    const def = getTempUpgradeDef(card.upgradeId);
    if (!def) continue;

    const cost = getEffectiveTempUpgradeCost(def, upgrades);
    const canAfford = run.runPoints >= cost;
    const stacks = run.tempUpgrades[def.id] ?? 0;
    const selected = selectedIndex === i;

    ctx.save();
    ctx.fillStyle = selected ? '#1e293b' : 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = selected
      ? '#ffd166'
      : def.isRiskReward
        ? '#f97316'
        : canAfford
          ? '#38bdf8'
          : '#334155';
    ctx.lineWidth = selected ? 3 : 1.8;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 10);
    ctx.fill();
    ctx.stroke();

    // Ícone e título
    ctx.textAlign = 'left';
    ctx.font = '900 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.icon, card.x + 12, card.y + 26);

    ctx.font = '900 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = def.isRiskReward ? '#fdba74' : '#f8fafc';
    ctx.fillText(def.name, card.x + 44, card.y + 22, card.w - 56);

    ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Stacks: ${stacks}/${def.maxStacks}`, card.x + 44, card.y + 39);

    // Descrição em até 2 linhas
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#cbd5e1';
    const descLines = wrapCanvasText(ctx, def.description, card.w - 24, 2);
    for (let li = 0; li < descLines.length; li++) {
      ctx.fillText(descLines[li], card.x + 12, card.y + 66 + li * 16);
    }

    // Faixa de preço
    const priceY = card.y + card.h - 24;
    ctx.fillStyle = canAfford ? 'rgba(22, 163, 74, 0.25)' : 'rgba(127, 29, 29, 0.35)';
    ctx.strokeStyle = canAfford ? '#4ade80' : '#ef4444';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(card.x + 12, priceY - 12, card.w - 24, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = canAfford ? '#86efac' : '#fca5a5';
    ctx.fillText(
      canAfford ? `COMPRAR · ${cost} PTS` : `SALDO INSUFICIENTE (${cost} PTS)`,
      card.x + card.w / 2,
      priceY + 0.5
    );
    ctx.restore();
  }

  // Botões inferiores: Reroll (se liberado) + Próxima Luta
  const rerollIdx = layout.cards.length;
  const nextIdx = layout.rerollBtn ? layout.cards.length + 1 : layout.cards.length;

  if (layout.rerollBtn) {
    const rSel = selectedIndex === rerollIdx;
    const canReroll = run.runPoints >= DEFAULT_REROLL_COST;
    ctx.fillStyle = rSel ? '#c084fc' : 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = rSel ? '#ffffff' : canReroll ? '#a855f7' : '#475569';
    ctx.lineWidth = rSel ? 3 : 1.8;
    ctx.beginPath();
    ctx.roundRect(layout.rerollBtn.x, layout.rerollBtn.y, layout.rerollBtn.w, layout.rerollBtn.h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = rSel ? '#0f172a' : canReroll ? '#e9d5ff' : '#64748b';
    ctx.fillText(
      `🎲 SORTEAR NOVOS ITENS (${DEFAULT_REROLL_COST} PTS)`,
      layout.rerollBtn.x + layout.rerollBtn.w / 2,
      layout.rerollBtn.y + layout.rerollBtn.h / 2 + 0.5
    );
  }

  const nSel = selectedIndex === nextIdx;
  ctx.fillStyle = nSel ? '#4ade80' : 'rgba(15, 23, 42, 0.94)';
  ctx.strokeStyle = nSel ? '#ffffff' : '#22c55e';
  ctx.lineWidth = nSel ? 3 : 1.8;
  ctx.beginPath();
  ctx.roundRect(
    layout.nextFightBtn.x,
    layout.nextFightBtn.y,
    layout.nextFightBtn.w,
    layout.nextFightBtn.h,
    9
  );
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = nSel ? '#052e16' : '#86efac';
  ctx.fillText(
    `⚔ PRÓXIMA LUTA · FASE ${run.currentStage}/${ROGUELITE_TOTAL_STAGES}`,
    layout.nextFightBtn.x + layout.nextFightBtn.w / 2,
    layout.nextFightBtn.y + layout.nextFightBtn.h / 2 + 0.5
  );

  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'Setas / WASD navegar · Espaço / Enter / Toque comprar · Esc abandonar run',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 18
  );

  ctx.restore();
}

export interface RogueliteEndRunSummary {
  completedRun: boolean;
  stagesCleared: number;
  nemesisDefeated: number;
  creditsEarned: number;
}

export interface RoguelitePermShopLayout {
  cards: Array<RogueliteUiRect & { key: PermanentUpgradeKey; isLegendary: boolean }>;
  startRunBtn: RogueliteUiRect;
  backBtn: RogueliteUiRect;
}

export function getRoguelitePermShopLayout(hasRunSummary: boolean): RoguelitePermShopLayout {
  const topStart = hasRunSummary ? 124 : 78;
  const colW = 368;
  const cardH = 74;
  const gapX = 16;
  const gapY = 10;
  const startX = (WORLD_WIDTH - (colW * 2 + gapX)) / 2;

  const cards: Array<RogueliteUiRect & { key: PermanentUpgradeKey; isLegendary: boolean }> = [];
  const regularUpgrades = PERMANENT_UPGRADES.filter((u) => u.key !== 'secondSpecialUnlocked');
  const legendary = PERMANENT_UPGRADES.find((u) => u.key === 'secondSpecialUnlocked');

  for (let i = 0; i < regularUpgrades.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    cards.push({
      key: regularUpgrades[i].key,
      isLegendary: false,
      x: startX + col * (colW + gapX),
      y: topStart + row * (cardH + gapY),
      w: colW,
      h: cardH,
    });
  }

  if (legendary) {
    const legY = topStart + 3 * (cardH + gapY) + 4;
    cards.push({
      key: legendary.key,
      isLegendary: true,
      x: startX,
      y: legY,
      w: colW * 2 + gapX,
      h: 72,
    });
  }

  const footerY = 480;
  return {
    cards,
    startRunBtn: { x: 84, y: footerY, w: 300, h: 42 },
    backBtn: { x: WORLD_WIDTH - 84 - 300, y: footerY, w: 300, h: 42 },
  };
}

export function renderRoguelitePermShopScreen(
  ctx: CanvasRenderingContext2D,
  profile: FighterRogueliteProfile,
  fighter: FighterProfile,
  selectedIndex: number,
  runSummary: RogueliteEndRunSummary | null,
  assets: AssetManager,
  options: RenderOptions
): void {
  const layout = getRoguelitePermShopLayout(Boolean(runSummary));

  ctx.save();
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  bg.addColorStop(0, '#090d18');
  bg.addColorStop(1, '#1b102c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Barra superior
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(0, 0, WORLD_WIDTH, 58);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.lineTo(WORLD_WIDTH, 58);
  ctx.stroke();

  const hudImg = assets.getHeadHud(fighter.id);
  drawCircularPortrait(ctx, 34, 29, 19, hudImg, fighter, 1, '#ffd166');

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 15px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`LOJA PERMANENTE · ${fighter.name.toUpperCase()}`, 64, 21);

  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `Melhor Fase: ${profile.bestStage}/${ROGUELITE_TOTAL_STAGES} · Runs Zeradas: ${profile.runsCompleted}`,
    64,
    41
  );

  ctx.textAlign = 'right';
  ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`💰 ${profile.permanentCredits}`, WORLD_WIDTH - 18, 22);

  ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = options.muted ? '#f87171' : '#4ade80';
  ctx.fillText(`SOM: ${options.muted ? 'OFF' : 'ON'} (M)`, WORLD_WIDTH - 18, 42);

  // Banner de resumo ao fim de uma run (se houver)
  if (runSummary) {
    const bx = 24;
    const by = 66;
    const bw = WORLD_WIDTH - 48;
    const bh = 48;
    ctx.fillStyle = runSummary.completedRun
      ? 'rgba(20, 83, 45, 0.65)'
      : 'rgba(127, 29, 29, 0.55)';
    ctx.strokeStyle = runSummary.completedRun ? '#4ade80' : '#f97316';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = runSummary.completedRun ? '#86efac' : '#ffd166';
    ctx.fillText(
      runSummary.completedRun ? '★ RUN ROGUE-LITE ZERADA! ★' : 'FIM DA RUN ROGUE-LITE',
      WORLD_WIDTH / 2,
      by + 16
    );

    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(
      `Fases vencidas: ${runSummary.stagesCleared}/${ROGUELITE_TOTAL_STAGES}  ·  ⚡ Nêmesis derrotados: ${runSummary.nemesisDefeated}  ·  💰 +${runSummary.creditsEarned} créditos permanentes`,
      WORLD_WIDTH / 2,
      by + 34
    );
  }

  // Cards dos 7 upgrades permanentes (com Segundo Especial em moldura dourada destacada)
  for (let i = 0; i < layout.cards.length; i++) {
    const card = layout.cards[i];
    const def = PERMANENT_UPGRADES.find((u) => u.key === card.key);
    if (!def) continue;

    const lvl = getPermanentUpgradeLevel(profile.permanentUpgrades, def.key);
    const nextCost = getPermanentUpgradeNextCost(profile.permanentUpgrades, def.key);
    const isMax = nextCost === null;
    const canAfford = nextCost !== null && profile.permanentCredits >= nextCost;
    const selected = selectedIndex === i;

    ctx.save();
    if (card.isLegendary) {
      const grad = ctx.createLinearGradient(card.x, card.y, card.x + card.w, card.y);
      grad.addColorStop(0, selected ? '#422006' : '#271707');
      grad.addColorStop(0.5, selected ? '#713f12' : '#3b2109');
      grad.addColorStop(1, selected ? '#422006' : '#271707');
      ctx.fillStyle = grad;
      ctx.strokeStyle = selected ? '#ffffff' : '#ffd166';
      ctx.lineWidth = selected ? 3.5 : 2.6;
    } else {
      ctx.fillStyle = selected ? '#1e293b' : 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = selected ? '#ffd166' : isMax ? '#4ade80' : '#334155';
      ctx.lineWidth = selected ? 2.8 : 1.6;
    }
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.icon, card.x + 12, card.y + card.h / 2 - 2);

    ctx.font = '900 12.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = card.isLegendary ? '#fef08a' : '#f8fafc';
    ctx.fillText(def.name, card.x + 42, card.y + 20, card.w - 155);

    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = card.isLegendary ? '#fde68a' : '#94a3b8';
    ctx.fillText(def.description, card.x + 42, card.y + 40, card.w - 155);

    // Pips de nível
    const pipStartX = card.x + 42;
    const pipY = card.y + card.h - 14;
    for (let p = 0; p < def.maxLevel; p++) {
      ctx.fillStyle = p < lvl ? '#ffd166' : '#334155';
      ctx.beginPath();
      ctx.arc(pipStartX + p * 14, pipY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Etiqueta de custo / nível máximo na direita
    const pillW = 104;
    const pillH = 30;
    const pillX = card.x + card.w - pillW - 10;
    const pillY = card.y + (card.h - pillH) / 2;
    ctx.fillStyle = isMax
      ? 'rgba(22, 163, 74, 0.28)'
      : canAfford
        ? 'rgba(234, 179, 8, 0.28)'
        : 'rgba(127, 29, 29, 0.32)';
    ctx.strokeStyle = isMax ? '#4ade80' : canAfford ? '#ffd166' : '#ef4444';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = isMax ? '#86efac' : canAfford ? '#fef08a' : '#fca5a5';
    ctx.fillText(
      isMax ? '✓ MÁXIMO' : `💰 ${nextCost}`,
      pillX + pillW / 2,
      pillY + pillH / 2 + 0.5
    );
    ctx.restore();
  }

  // Botões inferiores: Iniciar Nova Run / Voltar
  const startIdx = layout.cards.length;
  const backIdx = layout.cards.length + 1;
  const footerBtns = [
    { rect: layout.startRunBtn, idx: startIdx, label: '▶ INICIAR NOVA RUN', accent: '#4ade80' },
    { rect: layout.backBtn, idx: backIdx, label: '◀ VOLTAR À SELEÇÃO', accent: '#38bdf8' },
  ];

  for (const fb of footerBtns) {
    const sel = selectedIndex === fb.idx;
    ctx.fillStyle = sel ? fb.accent : 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = sel ? '#ffffff' : '#475569';
    ctx.lineWidth = sel ? 3 : 1.8;
    ctx.beginPath();
    ctx.roundRect(fb.rect.x, fb.rect.y, fb.rect.w, fb.rect.h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 13.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = sel ? '#0f172a' : '#e2e8f0';
    ctx.fillText(fb.label, fb.rect.x + fb.rect.w / 2, fb.rect.y + fb.rect.h / 2 + 0.5);
  }

  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    'Setas / WASD navegar · Espaço / Enter / Toque comprar · Esc voltar',
    WORLD_WIDTH / 2,
    WORLD_HEIGHT - 16
  );

  ctx.restore();
}
