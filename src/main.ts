import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  CPU_DIFFICULTIES,
  computeCpuInput,
  createCpuController,
  type CpuControllerState,
  type CpuDifficulty,
} from './ai';
import { AssetManager } from './assets';
import { ArcadeAudio } from './audio';
import { DEFAULT_CHANGELOG, loadChangelog, type ChangelogData } from './changelog';
import {
  KonamiCodeDetector,
  TouchController,
  type VirtualControlsFrameInput,
} from './input';
import {
  buildLanJoinDeepLink,
  generateQrCanvas,
  registerLanDeepLinkListener,
  scanLanQrCode,
} from './qr';
import {
  LanSession,
  TournamentLanSession,
  fetchServerInfo,
  type LanRole,
  type NetMessage,
  type TournamentNetMessage,
} from './net';
import {
  getMatchupLoseQuote,
  getMatchupWinQuote,
  hasNemesisWinQuote,
  isValidNemesisReactions,
  type NemesisIntroReaction,
} from './nemesis';
import {
  DEFAULT_FIGHTER_PROFILES,
  DEFAULT_SPECIAL_CONFIG,
  DEFAULT_WIN_QUOTES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  cancelSpecial,
  createInitialGameState,
  getPlayableFighters,
  stepGame,
  type FighterInput,
  type FighterProfile,
  type GameState,
  type PostFightMode,
  type PostFightState,
} from './physics';
import {
  CHANGELOG_MODAL_CLOSE_BTN,
  CHANGELOG_MODAL_RECT,
  LAN_LOBBY_CHOOSE_RECTS,
  MAIN_MENU_CHANGELOG_BTN,
  PAUSE_MENU_BUTTONS,
  SELECT_CAROUSEL_LAYOUT,
  SELECT_PI_BACKDOOR_RECT,
  TOURNAMENT_CAROUSEL_LAYOUT,
  computeCarouselTargetForIndex,
  getCarouselMaxScroll,
  getDevWarpOverlayLayout,
  getMainMenuButtonRects,
  getPostFightButtonRects,
  getRoguelitePermShopLayout,
  getRogueliteSelectButtonRects,
  getRogueliteSummaryLayout,
  getRogueliteTempShopLayout,
  getSelectRosterRects,
  getStoryWorldMapRect,
  getTournamentRosterRects,
  renderDevWarpOverlay,
  renderGame,
  renderLanLobby,
  renderMainMenu,
  renderPostFightScreen,
  renderRoguelitePermShopScreen,
  renderRogueliteSummaryScreen,
  renderRogueliteTempShopScreen,
  renderSelectScreen,
  renderStoryContinueScreen,
  renderStoryEndingScreen,
  renderStoryRealEndingScreen,
  renderStoryWorldMap,
  renderTournamentBracket,
  renderTournamentPodium,
  renderTournamentSetup,
  renderTournamentVs,
  type GameMode,
  type LanLobbyState,
  type MainMenuState,
  type RogueliteEndRunSummary,
  type SelectScreenState,
} from './renderer';
import {
  ROGUELITE_TOTAL_STAGES,
  applyRogueliteMatchModifiers,
  buyPermanentUpgrade,
  buyTempUpgrade,
  createActiveRun,
  createRogueliteCpuController,
  finalizeRogueliteRun,
  getCurrentRogueliteOpponent,
  getRogueliteStageConfig,
  recordRogueliteVictory,
  rerollShop,
  type MatchPointsBreakdown,
  type RogueliteActiveRun,
} from './roguelite';
import {
  loadFighterRogueliteProfile,
  type FighterRogueliteProfile,
} from './storage';
import {
  createEndingPreviewStoryState,
  createStoryContinueState,
  createStoryCpuController,
  createStoryMapTransition,
  createStoryState,
  createUnderworldWarpStoryState,
  getCurrentStoryOpponent,
  recordStoryContinue,
  recordStoryVictory,
  type StoryContinueState,
  type StoryMapTransitionState,
  type StoryState,
} from './story';
import {
  createTournamentState,
  findMatchById,
  getDisplayMatchNumber,
  isGrandFinalMatch,
  recordTournamentMatchResult,
  resizeTournamentSlots,
  resolveMatchFighterProfiles,
  startTournamentBracket,
  type TournamentMode,
  type TournamentState,
} from './tournament';

interface GamepadSnapshot {
  moveX: number;
  moveY: number;
  confirmPressed: boolean;
  confirmHeld: boolean;
  specialPressed: boolean;
  cancelPressed: boolean;
  startPressed: boolean;
  upEdge: boolean;
  downEdge: boolean;
  leftEdge: boolean;
  rightEdge: boolean;
  shoulderLeftEdge: boolean;
  shoulderRightEdge: boolean;
}

class GamepadPoller {
  private prevState = new Map<
    number,
    {
      up: boolean;
      down: boolean;
      left: boolean;
      right: boolean;
      confirm: boolean;
      special: boolean;
      cancel: boolean;
      start: boolean;
      shoulderLeft: boolean;
      shoulderRight: boolean;
    }
  >();

  public getConnectedPads(): Gamepad[] {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return [];
    }
    const raw = navigator.getGamepads();
    const active: Gamepad[] = [];
    for (const pad of raw) {
      if (pad && pad.connected) {
        active.push(pad);
      }
    }
    return active;
  }

  public readSlot(slotIndex: 0 | 1): GamepadSnapshot {
    const empty: GamepadSnapshot = {
      moveX: 0,
      moveY: 0,
      confirmPressed: false,
      confirmHeld: false,
      specialPressed: false,
      cancelPressed: false,
      startPressed: false,
      upEdge: false,
      downEdge: false,
      leftEdge: false,
      rightEdge: false,
      shoulderLeftEdge: false,
      shoulderRightEdge: false,
    };

    const activePads = this.getConnectedPads();
    const pad = activePads[slotIndex];
    if (!pad) {
      return empty;
    }

    const deadzone = 0.45;
    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;

    const left = axX < -deadzone || Boolean(pad.buttons[14]?.pressed);
    const right = axX > deadzone || Boolean(pad.buttons[15]?.pressed);
    const up = axY < -deadzone || Boolean(pad.buttons[12]?.pressed);
    const down = axY > deadzone || Boolean(pad.buttons[13]?.pressed);

    // A / X para soco normal e confirmar; Y (Triângulo, idx 3) ou R1/RB (idx 5) para Especial
    const confirm = Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed);
    const special = Boolean(pad.buttons[3]?.pressed || pad.buttons[5]?.pressed);
    const cancel = Boolean(pad.buttons[1]?.pressed);
    const start = Boolean(pad.buttons[9]?.pressed);
    const shoulderLeft = Boolean(pad.buttons[4]?.pressed);
    const shoulderRight = Boolean(pad.buttons[5]?.pressed);

    const prev = this.prevState.get(slotIndex) ?? {
      up: false,
      down: false,
      left: false,
      right: false,
      confirm: false,
      special: false,
      cancel: false,
      start: false,
      shoulderLeft: false,
      shoulderRight: false,
    };

    this.prevState.set(slotIndex, {
      up,
      down,
      left,
      right,
      confirm,
      special,
      cancel,
      start,
      shoulderLeft,
      shoulderRight,
    });

    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0),
      confirmPressed: confirm && !prev.confirm,
      confirmHeld: confirm,
      specialPressed: special && !prev.special,
      cancelPressed: cancel && !prev.cancel,
      startPressed: start && !prev.start,
      upEdge: up && !prev.up,
      downEdge: down && !prev.down,
      leftEdge: left && !prev.left,
      rightEdge: right && !prev.right,
      shoulderLeftEdge: shoulderLeft && !prev.shoulderLeft,
      shoulderRightEdge: shoulderRight && !prev.shoulderRight,
    };
  }
}

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const P1_PUNCH_CODES = new Set(['Space', 'KeyF']);
const P2_PUNCH_CODES = new Set(['Enter', 'NumpadEnter', 'KeyL']);
const P1_SPECIAL_CODES = new Set(['KeyE', 'ShiftLeft']);
const P2_SPECIAL_CODES = new Set(['KeyK', 'ShiftRight']);
const HOLD_FOR_SPECIAL_SECONDS = 0.35;
const MENU_ITEM_COUNT = 6;

/**
 * Trava estrita de depuração: ativa APENAS em desenvolvimento (vite dev).
 * No build de produção (vite build / binário Go), import.meta.env.DEV é substituído
 * estaticamente por false, mantendo todos os menus e atalhos invisíveis e inativos.
 */
const IS_DEV_DEBUG =
  import.meta.env.DEV === true &&
  (typeof window === 'undefined' ||
    new URLSearchParams(window.location.search).get('debug') !== '0');
const TOURNAMENT_SUBMODES: readonly TournamentMode[] = ['local', 'lan_host', 'lan_client'];

const VALID_ARM_TYPES = new Set(['sleeve', 'muscular', 'hairy', 'classic', 'classic_monochrome']);
const VALID_HEAD_PLACEHOLDERS = new Set(['mustache', 'headband', 'wild_beard', 'classic']);

function isOptionalString(val: unknown): boolean {
  return val === undefined || typeof val === 'string';
}

function isOptionalStringArray(val: unknown): boolean {
  return val === undefined || (Array.isArray(val) && val.every((item) => typeof item === 'string'));
}

function isOptionalMapCoords(v: unknown): boolean {
  if (v === undefined) return true;
  if (!v || typeof v !== 'object') return false;
  const obj = v as Record<string, unknown>;
  return typeof obj.x === 'number' && typeof obj.y === 'number';
}

function isOptionalBoolean(v: unknown): boolean {
  return v === undefined || typeof v === 'boolean';
}

function isValidFighterProfile(raw: unknown): raw is FighterProfile {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  const vs = obj.visualStyle as Record<string, unknown> | undefined;
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    isOptionalString(obj.tagline) &&
    isOptionalBoolean(obj.secret) &&
    isOptionalString(obj.nemesisId) &&
    isOptionalStringArray(obj.nemesisWinQuotes) &&
    isValidNemesisReactions(obj.nemesisReactions) &&
    isOptionalBoolean(obj.konamiUnlock) &&
    isOptionalBoolean(obj.piBackdoorUnlock) &&
    isOptionalBoolean(obj.unlockable) &&
    isOptionalString(obj.countryName) &&
    isOptionalMapCoords(obj.mapCoords) &&
    isOptionalString(obj.headNormal) &&
    isOptionalString(obj.headHit) &&
    isOptionalString(obj.headSelect) &&
    isOptionalString(obj.headHud) &&
    isOptionalString(obj.headWin) &&
    isOptionalString(obj.headLose) &&
    isOptionalString(obj.armSprite) &&
    isOptionalStringArray(obj.winQuotes) &&
    Boolean(vs) &&
    typeof vs === 'object' &&
    typeof vs.skinColor === 'string' &&
    typeof vs.hairColor === 'string' &&
    typeof vs.headPlaceholder === 'string' &&
    VALID_HEAD_PLACEHOLDERS.has(vs.headPlaceholder) &&
    typeof vs.armType === 'string' &&
    VALID_ARM_TYPES.has(vs.armType) &&
    typeof vs.armColor === 'string' &&
    typeof vs.gloveColor === 'string' &&
    typeof vs.wristbandColor === 'string' &&
    typeof vs.armScale === 'number' &&
    vs.armScale > 0
  );
}

async function loadFightersRoster(): Promise<FighterProfile[]> {
  try {
    const response = await fetch('./assets/fighters.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data: unknown = await response.json();
    if (Array.isArray(data)) {
      const valid = data.filter(isValidFighterProfile).map((f) => {
        const raw = f as FighterProfile & { special2?: FighterProfile['secondarySpecial'] };
        return {
          ...f,
          special: f.special ?? DEFAULT_SPECIAL_CONFIG,
          secondarySpecial: f.secondarySpecial ?? raw.special2,
          winQuotes:
            f.winQuotes && f.winQuotes.length > 0 ? f.winQuotes : [...DEFAULT_WIN_QUOTES],
        };
      });
      if (valid.length >= 2) {
        return valid;
      }
    }
  } catch {
    // Fallback silencioso para o elenco padrão embutido
  }
  return [...DEFAULT_FIGHTER_PROFILES];
}

function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o contexto 2D do Canvas.');
  }

  const applyResolution = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width > 0 ? rect.width : WORLD_WIDTH;
    const cssHeight = rect.height > 0 ? rect.height : WORLD_HEIGHT;

    const pixelWidth = Math.max(WORLD_WIDTH, Math.round(cssWidth * dpr));
    const pixelHeight = Math.max(WORLD_HEIGHT, Math.round(cssHeight * dpr));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    ctx.setTransform(pixelWidth / WORLD_WIDTH, 0, 0, pixelHeight / WORLD_HEIGHT, 0, 0);
  };

  applyResolution();
  window.addEventListener('resize', applyResolution);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => applyResolution());
    ro.observe(canvas);
  }
  return ctx;
}

type ScreenMode =
  | 'menu'
  | 'lan_lobby'
  | 'select'
  | 'story_map'
  | 'story_continue'
  | 'story_ending'
  | 'story_real_ending'
  | 'roguelite_summary'
  | 'roguelite_shop'
  | 'roguelite_perm_shop'
  | 'match'
  | 'post_fight'
  | 'tournament_setup'
  | 'tournament_bracket'
  | 'tournament_vs'
  | 'tournament_podium';

function cycleDifficulty(current: CpuDifficulty, delta: number): CpuDifficulty {
  const idx = CPU_DIFFICULTIES.indexOf(current);
  const next = (idx + delta + CPU_DIFFICULTIES.length) % CPU_DIFFICULTIES.length;
  return CPU_DIFFICULTIES[next];
}

function cycleTournamentSubmode(current: TournamentMode, delta: number): TournamentMode {
  const idx = TOURNAMENT_SUBMODES.indexOf(current);
  const next = (idx + delta + TOURNAMENT_SUBMODES.length) % TOURNAMENT_SUBMODES.length;
  return TOURNAMENT_SUBMODES[next];
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Elemento #game-canvas não encontrado.');
  }

  const ctx = setupCanvas(canvas);

  // Heartbeat leve para o launcher desktop Go (evita encerramento prematuro quando
  // o Edge no Windows delega a janela para um processo em segundo plano na 1ª execução)
  const isLocalDesktopHost =
    window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  if (isLocalDesktopHost) {
    const sendDesktopPing = (): void => {
      void fetch('./__crab_ping', { method: 'GET', cache: 'no-store' }).catch(() => {});
    };
    const sendDesktopBye = (): void => {
      try {
        navigator.sendBeacon?.('./__crab_bye');
      } catch {
        // Ignora em ambientes sem suporte a sendBeacon
      }
    };
    sendDesktopPing();
    window.setInterval(sendDesktopPing, 2000);
    window.addEventListener('pagehide', sendDesktopBye);
  }

  const audio = new ArcadeAudio();
  const assets = new AssetManager();
  const gamepads = new GamepadPoller();
  const lanSession = new LanSession();
  const tournamentLan = new TournamentLanSession();

  const muteBtn = document.getElementById('mute-btn');
  const fullscreenBtn = document.getElementById('fullscreen-btn');
  const touchToggleBtn = document.getElementById('touch-toggle-btn');
  const portraitWarningEl = document.getElementById('portrait-warning');
  const gamepadStatusEl = document.getElementById('gamepad-status');

  const touchController = new TouchController(canvas, () => audio.unlock());
  let landscapeLockAttempted = false;
  let wasPortraitBlocked = false;

  const tryLockLandscapeOnMobile = (): void => {
    if (!touchController.isNativeTouchDevice || landscapeLockAttempted) return;
    landscapeLockAttempted = true;
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && typeof rootEl.requestFullscreen === 'function') {
        void rootEl.requestFullscreen().catch(() => {});
      }
    } catch {
      // Silencioso caso o navegador/WebView restrinja fullscreen automático
    }
    try {
      const orient = window.screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => {});
      }
    } catch {
      // Silencioso caso o navegador restrinja orientation.lock
    }
  };

  const isPortraitBlocked = (): boolean =>
    touchController.isNativeTouchDevice && window.innerHeight > window.innerWidth;

  const syncPortraitOverlay = (): void => {
    const blocked = isPortraitBlocked();
    if (portraitWarningEl instanceof HTMLElement) {
      portraitWarningEl.hidden = !blocked;
    }
    if (blocked) {
      touchController.setCombatActive(false);
    } else if (wasPortraitBlocked) {
      // Retornou para Landscape: recalcula imediatamente a escala do Canvas
      window.dispatchEvent(new Event('resize'));
    }
    wasPortraitBlocked = blocked;
  };

  if (touchController.isNativeTouchDevice) {
    window.addEventListener('touchstart', tryLockLandscapeOnMobile, { once: true, passive: true });
    window.addEventListener('pointerdown', tryLockLandscapeOnMobile, { once: true, passive: true });
  }
  window.addEventListener('resize', syncPortraitOverlay);
  window.addEventListener('orientationchange', () => {
    syncPortraitOverlay();
    window.setTimeout(syncPortraitOverlay, 120);
  });
  syncPortraitOverlay();
  let latestTouchInput: VirtualControlsFrameInput = {
    moveX: 0,
    moveY: 0,
    punchPressed: false,
    punchHeld: false,
    specialPressed: false,
    pausePressed: false,
  };

  const syncTouchToggleButton = (): void => {
    if (touchToggleBtn instanceof HTMLButtonElement) {
      const mode = touchController.overrideMode;
      const label =
        mode === 'on'
          ? '📱 Touch: ON'
          : mode === 'off'
            ? '📱 Touch: OFF'
            : touchController.isNativeTouchDevice
              ? '📱 Touch: AUTO (ON)'
              : '📱 Touch: AUTO';
      touchToggleBtn.textContent = label;
      touchToggleBtn.setAttribute('aria-pressed', String(touchController.isOverlayEnabled()));
    }
  };

  if (touchToggleBtn instanceof HTMLButtonElement) {
    touchToggleBtn.addEventListener('click', () => {
      audio.unlock();
      touchController.cycleOverrideMode();
      audio.playUiMove();
      syncTouchToggleButton();
      touchToggleBtn.blur();
    });
    syncTouchToggleButton();
  }

  const syncFullscreenButton = (): void => {
    if (fullscreenBtn instanceof HTMLButtonElement) {
      const isFs = Boolean(document.fullscreenElement);
      fullscreenBtn.textContent = isFs ? '✕ Sair Tela Cheia' : '⛶ Tela Cheia';
    }
  };

  if (fullscreenBtn instanceof HTMLButtonElement) {
    fullscreenBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
      fullscreenBtn.blur();
    });
    document.addEventListener('fullscreenchange', syncFullscreenButton);
    syncFullscreenButton();
  }

  const syncMuteButton = (): void => {
    if (muteBtn instanceof HTMLButtonElement) {
      muteBtn.setAttribute('aria-pressed', String(audio.muted));
      muteBtn.textContent = audio.muted ? '🔇 Mudo (M)' : '🔊 Som (M)';
    }
  };

  const syncGamepadBadge = (): void => {
    if (!(gamepadStatusEl instanceof HTMLElement)) return;
    const count = gamepads.getConnectedPads().length;
    if (count === 0) {
      gamepadStatusEl.hidden = true;
      gamepadStatusEl.textContent = '';
    } else if (count === 1) {
      gamepadStatusEl.hidden = false;
      gamepadStatusEl.textContent = ' · 🎮 P1';
    } else {
      gamepadStatusEl.hidden = false;
      gamepadStatusEl.textContent = ' · 🎮 P1+P2';
    }
  };

  if (muteBtn instanceof HTMLButtonElement) {
    muteBtn.addEventListener('click', () => {
      audio.toggleMute();
      if (!audio.muted) {
        audio.unlock();
        audio.playUiMove();
      }
      syncMuteButton();
      muteBtn.blur();
    });
  }

  window.addEventListener('gamepadconnected', syncGamepadBadge);
  window.addEventListener('gamepaddisconnected', syncGamepadBadge);
  syncMuteButton();
  syncGamepadBadge();

  const CRAB_UNLOCK_STORAGE_KEY = 'crab_unlocked';
  const ATARI_UNLOCK_STORAGE_KEY = 'atari_unlocked';
  let isCrabUnlocked = false;
  let isAtariUnlocked = false;
  try {
    isCrabUnlocked = window.localStorage.getItem(CRAB_UNLOCK_STORAGE_KEY) === 'true';
    isAtariUnlocked = window.localStorage.getItem(ATARI_UNLOCK_STORAGE_KEY) === 'true';
  } catch {
    isCrabUnlocked = false;
    isAtariUnlocked = false;
  }

  let allFighters: FighterProfile[] = [...DEFAULT_FIGHTER_PROFILES];
  let roster: FighterProfile[] = getPlayableFighters(
    allFighters,
    isCrabUnlocked,
    isAtariUnlocked
  );
  const konamiDetector = new KonamiCodeDetector(3000);
  assets.preloadRoster(allFighters);
  assets.preloadWorldMap();
  assets.preloadUnderworldMap();

  let screen: ScreenMode = 'menu';

  const menuState: MainMenuState = {
    selectedIndex: 0,
    difficulty: 'iniciante',
    tournamentSubmode: 'local',
    noticeText: null,
    noticeTimer: 0,
    animTime: 0,
    changelogOpen: false,
    changelogIndex: 0,
  };

  let changelogData: ChangelogData = DEFAULT_CHANGELOG;
  void loadChangelog().then((loaded) => {
    changelogData = loaded;
  });

  const lanLobbyState: LanLobbyState = {
    phase: 'choose',
    selectedIndex: 0,
    hostUrl: window.location.origin,
    qrCanvas: null,
    qrPayload: null,
    statusMessage: null,
    errorMessage: null,
    animTime: 0,
  };

  const refreshHostQrCode = (hostUrl: string): void => {
    const payload = buildLanJoinDeepLink(hostUrl);
    if (lanLobbyState.qrPayload === payload && lanLobbyState.qrCanvas) {
      return;
    }
    lanLobbyState.qrPayload = payload;
    void generateQrCanvas(payload, 192)
      .then((qrCanvas) => {
        if (lanLobbyState.qrPayload === payload) {
          lanLobbyState.qrCanvas = qrCanvas;
        }
      })
      .catch(() => {
        lanLobbyState.qrCanvas = null;
      });
  };

  let tournamentState: TournamentState = createTournamentState(
    'local',
    roster,
    window.location.origin,
    4
  );
  let activeTournamentMatchId: string | null = null;
  let activeMatchIsGrandFinal = false;
  let grandFinalBannerTimer = 0;
  let tournamentVsMatchNumber = 1;
  let tournamentP1IsCpu = false;
  let tournamentP2IsCpu = false;
  let tournamentP1PeerId: string | null = null;
  let tournamentP2PeerId: string | null = null;
  const tournamentRemoteInputs = new Map<
    string,
    { moveX: number; moveY: number; punchQueued: boolean; specialQueued: boolean }
  >();
  let cpuControllerP1: CpuControllerState = createCpuController(menuState.difficulty);

  const selectState: SelectScreenState = {
    mode: '1p_cpu',
    difficulty: 'iniciante',
    p1Index: 0,
    p2Index: Math.min(1, roster.length - 1),
    p1Ready: false,
    p2Ready: false,
    animTime: 0,
    crabUnlockBannerTimer: 0,
    crabUnlockFlashTimer: 0,
    atariUnlockBannerTimer: 0,
    atariUnlockFlashTimer: 0,
    scrollOffset: 0,
    targetScrollOffset: 0,
    scrollVelocity: 0,
    isDraggingCarousel: false,
    lastMovedPlayer: 1,
  };

  const focusCarouselOnIndex = (index: number, player: 1 | 2): void => {
    selectState.lastMovedPlayer = player;
    selectState.scrollVelocity = 0;
    selectState.targetScrollOffset = computeCarouselTargetForIndex(index, roster.length);
  };

  const scrollCarouselByPage = (dir: -1 | 1): void => {
    const maxScroll = getCarouselMaxScroll(roster.length);
    if (maxScroll <= 0) return;
    selectState.scrollVelocity = 0;
    const step = SELECT_CAROUSEL_LAYOUT.viewportW * 0.78;
    selectState.targetScrollOffset = Math.max(
      0,
      Math.min(maxScroll, selectState.targetScrollOffset + dir * step)
    );
  };

  const triggerKonamiCrabUnlock = (): void => {
    if (isCrabUnlocked) {
      const idx = roster.findIndex((f) => f.id === 'crab');
      if (idx >= 0 && !selectState.p1Ready) {
        selectState.p1Index = idx;
        focusCarouselOnIndex(idx, 1);
      }
      selectState.crabUnlockBannerTimer = 2.2;
      selectState.crabUnlockFlashTimer = 0.55;
      audio.playSecretUnlock();
      return;
    }

    isCrabUnlocked = true;
    try {
      window.localStorage.setItem(CRAB_UNLOCK_STORAGE_KEY, 'true');
    } catch {
      // Ignora caso localStorage esteja indisponível
    }
    roster = getPlayableFighters(allFighters, true, isAtariUnlocked);
    const crabIdx = roster.findIndex((f) => f.id === 'crab');
    if (crabIdx >= 0 && selectState.mode !== 'lan_client') {
      selectState.p1Index = crabIdx;
      selectState.p1Ready = false;
      focusCarouselOnIndex(crabIdx, 1);
    } else if (crabIdx >= 0) {
      focusCarouselOnIndex(crabIdx, 2);
    }
    selectState.crabUnlockBannerTimer = 2.4;
    selectState.crabUnlockFlashTimer = 0.7;
    audio.playSecretUnlock();
  };

  const triggerPiBackdoorUnlock = (): void => {
    if (isAtariUnlocked) {
      const idx = roster.findIndex((f) => f.id === 'atari');
      if (idx >= 0 && selectState.mode !== 'lan_client' && !selectState.p1Ready) {
        selectState.p1Index = idx;
        focusCarouselOnIndex(idx, 1);
      }
      selectState.atariUnlockBannerTimer = 2.0;
      selectState.atariUnlockFlashTimer = 0.45;
      audio.playAtariBackdoorUnlock();
      return;
    }

    isAtariUnlocked = true;
    try {
      window.localStorage.setItem(ATARI_UNLOCK_STORAGE_KEY, 'true');
    } catch {
      // Ignora caso localStorage esteja indisponível
    }
    roster = getPlayableFighters(allFighters, isCrabUnlocked, true);
    const atariIdx = roster.findIndex((f) => f.id === 'atari');
    if (atariIdx >= 0 && selectState.mode !== 'lan_client') {
      selectState.p1Index = atariIdx;
      selectState.p1Ready = false;
      focusCarouselOnIndex(atariIdx, 1);
    } else if (atariIdx >= 0) {
      focusCarouselOnIndex(atariIdx, 2);
    }
    selectState.atariUnlockBannerTimer = 2.2;
    selectState.atariUnlockFlashTimer = 0.55;
    audio.playAtariBackdoorUnlock();
  };

  let storyState: StoryState | null = null;
  let storyMapState: StoryMapTransitionState | null = null;
  let storyContinueState: StoryContinueState | null = null;
  let activeRogueliteRun: RogueliteActiveRun | null = null;
  let rogueliteProfile: FighterRogueliteProfile | null = null;
  let lastRogueliteBreakdown: MatchPointsBreakdown | null = null;
  let rogueliteSummarySelected: 0 | 1 = 0;
  let rogueliteTempShopSelected = 0;
  let roguelitePermShopSelected = 0;
  let roguelitePermShopFighterId: string | null = null;
  let rogueliteEndRunSummary: RogueliteEndRunSummary | null = null;
  let devWarpMenuOpen = false;
  let cpuController: CpuControllerState = createCpuController(menuState.difficulty);
  let state: GameState = createInitialGameState([
    roster[selectState.p1Index],
    roster[selectState.p2Index],
  ]);

  const pressedKeys = new Set<string>();
  let p1PunchQueued = false;
  let p2PunchQueued = false;
  let p1SpecialQueued = false;
  let p2SpecialQueued = false;
  let p1HoldTimer = 0;
  let p2HoldTimer = 0;

  // Inputs recebidos do Cliente LAN (consumidos pelo Host autoritativo a 60Hz)
  let remoteClientMoveX = 0;
  let remoteClientMoveY = 0;
  let remoteClientPunchQueued = false;
  let remoteClientSpecialQueued = false;

  // Controle de envio de inputs do Cliente LAN
  let lastSentClientX = 0;
  let lastSentClientY = 0;
  let clientSendAccum = 0;

  void fetchServerInfo().then((info) => {
    if (info) {
      lanLobbyState.hostUrl = info.url;
      tournamentState.hostUrl = info.url;
    }
  });

  const getSelectedProfiles = (): [FighterProfile, FighterProfile] => [
    roster[selectState.p1Index % roster.length],
    roster[selectState.p2Index % roster.length],
  ];

  const syncSelectToClient = (): void => {
    if (selectState.mode === 'lan_host') {
      lanSession.send({
        type: 'select_sync',
        p1Index: selectState.p1Index,
        p2Index: selectState.p2Index,
        p1Ready: selectState.p1Ready,
        p2Ready: selectState.p2Ready,
      });
    }
  };

  const openMenu = (notice?: string): void => {
    audio.stopPlaneFlight();
    lanSession.disconnect();
    tournamentLan.disconnect();
    activeTournamentMatchId = null;
    storyState = null;
    storyMapState = null;
    storyContinueState = null;
    activeRogueliteRun = null;
    rogueliteProfile = null;
    lastRogueliteBreakdown = null;
    rogueliteSummarySelected = 0;
    rogueliteTempShopSelected = 0;
    roguelitePermShopSelected = 0;
    roguelitePermShopFighterId = null;
    rogueliteEndRunSummary = null;
    screen = 'menu';
    if (notice) {
      menuState.noticeText = notice;
      menuState.noticeTimer = 5.0;
    }
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientPunchQueued = false;
  };

  const broadcastTournamentSync = (targetPeerId?: string): void => {
    if (tournamentState.mode !== 'lan_host') return;
    tournamentLan.send({
      type: 'tournament_sync',
      targetPeerId,
      targetCount: tournamentState.targetCount,
      phase: tournamentState.phase,
      participants: tournamentState.participants,
      rounds: tournamentState.rounds,
      currentMatchId: tournamentState.currentMatchId,
      lastFinishedMatchId: tournamentState.lastFinishedMatchId,
      champion: tournamentState.champion,
      runnerUp: tournamentState.runnerUp,
      championStats: tournamentState.championStats,
    });
  };

  const handleTournamentLanMessage = (role: LanRole, msg: TournamentNetMessage): void => {
    switch (msg.type) {
      case 'tournament_created':
        tournamentState.hostUrl = msg.hostUrl || tournamentState.hostUrl;
        tournamentState.statusMessage = `Sala de campeonato criada! Compartilhe ${tournamentState.hostUrl}`;
        tournamentState.errorMessage = null;
        break;

      case 'tournament_welcome':
        tournamentState.myPeerId = msg.peerId;
        tournamentState.hostUrl = msg.hostUrl || tournamentState.hostUrl;
        tournamentState.statusMessage =
          'Conectado! Escolha uma vaga livre, digite seu nome (N) e confirme.';
        tournamentState.errorMessage = null;
        break;

      case 'tournament_peer_joined':
        if (role === 'host') {
          audio.playUiConfirm(true);
          tournamentState.statusMessage = `Novo jogador conectado na LAN (${msg.peerId}).`;
          broadcastTournamentSync(msg.peerId);
        }
        break;

      case 'tournament_peer_left':
        if (role === 'host') {
          for (const p of tournamentState.participants) {
            if (p.peerId === msg.peerId) {
              p.peerId = undefined;
              p.name = `Vaga LAN ${p.slotIndex + 1}`;
              p.ready = false;
            }
          }
          tournamentState.statusMessage = `Jogador ${msg.peerId} desconectou.`;
          broadcastTournamentSync();
        }
        break;

      case 'tournament_closed':
        audio.playUiDisabled();
        tournamentState.errorMessage = 'O Host encerrou o campeonato LAN.';
        break;

      case 'tournament_error':
        audio.playUiDisabled();
        tournamentState.errorMessage = msg.message;
        break;

      case 'tournament_sync':
        if (role === 'client') {
          const wasChampion = tournamentState.phase === 'champion';
          tournamentState.targetCount = msg.targetCount;
          tournamentState.phase = msg.phase;
          tournamentState.participants = msg.participants;
          tournamentState.rounds = msg.rounds;
          tournamentState.currentMatchId = msg.currentMatchId;
          tournamentState.lastFinishedMatchId = msg.lastFinishedMatchId;
          tournamentState.champion = msg.champion;
          tournamentState.runnerUp = msg.runnerUp;
          tournamentState.championStats = msg.championStats;
          activeTournamentMatchId = null;
          activeMatchIsGrandFinal = false;
          tournamentP1PeerId = null;
          tournamentP2PeerId = null;
          if (tournamentState.selectedSlot >= tournamentState.participants.length) {
            tournamentState.selectedSlot = Math.max(0, tournamentState.participants.length - 1);
          }
          if (msg.phase === 'champion') {
            screen = 'tournament_podium';
            if (!wasChampion) {
              audio.playChampionFanfare();
            }
          } else if (msg.phase === 'bracket') {
            screen = 'tournament_bracket';
          } else {
            screen = 'tournament_setup';
          }
        }
        break;

      case 'tournament_vs':
        if (role === 'client') {
          tournamentState.currentMatchId = msg.matchId;
          tournamentVsMatchNumber = msg.matchNumber;
          screen = 'tournament_vs';
          audio.playUiConfirm(true);
        }
        break;

      case 'tournament_match_start':
        if (role === 'client') {
          activeTournamentMatchId = msg.matchId;
          activeMatchIsGrandFinal = isGrandFinalMatch(tournamentState.rounds, msg.matchId);
          grandFinalBannerTimer = activeMatchIsGrandFinal ? 2.6 : 0;
          tournamentP1PeerId = msg.p1PeerId;
          tournamentP2PeerId = msg.p2PeerId;
          const m = findMatchById(tournamentState.rounds, msg.matchId);
          if (m && m.playerA && m.playerB) {
            state = createInitialGameState(
              resolveMatchFighterProfiles(roster, m.playerA, m.playerB)
            );
          }
          p1PunchQueued = false;
          p2PunchQueued = false;
          screen = 'match';
          audio.playBell();
          playMatchNemesisIntros(msg.p1IntroReaction, msg.p2IntroReaction);
        }
        break;

      case 'tournament_match_state':
        if (role === 'client' && screen === 'match' && activeTournamentMatchId) {
          state = msg.state;
          audio.playEvents(state.events);
        }
        break;

      case 'tournament_post_fight':
        if (role === 'client') {
          postFightState = {
            ...msg.postFight,
            mode: 'tournament_lan_client',
            animTime: 0,
          };
          screen = 'post_fight';
          audio.playVictoryTheme(postFightState.winnerId === 0);
        }
        break;

      case 'tournament_player_input':
        if (role === 'host' && msg.peerId) {
          const prev = tournamentRemoteInputs.get(msg.peerId) ?? {
            moveX: 0,
            moveY: 0,
            punchQueued: false,
            specialQueued: false,
          };
          tournamentRemoteInputs.set(msg.peerId, {
            moveX: Math.sign(msg.moveX),
            moveY: Math.sign(msg.moveY),
            punchQueued: prev.punchQueued || msg.punchPressed,
            specialQueued: prev.specialQueued || Boolean(msg.specialPressed),
          });
        }
        break;

      case 'tournament_claim_slot':
        if (role === 'host' && msg.peerId) {
          const target = tournamentState.participants[msg.slotIndex];
          if (!target) return;
          if (target.peerId && target.peerId !== msg.peerId) {
            return;
          }
          for (const p of tournamentState.participants) {
            if (p.peerId === msg.peerId && p.slotIndex !== msg.slotIndex) {
              p.peerId = undefined;
              p.name = `Vaga LAN ${p.slotIndex + 1}`;
              p.ready = false;
            }
          }
          target.kind = 'lan';
          target.peerId = msg.peerId;
          target.name = msg.name.trim() || `Jogador ${msg.slotIndex + 1}`;
          target.fighterId = msg.fighterId;
          target.fighterIndex = msg.fighterIndex;
          target.ready = msg.ready;
          audio.playUiConfirm(true);
          tournamentState.statusMessage = `${target.name} entrou na vaga #${msg.slotIndex + 1}!`;
          broadcastTournamentSync();
        }
        break;

      case 'tournament_release_slot':
        if (role === 'host' && msg.peerId) {
          const target = tournamentState.participants[msg.slotIndex];
          if (target && target.peerId === msg.peerId) {
            target.peerId = undefined;
            target.name = `Vaga LAN ${target.slotIndex + 1}`;
            target.ready = false;
            broadcastTournamentSync();
          }
        }
        break;
    }
  };

  const openTournament = (mode: TournamentMode, customAddress?: string): void => {
    lanSession.disconnect();
    tournamentLan.disconnect();
    activeTournamentMatchId = null;

    tournamentState = createTournamentState(mode, roster, lanLobbyState.hostUrl, 4);
    screen = 'tournament_setup';

    if (mode === 'lan_host' || mode === 'lan_client') {
      const role: LanRole = mode === 'lan_host' ? 'host' : 'client';
      tournamentLan.connect(
        role,
        {
          onMessage: (msg) => handleTournamentLanMessage(role, msg),
          onClose: (reason) => {
            if (screen === 'tournament_setup' || screen === 'tournament_bracket') {
              tournamentState.errorMessage = reason;
            }
          },
        },
        customAddress
      );
    }
  };

  const openTournamentVs = (): void => {
    const match = findMatchById(tournamentState.rounds, tournamentState.currentMatchId);
    if (!match || !match.playerA || !match.playerB) return;

    tournamentVsMatchNumber = getDisplayMatchNumber(tournamentState.rounds, match.id);
    screen = 'tournament_vs';
    audio.playUiConfirm(true);

    if (tournamentState.mode === 'lan_host') {
      tournamentLan.send({
        type: 'tournament_vs',
        matchId: match.id,
        matchNumber: tournamentVsMatchNumber,
      });
    }
  };

  const playMatchNemesisIntros = (
    p1Override?: NemesisIntroReaction | null,
    p2Override?: NemesisIntroReaction | null
  ): void => {
    const reactions: Array<NemesisIntroReaction | null | undefined> = [
      p1Override !== undefined ? p1Override : state.fighters[0].headReaction?.type,
      p2Override !== undefined ? p2Override : state.fighters[1].headReaction?.type,
    ];
    let delay = 0.08;
    for (const r of reactions) {
      if (r) {
        audio.playNemesisReaction(r, delay);
        delay += 0.22;
      }
    }
  };

  const launchTournamentFight = (): void => {
    const match = findMatchById(tournamentState.rounds, tournamentState.currentMatchId);
    if (!match || !match.playerA || !match.playerB) return;

    const profiles = resolveMatchFighterProfiles(roster, match.playerA, match.playerB);
    activeTournamentMatchId = match.id;
    activeMatchIsGrandFinal = isGrandFinalMatch(tournamentState.rounds, match.id);
    grandFinalBannerTimer = activeMatchIsGrandFinal ? 2.6 : 0;
    match.status = 'playing';

    tournamentP1IsCpu = match.playerA.kind === 'cpu';
    tournamentP2IsCpu = match.playerB.kind === 'cpu';
    tournamentP1PeerId = match.playerA.kind === 'lan' ? (match.playerA.peerId ?? null) : null;
    tournamentP2PeerId = match.playerB.kind === 'lan' ? (match.playerB.peerId ?? null) : null;
    tournamentRemoteInputs.clear();

    cpuControllerP1 = createCpuController(menuState.difficulty);
    cpuController = createCpuController(menuState.difficulty);

    selectState.mode = '2p_local';
    cancelSpecial(state.fighters[0], state);
    cancelSpecial(state.fighters[1], state);
    state = createInitialGameState(profiles);
    p1PunchQueued = false;
    p2PunchQueued = false;
    screen = 'match';
    if (state.introPortalTimer > 0) {
      audio.playTimeWarp();
    }
    audio.playBell();
    playMatchNemesisIntros();

    if (tournamentState.mode === 'lan_host') {
      tournamentLan.send({
        type: 'tournament_match_start',
        matchId: match.id,
        p1PeerId: tournamentP1PeerId,
        p2PeerId: tournamentP2PeerId,
        p1IntroReaction: state.fighters[0].headReaction?.type ?? null,
        p2IntroReaction: state.fighters[1].headReaction?.type ?? null,
      });
      tournamentLan.send({ type: 'tournament_match_state', state });
    }
  };

  const openLanLobby = (errorMessage: string | null = null): void => {
    lanSession.disconnect();
    lanLobbyState.phase = 'choose';
    lanLobbyState.errorMessage = errorMessage;
    lanLobbyState.statusMessage = null;
    screen = 'lan_lobby';
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientMoveX = 0;
    remoteClientMoveY = 0;
    remoteClientPunchQueued = false;
  };

  const openSelectScreen = (mode: GameMode): void => {
    selectState.mode = mode;
    selectState.difficulty = menuState.difficulty;
    selectState.p1Ready = false;
    selectState.p2Ready = false;
    selectState.rogueliteActionIndex = 0;
    selectState.scrollVelocity = 0;
    selectState.isDraggingCarousel = false;
    selectState.lastMovedPlayer = mode === 'lan_client' ? 2 : 1;
    const focusIdx = mode === 'lan_client' ? selectState.p2Index : selectState.p1Index;
    const initialScroll = computeCarouselTargetForIndex(focusIdx, roster.length);
    selectState.scrollOffset = initialScroll;
    selectState.targetScrollOffset = initialScroll;
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientPunchQueued = false;
    screen = 'select';
    if (mode === 'lan_host') {
      syncSelectToClient();
    }
  };

  let postFightState: PostFightState | null = null;

  const finalizeTournamentPostFight = (): void => {
    if (!activeTournamentMatchId) {
      postFightState = null;
      screen = tournamentState.phase === 'champion' ? 'tournament_podium' : 'tournament_bracket';
      return;
    }
    const [f1, f2] = state.fighters;
    const winnerSlot: 1 | 2 = state.winnerId === 2 ? 2 : 1;
    const endedByKo = state.winReason === 'ko';
    recordTournamentMatchResult(
      tournamentState,
      activeTournamentMatchId,
      winnerSlot,
      f1.score,
      f2.score,
      endedByKo
    );
    activeTournamentMatchId = null;
    activeMatchIsGrandFinal = false;
    grandFinalBannerTimer = 0;
    postFightState = null;

    if (tournamentState.phase === 'champion') {
      screen = 'tournament_podium';
      audio.playChampionFanfare();
    } else {
      screen = 'tournament_bracket';
    }
    broadcastTournamentSync();
  };

  const enterPostFightFromMatch = (): void => {
    const [f1, f2] = state.fighters;
    const winnerId = state.winnerId;
    const winReason = state.winReason ?? (state.status === 'ko' ? 'ko' : winnerId === 0 ? 'draw' : 'points');
    const winnerProfile = winnerId === 2 ? f2.profile : f1.profile;
    const loserProfile = winnerId === 2 ? f1.profile : f2.profile;
    const quote = getMatchupWinQuote(winnerProfile, winnerId === 0 ? undefined : loserProfile);
    const loseQuote =
      winnerId === 0 ? undefined : (getMatchupLoseQuote(loserProfile, winnerProfile) ?? undefined);
    const isNemesisQuote =
      winnerId !== 0 && hasNemesisWinQuote(winnerProfile, loserProfile);

    let p1Label = 'P1';
    const currentStoryOpp =
      selectState.mode === 'story' && storyState ? getCurrentStoryOpponent(storyState) : null;
    const isStoryFinalBoss = Boolean(currentStoryOpp?.isFinalBoss);
    const isRoguelite = selectState.mode === 'roguelite' && Boolean(activeRogueliteRun);
    let p2Label = isRoguelite && activeRogueliteRun
      ? `FASE ${activeRogueliteRun.currentStage}/${ROGUELITE_TOTAL_STAGES}`
      : currentStoryOpp
        ? currentStoryOpp.countryName.toUpperCase()
        : selectState.mode === '1p_cpu'
          ? 'CPU'
          : 'P2';
    let pfMode: PostFightMode = isRoguelite
      ? 'roguelite'
      : selectState.mode === 'story'
        ? 'story'
        : selectState.mode === 'lan_host'
          ? 'lan_host'
          : 'local';

    let storyUnderworldUnlocked = false;
    let storyRealEndingUnlocked = false;
    if (isRoguelite && activeRogueliteRun) {
      rogueliteProfile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      if (winnerId === 1) {
        lastRogueliteBreakdown = recordRogueliteVictory(
          activeRogueliteRun,
          rogueliteProfile.permanentUpgrades,
          {
            playerFighter: f1.profile,
            opponent: f2.profile,
            playerScore: f1.score,
            cpuScore: f2.score,
            wasKo: winReason === 'ko',
            finishedWithSpecial: state.lastScoringHitWasSpecial,
          }
        );
      } else {
        lastRogueliteBreakdown = null;
      }
    } else if (selectState.mode === 'story' && storyState && winnerId === 1) {
      const wasJararaca = currentStoryOpp?.fighter.id === 'jararaca';
      const res = recordStoryVictory(storyState, f1.score, f2.score, winReason === 'ko');
      storyUnderworldUnlocked = res.unlockedUnderworld;
      storyRealEndingUnlocked = wasJararaca && storyState.realEndingUnlocked;
    }

    if (activeTournamentMatchId) {
      const m = findMatchById(tournamentState.rounds, activeTournamentMatchId);
      if (m?.playerA) p1Label = m.playerA.name;
      if (m?.playerB) p2Label = m.playerB.name;
      pfMode = tournamentState.mode === 'lan_host' ? 'tournament_lan_host' : 'tournament_local';
    }

    postFightState = {
      winnerId,
      winReason,
      p1: {
        fighterId: f1.profile.id,
        name: f1.name,
        playerLabel: p1Label,
        score: f1.score,
        lightHits: f1.lightHits,
        heavyHits: f1.heavyHits,
        specialHits: f1.specialHits,
      },
      p2: {
        fighterId: f2.profile.id,
        name: f2.name,
        playerLabel: p2Label,
        score: f2.score,
        lightHits: f2.lightHits,
        heavyHits: f2.heavyHits,
        specialHits: f2.specialHits,
      },
      quote,
      loseQuote,
      isNemesisQuote,
      rogueliteBreakdown: lastRogueliteBreakdown ?? undefined,
      animTime: 0,
      selectedOption: 0,
      mode: pfMode,
      isGrandFinal: activeMatchIsGrandFinal || isStoryFinalBoss,
      storyUnderworldUnlocked,
      storyRealEndingUnlocked,
      tournamentAutoAdvanceTimer: 6.0,
    };

    screen = 'post_fight';
    audio.playVictoryTheme(winnerId === 0);

    if (pfMode === 'lan_host') {
      lanSession.send({ type: 'post_fight_sync', postFight: postFightState });
    } else if (pfMode === 'tournament_lan_host') {
      tournamentLan.send({ type: 'tournament_post_fight', postFight: postFightState });
    }
  };

  const confirmPostFightOption = (): void => {
    if (!postFightState) return;
    if (postFightState.mode === 'tournament_local' || postFightState.mode === 'tournament_lan_host') {
      audio.playUiConfirm(true);
      finalizeTournamentPostFight();
      return;
    }
    if (postFightState.mode === 'lan_client' || postFightState.mode === 'tournament_lan_client') {
      return;
    }
    audio.playUiConfirm(true);
    if (postFightState.mode === 'roguelite' && activeRogueliteRun) {
      const profile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      const fighterId = activeRogueliteRun.fighterId;
      if (postFightState.selectedOption === 0) {
        if (postFightState.winnerId === 1) {
          if (activeRogueliteRun.currentStage > activeRogueliteRun.opponentQueue.length) {
            const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
            const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
            const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, true);
            activeRogueliteRun = null;
            openRoguelitePermShop(fighterId, {
              completedRun: true,
              stagesCleared,
              nemesisDefeated,
              creditsEarned,
            });
            return;
          }
          openRogueliteSummary();
          return;
        }
        // Derrota: usa Segunda Chance se desbloqueada e ainda disponível
        if (profile.permanentUpgrades.secondChanceUnlocked && !activeRogueliteRun.secondChanceUsed) {
          activeRogueliteRun.secondChanceUsed = true;
          startRogueliteStageMatch();
          return;
        }
        const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
        const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
        const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, false);
        activeRogueliteRun = null;
        openRoguelitePermShop(fighterId, {
          completedRun: false,
          stagesCleared,
          nemesisDefeated,
          creditsEarned,
        });
        return;
      }
      const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
      const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
      const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, false);
      activeRogueliteRun = null;
      openRoguelitePermShop(fighterId, {
        completedRun: false,
        stagesCleared,
        nemesisDefeated,
        creditsEarned,
      });
      return;
    }
    if (postFightState.mode === 'story' && storyState) {
      if (postFightState.selectedOption === 0) {
        if (storyState.completed) {
          openStoryEnding();
          return;
        }
        if (postFightState.winnerId !== 1) {
          openStoryContinue();
          return;
        }
        openStoryMapTransition();
        return;
      }
      openMenu();
      return;
    }
    if (postFightState.selectedOption === 0) {
      startMatch();
    } else if (postFightState.selectedOption === 1) {
      if (postFightState.mode === 'lan_host') {
        lanSession.send({ type: 'back_to_select' });
        openSelectScreen('lan_host');
      } else {
        openSelectScreen(selectState.mode);
      }
    } else {
      openMenu();
    }
  };

  const openStoryContinue = (): void => {
    if (!storyState) {
      openMenu();
      return;
    }
    postFightState = null;
    storyContinueState = createStoryContinueState();
    screen = 'story_continue';
  };

  const openStoryEnding = (): void => {
    if (!storyState) {
      openMenu();
      return;
    }
    postFightState = null;
    storyMapState = null;
    storyContinueState = null;
    storyState.animTime = 0;
    if (storyState.realEndingUnlocked) {
      screen = 'story_real_ending';
      audio.playRealEndingFanfare();
    } else {
      screen = 'story_ending';
      audio.playChampionFanfare();
    }
  };

  const openStoryMapTransition = (): void => {
    if (!storyState) {
      openMenu();
      return;
    }
    const transition = createStoryMapTransition(storyState);
    if (!transition) {
      openMenu();
      return;
    }
    postFightState = null;
    storyMapState = transition;
    screen = 'story_map';
    if (transition.portalIntro) {
      audio.playUnderworldPortal();
    } else if (transition.isTimeTravel) {
      audio.playTimeWarp();
    }
    if (!transition.isTimeTravel) {
      audio.startPlaneFlight(transition.flightDuration);
    }
  };

  const startNewRogueliteRun = (fighterId: string): void => {
    const fighter =
      roster.find((f) => f.id === fighterId) ??
      allFighters.find((f) => f.id === fighterId) ??
      roster[0];
    if (!fighter) return;
    selectState.mode = 'roguelite';
    rogueliteProfile = loadFighterRogueliteProfile(fighter.id);
    activeRogueliteRun = createActiveRun(
      fighter.id,
      roster,
      rogueliteProfile.permanentUpgrades,
      allFighters
    );
    lastRogueliteBreakdown = null;
    rogueliteEndRunSummary = null;
    startRogueliteStageMatch();
  };

  const openRogueliteSummary = (): void => {
    if (!activeRogueliteRun || !lastRogueliteBreakdown) {
      startRogueliteStageMatch();
      return;
    }
    postFightState = null;
    rogueliteSummarySelected = 0;
    screen = 'roguelite_summary';
    if (lastRogueliteBreakdown.isNemesisMatch) {
      audio.playNemesisBonusSting();
    }
  };

  const openRogueliteTempShop = (): void => {
    if (!activeRogueliteRun) {
      openMenu();
      return;
    }
    rogueliteProfile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
    rogueliteTempShopSelected = 0;
    screen = 'roguelite_shop';
  };

  const openRoguelitePermShop = (
    fighterId: string,
    summary: RogueliteEndRunSummary | null = null
  ): void => {
    postFightState = null;
    roguelitePermShopFighterId = fighterId;
    rogueliteProfile = loadFighterRogueliteProfile(fighterId);
    rogueliteEndRunSummary = summary;
    roguelitePermShopSelected = 0;
    screen = 'roguelite_perm_shop';
    if (summary?.completedRun) {
      audio.playChampionFanfare();
    }
  };

  const confirmRogueliteSummaryAction = (): void => {
    if (rogueliteSummarySelected === 0) {
      audio.playUiConfirm(true);
      openRogueliteTempShop();
    } else {
      audio.playUiConfirm(true);
      startRogueliteStageMatch();
    }
  };

  const confirmRogueliteTempShopAction = (): void => {
    if (!activeRogueliteRun) return;
    const profile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
    rogueliteProfile = profile;
    const layout = getRogueliteTempShopLayout(
      activeRogueliteRun.currentShopOfferIds,
      profile.permanentUpgrades.rerollUnlocked
    );
    const cardCount = layout.cards.length;
    const rerollIdx = layout.rerollBtn ? cardCount : -1;
    const nextIdx = layout.rerollBtn ? cardCount + 1 : cardCount;

    if (rogueliteTempShopSelected < cardCount) {
      const card = layout.cards[rogueliteTempShopSelected];
      const res = buyTempUpgrade(
        activeRogueliteRun,
        card.upgradeId,
        profile.permanentUpgrades
      );
      if (res.ok) {
        audio.playShopBuy();
        const newTotal =
          activeRogueliteRun.currentShopOfferIds.length +
          (profile.permanentUpgrades.rerollUnlocked ? 2 : 1);
        rogueliteTempShopSelected = Math.min(rogueliteTempShopSelected, Math.max(0, newTotal - 1));
      } else {
        audio.playUiDisabled();
      }
      return;
    }

    if (rogueliteTempShopSelected === rerollIdx) {
      const res = rerollShop(activeRogueliteRun, profile.permanentUpgrades);
      if (res.ok) {
        audio.playShopReroll();
        rogueliteTempShopSelected = 0;
      } else {
        audio.playUiDisabled();
      }
      return;
    }

    if (rogueliteTempShopSelected === nextIdx) {
      audio.playUiConfirm(true);
      startRogueliteStageMatch();
    }
  };

  const confirmRoguelitePermShopAction = (): void => {
    const fighterId =
      roguelitePermShopFighterId ?? roster[selectState.p1Index % roster.length]?.id;
    if (!fighterId) {
      openMenu();
      return;
    }
    const layout = getRoguelitePermShopLayout(Boolean(rogueliteEndRunSummary));
    const cardCount = layout.cards.length;
    if (roguelitePermShopSelected < cardCount) {
      const card = layout.cards[roguelitePermShopSelected];
      const res = buyPermanentUpgrade(fighterId, card.key);
      rogueliteProfile = res.profile;
      if (res.ok) {
        audio.playShopBuy();
      } else {
        audio.playUiDisabled();
      }
      return;
    }
    if (roguelitePermShopSelected === cardCount) {
      audio.playUiConfirm(true);
      startNewRogueliteRun(fighterId);
      return;
    }
    audio.playUiConfirm(false);
    openSelectScreen('roguelite');
  };

  const startRogueliteStageMatch = (): void => {
    if (!activeRogueliteRun) return;
    const playerFighter = allFighters.find((f) => f.id === activeRogueliteRun!.fighterId);
    const opponent = getCurrentRogueliteOpponent(activeRogueliteRun, allFighters);
    if (!playerFighter || !opponent) {
      openMenu();
      return;
    }
    rogueliteProfile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
    postFightState = null;
    state = createInitialGameState([playerFighter, opponent]);
    applyRogueliteMatchModifiers(state, activeRogueliteRun, rogueliteProfile.permanentUpgrades);
    cpuController = createRogueliteCpuController(activeRogueliteRun.currentStage);
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientPunchQueued = false;
    screen = 'match';
    if (state.introPortalTimer > 0) {
      audio.playTimeWarp();
    }
    audio.playBell();
    playMatchNemesisIntros();
  };

  const startStoryStageMatch = (): void => {
    if (!storyState) return;
    audio.stopPlaneFlight();
    storyMapState = null;
    storyContinueState = null;
    const currentOpp = getCurrentStoryOpponent(storyState);
    if (!currentOpp) {
      openMenu();
      return;
    }
    postFightState = null;
    cancelSpecial(state.fighters[0], state);
    cancelSpecial(state.fighters[1], state);
    state = createInitialGameState([storyState.playerFighter, currentOpp.fighter]);
    cpuController = createStoryCpuController(storyState);
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientPunchQueued = false;
    screen = 'match';
    if (state.introPortalTimer > 0) {
      audio.playTimeWarp();
    }
    audio.playBell();
    playMatchNemesisIntros();
  };

  const startMatch = (): void => {
    cancelSpecial(state.fighters[0], state);
    cancelSpecial(state.fighters[1], state);
    postFightState = null;
    state = createInitialGameState(getSelectedProfiles());
    cpuController = createCpuController(selectState.difficulty);
    p1PunchQueued = false;
    p2PunchQueued = false;
    remoteClientPunchQueued = false;
    screen = 'match';
    if (state.introPortalTimer > 0) {
      audio.playTimeWarp();
    }
    audio.playBell();
    playMatchNemesisIntros();

    if (selectState.mode === 'lan_host') {
      lanSession.send({
        type: 'match_start',
        p1Index: selectState.p1Index,
        p2Index: selectState.p2Index,
        p1IntroReaction: state.fighters[0].headReaction?.type ?? null,
        p2IntroReaction: state.fighters[1].headReaction?.type ?? null,
      });
      lanSession.send({ type: 'state_sync', state });
    }
  };

  const cycleIndex = (current: number, delta: number): number =>
    (current + delta + roster.length) % roster.length;

  const handleLanMessage = (role: LanRole, msg: NetMessage): void => {
    switch (msg.type) {
      case 'room_created':
        lanLobbyState.hostUrl = msg.hostUrl || lanLobbyState.hostUrl;
        lanLobbyState.phase = 'hosting';
        lanLobbyState.errorMessage = null;
        refreshHostQrCode(lanLobbyState.hostUrl);
        break;

      case 'peer_joined':
        audio.playUiConfirm(true);
        openSelectScreen(role === 'host' ? 'lan_host' : 'lan_client');
        break;

      case 'peer_left':
        audio.playUiDisabled();
        openLanLobby('O outro jogador desconectou da sala LAN.');
        break;

      case 'error':
        audio.playUiDisabled();
        openLanLobby(msg.message);
        break;

      case 'select_sync':
        if (role === 'client') {
          const prevP1 = selectState.p1Index;
          const prevP2 = selectState.p2Index;
          selectState.p1Index = msg.p1Index % roster.length;
          selectState.p2Index = msg.p2Index % roster.length;
          selectState.p1Ready = msg.p1Ready;
          selectState.p2Ready = msg.p2Ready;
          if (selectState.p2Index !== prevP2) {
            focusCarouselOnIndex(selectState.p2Index, 2);
          } else if (selectState.p1Index !== prevP1) {
            focusCarouselOnIndex(selectState.p1Index, 1);
          }
        }
        break;

      case 'client_select_action':
        if (role === 'host' && screen === 'select') {
          if (msg.action === 'prev' && !selectState.p2Ready) {
            selectState.p2Index = cycleIndex(selectState.p2Index, -1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
          } else if (msg.action === 'next' && !selectState.p2Ready) {
            selectState.p2Index = cycleIndex(selectState.p2Index, 1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
          } else if (msg.action === 'toggle_ready') {
            selectState.p2Ready = !selectState.p2Ready;
            audio.playUiConfirm(selectState.p2Ready);
          }
          syncSelectToClient();
          if (selectState.p1Ready && selectState.p2Ready) {
            startMatch();
          }
        }
        break;

      case 'match_start':
        if (role === 'client') {
          selectState.p1Index = msg.p1Index % roster.length;
          selectState.p2Index = msg.p2Index % roster.length;
          state = createInitialGameState(getSelectedProfiles());
          p2PunchQueued = false;
          screen = 'match';
          if (state.introPortalTimer > 0) {
            audio.playTimeWarp();
          }
          audio.playBell();
          playMatchNemesisIntros(msg.p1IntroReaction, msg.p2IntroReaction);
        }
        break;

      case 'back_to_select':
        if (role === 'client') {
          openSelectScreen('lan_client');
        }
        break;

      case 'client_input':
        if (role === 'host') {
          remoteClientMoveX = Math.sign(msg.moveX);
          remoteClientMoveY = Math.sign(msg.moveY);
          if (msg.punchPressed) {
            remoteClientPunchQueued = true;
          }
          if (msg.specialPressed) {
            remoteClientSpecialQueued = true;
          }
        }
        break;

      case 'state_sync':
        if (role === 'client' && screen === 'match') {
          state = msg.state;
          audio.playEvents(state.events);
        }
        break;

      case 'post_fight_sync':
        if (role === 'client') {
          postFightState = {
            ...msg.postFight,
            mode: 'lan_client',
            animTime: 0,
          };
          screen = 'post_fight';
          audio.playVictoryTheme(postFightState.winnerId === 0);
        }
        break;
    }
  };

  const connectLan = (role: LanRole, customAddress?: string): void => {
    lanLobbyState.errorMessage = null;
    lanLobbyState.statusMessage = null;
    lanLobbyState.phase = role === 'host' ? 'hosting' : 'connecting';
    if (role === 'host') {
      refreshHostQrCode(lanLobbyState.hostUrl);
    }

    lanSession.connect(
      role,
      {
        onMessage: (msg) => handleLanMessage(role, msg),
        onClose: (reason) => {
          if (screen === 'lan_lobby' || selectState.mode === 'lan_host' || selectState.mode === 'lan_client') {
            openLanLobby(reason);
          }
        },
      },
      customAddress
    );
  };

  void loadFightersRoster().then((loaded) => {
    allFighters = loaded;
    const playable = getPlayableFighters(loaded, isCrabUnlocked, isAtariUnlocked);
    if (playable.length >= 2) {
      roster = playable;
    }
    selectState.p1Index = selectState.p1Index % roster.length;
    selectState.p2Index = selectState.p2Index % roster.length;
    assets.preloadRoster(allFighters);
  });

  const confirmPodiumAction = (): void => {
    const choice = tournamentState.podiumSelectedButton;
    if (choice === 0) {
      // Ver Chaves Completas
      audio.playUiConfirm(true);
      screen = 'tournament_bracket';
    } else if (choice === 1) {
      // Novo Campeonato (Mesmos Jogadores)
      if (tournamentState.mode === 'lan_client') {
        audio.playUiDisabled();
        return;
      }
      startTournamentBracket(tournamentState);
      screen = 'tournament_bracket';
      audio.playBell();
      broadcastTournamentSync();
    } else {
      // Voltar ao Menu Inicial
      audio.playUiConfirm(false);
      openMenu();
    }
  };

  const confirmMenuItem = (): void => {
    if (menuState.selectedIndex === 0) {
      audio.playUiConfirm(true);
      openSelectScreen('story');
    } else if (menuState.selectedIndex === 1) {
      audio.playUiConfirm(true);
      openSelectScreen('roguelite');
    } else if (menuState.selectedIndex === 2) {
      audio.playUiConfirm(true);
      openSelectScreen('1p_cpu');
    } else if (menuState.selectedIndex === 3) {
      if (touchController.isNativeTouchDevice && gamepads.getConnectedPads().length === 0) {
        audio.playUiDisabled();
        menuState.noticeText =
          '2P Local no celular requer controles USB/Bluetooth! Use 1P vs CPU ou LAN.';
        menuState.noticeTimer = 4.5;
        return;
      }
      audio.playUiConfirm(true);
      openSelectScreen('2p_local');
    } else if (menuState.selectedIndex === 4) {
      audio.playUiConfirm(true);
      openLanLobby(null);
    } else {
      audio.playUiConfirm(true);
      openTournament(menuState.tournamentSubmode);
    }
  };

  const startQrScanToJoin = (): void => {
    lanLobbyState.errorMessage = null;
    lanLobbyState.statusMessage = 'Abrindo leitor de QR Code...';
    void scanLanQrCode().then(({ address, error }) => {
      if (address) {
        audio.playUiConfirm(true);
        lanLobbyState.statusMessage = `QR lido! Conectando a ${address}...`;
        connectLan('client', address);
      } else {
        lanLobbyState.statusMessage = null;
        if (error) {
          lanLobbyState.errorMessage = error;
        }
      }
    });
  };

  registerLanDeepLinkListener((address) => {
    openLanLobby(null);
    lanLobbyState.statusMessage = `Abrindo sala LAN via Deep Link (${address})...`;
    connectLan('client', address);
  });

  // Botão físico/gesto Voltar do Android: pausa durante o combate e navega de volta nos menus
  const handleAndroidBackButton = (): void => {
    audio.unlock();
    if (screen === 'match') {
      if (selectState.mode !== 'lan_client' && state.status === 'playing') {
        state.status = 'paused';
        audio.playUiConfirm(false);
      } else if (state.status === 'paused') {
        state.status = 'playing';
        audio.playUiConfirm(true);
      } else if (selectState.mode === 'lan_client') {
        openLanLobby(null);
      }
      return;
    }

    if (screen === 'menu') {
      if (menuState.changelogOpen) {
        menuState.changelogOpen = false;
        audio.playUiConfirm(false);
        return;
      }
      if (Capacitor.isNativePlatform()) {
        void CapacitorApp.exitApp();
      }
      return;
    }

    if (screen === 'select') {
      handleSelectBack();
      return;
    }

    if (screen === 'post_fight' && postFightState) {
      if (
        postFightState.mode === 'tournament_local' ||
        postFightState.mode === 'tournament_lan_host'
      ) {
        finalizeTournamentPostFight();
      } else if (postFightState.mode === 'story') {
        openMenu();
      } else if (postFightState.mode === 'lan_host') {
        lanSession.send({ type: 'back_to_select' });
        openSelectScreen('lan_host');
      } else if (postFightState.mode === 'lan_client') {
        openLanLobby(null);
      } else {
        openSelectScreen(selectState.mode);
      }
      return;
    }

    if (screen === 'lan_lobby') {
      if (lanLobbyState.phase !== 'choose') openLanLobby(null);
      else openMenu();
      return;
    }

    if (screen === 'story_map') {
      audio.stopPlaneFlight();
      audio.playUiConfirm(false);
      openMenu();
      return;
    }

    if (
      screen === 'story_continue' ||
      screen === 'story_ending' ||
      screen === 'story_real_ending' ||
      screen === 'tournament_setup' ||
      screen === 'tournament_bracket' ||
      screen === 'tournament_podium'
    ) {
      audio.playUiConfirm(false);
      openMenu();
      return;
    }

    if (screen === 'roguelite_perm_shop') {
      audio.playUiConfirm(false);
      openSelectScreen('roguelite');
      return;
    }

    if (screen === 'roguelite_summary' || screen === 'roguelite_shop') {
      if (activeRogueliteRun) {
        const fighterId = activeRogueliteRun.fighterId;
        const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
        const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
        const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, false);
        activeRogueliteRun = null;
        audio.playUiConfirm(false);
        openRoguelitePermShop(fighterId, {
          completedRun: false,
          stagesCleared,
          nemesisDefeated,
          creditsEarned,
        });
      } else {
        openMenu();
      }
      return;
    }

    if (screen === 'tournament_vs') {
      if (tournamentState.mode === 'lan_client') openMenu();
      else screen = 'tournament_bracket';
    }
  };

  if (Capacitor.isNativePlatform()) {
    void CapacitorApp.addListener('backButton', () => {
      handleAndroidBackButton();
    }).catch(() => {});
  }

  const confirmLanLobbyItem = (): void => {
    if (lanLobbyState.phase !== 'choose') return;
    if (lanLobbyState.selectedIndex === 0) {
      audio.playUiConfirm(true);
      connectLan('host');
    } else if (lanLobbyState.selectedIndex === 1) {
      const entered = window.prompt(
        'Endereço do Host LAN (ex: 192.168.1.15:8080):',
        lanLobbyState.hostUrl
      );
      if (entered && entered.trim()) {
        audio.playUiConfirm(true);
        connectLan('client', entered.trim());
      }
    } else {
      audio.playUiConfirm(true);
      startQrScanToJoin();
    }
  };

  const resolveDebugPlayerFighter = (): FighterProfile => {
    if (storyState) {
      return storyState.playerFighter;
    }
    if (screen === 'select' || screen === 'match') {
      return roster[selectState.p1Index % roster.length];
    }
    return roster.find((f) => f.id === 'bigode') ?? roster[0];
  };

  const triggerDevWarpAction = (actionId: 1 | 2 | 3 | 4 | 5): void => {
    if (!IS_DEV_DEBUG) return;
    devWarpMenuOpen = false;
    lanSession.disconnect();
    tournamentLan.disconnect();
    activeTournamentMatchId = null;
    selectState.mode = 'story';
    const playerFighter = resolveDebugPlayerFighter();

    if (actionId === 1 || actionId === 2 || actionId === 3) {
      const startBossIndex = (actionId - 1) as 0 | 1 | 2;
      storyState = createUnderworldWarpStoryState(playerFighter, roster, allFighters, startBossIndex);
      audio.playUiConfirm(true);
      openStoryMapTransition();
      return;
    }

    storyState = createEndingPreviewStoryState(playerFighter, roster, allFighters, actionId === 4);
    openStoryEnding();
  };

  const handleSelectConfirmStory = (): void => {
    const playerFighter = roster[selectState.p1Index % roster.length];
    storyState = createStoryState(playerFighter, roster, allFighters);
    selectState.p1Ready = true;
    selectState.p2Ready = true;
    audio.playUiConfirm(true);
    openStoryMapTransition();
  };

  const handleSelectConfirm1P = (): void => {
    if (!selectState.p1Ready) {
      selectState.p1Ready = true;
      audio.playUiConfirm(true);
    } else if (!selectState.p2Ready) {
      selectState.p2Ready = true;
      audio.playUiConfirm(true);
      startMatch();
    }
  };

  const handleSelectBack = (): void => {
    if (selectState.mode === 'lan_host' || selectState.mode === 'lan_client') {
      audio.playUiConfirm(false);
      openLanLobby(null);
      return;
    }
    if (selectState.mode === '1p_cpu' && selectState.p1Ready) {
      selectState.p1Ready = false;
      selectState.p2Ready = false;
      audio.playUiConfirm(false);
    } else {
      audio.playUiConfirm(false);
      openMenu();
    }
  };

  window.addEventListener('keydown', (event: KeyboardEvent) => {
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }

    audio.unlock();

    if (event.repeat) {
      return;
    }

    pressedKeys.add(event.code);

    if (event.code === 'KeyM') {
      audio.toggleMute();
      syncMuteButton();
      return;
    }

    // ------------------------------------------------------------------
    // FERRAMENTAS OCULTAS DE DEPURAÇÃO (APENAS EM DEV — INATIVO EM PROD)
    // ------------------------------------------------------------------
    if (IS_DEV_DEBUG) {
      if (event.code === 'F9') {
        event.preventDefault();
        devWarpMenuOpen = !devWarpMenuOpen;
        audio.playUiMove();
        return;
      }
      if (devWarpMenuOpen) {
        const digitMap: Record<string, 1 | 2 | 3 | 4 | 5> = {
          Digit1: 1,
          Numpad1: 1,
          Digit2: 2,
          Numpad2: 2,
          Digit3: 3,
          Numpad3: 3,
          Digit4: 4,
          Numpad4: 4,
          Digit5: 5,
          Numpad5: 5,
        };
        const actionId = digitMap[event.code];
        if (actionId) {
          event.preventDefault();
          triggerDevWarpAction(actionId);
          return;
        }
      }
      if (screen === 'match' && state.status === 'playing') {
        if (event.code === 'F10') {
          event.preventDefault();
          state.fighters[0].score = 100;
          state.status = 'ko';
          state.winnerId = 1;
          state.winReason = 'ko';
          state.matchEndDelay = 0.25;
          audio.playKoBellSequence();
          return;
        }
        if (event.code === 'F11') {
          event.preventDefault();
          state.fighters[0].specialMeter = 100;
          state.fighters[0].isSpecialReady = true;
          audio.playUiConfirm(true);
          return;
        }
      }
    }

    // ------------------------------------------------------------------
    // 1. MENU INICIAL
    // ------------------------------------------------------------------
    // Ferramenta rápida de calibração de coordenadas no Mapa-Múndi (dev)
    // Clique sobre o mapa durante a transição do Modo História para obter { x, y } normalizados no console.
    if (screen === 'story_map') {
      if (event.code === 'Escape') {
        audio.stopPlaneFlight();
        audio.playUiConfirm(false);
        openMenu();
        return;
      }
      if (event.code === 'Space' || event.code === 'Enter') {
        audio.stopPlaneFlight();
        audio.playUiConfirm(true);
        startStoryStageMatch();
        return;
      }
      return;
    }

    if (screen === 'story_continue' && storyState && storyContinueState) {
      if (storyContinueState.gameOver) {
        if (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape') {
          openMenu();
        }
        return;
      }
      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        openMenu();
        return;
      }
      if (event.code === 'Space' || event.code === 'Enter') {
        recordStoryContinue(storyState);
        audio.playUiConfirm(true);
        startStoryStageMatch();
        return;
      }
      return;
    }

    if (screen === 'story_ending' || screen === 'story_real_ending') {
      if (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape') {
        audio.playUiConfirm(true);
        openMenu();
      }
      return;
    }

    if (screen === 'roguelite_summary' && activeRogueliteRun && lastRogueliteBreakdown) {
      if (event.code === 'ArrowLeft' || event.code === 'KeyA' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        rogueliteSummarySelected = rogueliteSummarySelected === 0 ? 1 : 0;
        audio.playUiMove();
        return;
      }
      if (event.code === 'ArrowRight' || event.code === 'KeyD' || event.code === 'ArrowDown' || event.code === 'KeyS') {
        rogueliteSummarySelected = rogueliteSummarySelected === 0 ? 1 : 0;
        audio.playUiMove();
        return;
      }
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        confirmRogueliteSummaryAction();
        return;
      }
      if (event.code === 'Escape') {
        const fighterId = activeRogueliteRun.fighterId;
        const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
        const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
        const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, false);
        activeRogueliteRun = null;
        audio.playUiConfirm(false);
        openRoguelitePermShop(fighterId, {
          completedRun: false,
          stagesCleared,
          nemesisDefeated,
          creditsEarned,
        });
      }
      return;
    }

    if (screen === 'roguelite_shop' && activeRogueliteRun) {
      const profile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      const layout = getRogueliteTempShopLayout(
        activeRogueliteRun.currentShopOfferIds,
        profile.permanentUpgrades.rerollUnlocked
      );
      const totalItems = layout.cards.length + (layout.rerollBtn ? 2 : 1);
      if (event.code === 'ArrowLeft' || event.code === 'KeyA' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        rogueliteTempShopSelected = (rogueliteTempShopSelected - 1 + totalItems) % totalItems;
        audio.playUiMove();
        return;
      }
      if (event.code === 'ArrowRight' || event.code === 'KeyD' || event.code === 'ArrowDown' || event.code === 'KeyS') {
        rogueliteTempShopSelected = (rogueliteTempShopSelected + 1) % totalItems;
        audio.playUiMove();
        return;
      }
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        confirmRogueliteTempShopAction();
        return;
      }
      if (event.code === 'Escape') {
        const fighterId = activeRogueliteRun.fighterId;
        const stagesCleared = activeRogueliteRun.opponentsDefeated.length;
        const nemesisDefeated = activeRogueliteRun.nemesisDefeatedCount;
        const { creditsEarned } = finalizeRogueliteRun(activeRogueliteRun, false);
        activeRogueliteRun = null;
        audio.playUiConfirm(false);
        openRoguelitePermShop(fighterId, {
          completedRun: false,
          stagesCleared,
          nemesisDefeated,
          creditsEarned,
        });
      }
      return;
    }

    if (screen === 'roguelite_perm_shop') {
      const layout = getRoguelitePermShopLayout(Boolean(rogueliteEndRunSummary));
      const totalItems = layout.cards.length + 2;
      if (event.code === 'ArrowLeft' || event.code === 'KeyA' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        roguelitePermShopSelected = (roguelitePermShopSelected - 1 + totalItems) % totalItems;
        audio.playUiMove();
        return;
      }
      if (event.code === 'ArrowRight' || event.code === 'KeyD' || event.code === 'ArrowDown' || event.code === 'KeyS') {
        roguelitePermShopSelected = (roguelitePermShopSelected + 1) % totalItems;
        audio.playUiMove();
        return;
      }
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        confirmRoguelitePermShopAction();
        return;
      }
      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        openSelectScreen('roguelite');
      }
      return;
    }

    if (screen === 'menu') {
      if (event.code === 'KeyN') {
        menuState.changelogOpen = !menuState.changelogOpen;
        if (menuState.changelogOpen) menuState.changelogIndex = 0;
        audio.playUiConfirm(menuState.changelogOpen);
        return;
      }

      if (menuState.changelogOpen) {
        if (
          event.code === 'Escape' ||
          event.code === 'Space' ||
          event.code === 'Enter' ||
          event.code === 'NumpadEnter'
        ) {
          menuState.changelogOpen = false;
          audio.playUiConfirm(false);
          return;
        }
        if (
          (event.code === 'ArrowLeft' || event.code === 'KeyA') &&
          changelogData.releases.length > 1
        ) {
          menuState.changelogIndex =
            (menuState.changelogIndex - 1 + changelogData.releases.length) %
            changelogData.releases.length;
          audio.playUiMove();
          return;
        }
        if (
          (event.code === 'ArrowRight' || event.code === 'KeyD') &&
          changelogData.releases.length > 1
        ) {
          menuState.changelogIndex =
            (menuState.changelogIndex + 1) % changelogData.releases.length;
          audio.playUiMove();
          return;
        }
        return;
      }

      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        menuState.selectedIndex =
          (menuState.selectedIndex - 1 + MENU_ITEM_COUNT) % MENU_ITEM_COUNT;
        audio.playUiMove();
        return;
      }
      if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        menuState.selectedIndex = (menuState.selectedIndex + 1) % MENU_ITEM_COUNT;
        audio.playUiMove();
        return;
      }
      if (
        menuState.selectedIndex === 2 &&
        (event.code === 'ArrowLeft' ||
          event.code === 'ArrowRight' ||
          event.code === 'KeyA' ||
          event.code === 'KeyD')
      ) {
        const delta = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1 : 1;
        menuState.difficulty = cycleDifficulty(menuState.difficulty, delta);
        audio.playUiMove();
        return;
      }
      if (menuState.selectedIndex === 5) {
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
          menuState.tournamentSubmode = cycleTournamentSubmode(menuState.tournamentSubmode, -1);
          audio.playUiMove();
          return;
        }
        if (event.code === 'ArrowRight' || event.code === 'KeyD') {
          menuState.tournamentSubmode = cycleTournamentSubmode(menuState.tournamentSubmode, 1);
          audio.playUiMove();
          return;
        }
      }
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        confirmMenuItem();
      }
      return;
    }

    // ------------------------------------------------------------------
    // 1B. MODO CAMPEONATO — LOBBY DE INSCRIÇÃO
    // ------------------------------------------------------------------
    if (screen === 'tournament_setup') {
      const slot = tournamentState.participants[tournamentState.selectedSlot];

      if (tournamentState.editingName && slot) {
        if (event.code === 'Escape' || event.code === 'Enter' || event.code === 'NumpadEnter') {
          tournamentState.editingName = false;
          if (!slot.name.trim()) {
            slot.name = `Jogador ${slot.slotIndex + 1}`;
          }
          audio.playUiConfirm(true);
          if (tournamentState.mode === 'lan_host') {
            broadcastTournamentSync();
          } else if (tournamentState.mode === 'lan_client') {
            tournamentLan.send({
              type: 'tournament_claim_slot',
              slotIndex: slot.slotIndex,
              name: slot.name,
              fighterId: slot.fighterId,
              fighterIndex: slot.fighterIndex,
              ready: true,
            });
          }
          return;
        }
        if (event.code === 'Backspace') {
          slot.name = slot.name.slice(0, -1);
          return;
        }
        if (event.key.length === 1 && slot.name.length < 16) {
          slot.name += event.key;
        }
        return;
      }

      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        openMenu();
        return;
      }

      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        tournamentState.selectedSlot =
          (tournamentState.selectedSlot - 1 + tournamentState.participants.length) %
          tournamentState.participants.length;
        audio.playUiMove();
        return;
      }
      if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        tournamentState.selectedSlot =
          (tournamentState.selectedSlot + 1) % tournamentState.participants.length;
        audio.playUiMove();
        return;
      }

      if (
        slot &&
        (event.code === 'ArrowLeft' ||
          event.code === 'KeyA' ||
          event.code === 'ArrowRight' ||
          event.code === 'KeyD')
      ) {
        const delta = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1 : 1;
        const canEdit =
          tournamentState.mode !== 'lan_client' ||
          !slot.peerId ||
          slot.peerId === tournamentState.myPeerId;
        if (canEdit) {
          slot.fighterIndex = cycleIndex(slot.fighterIndex, delta);
          slot.fighterId = roster[slot.fighterIndex].id;
          audio.playUiMove();
          if (tournamentState.mode === 'lan_host') {
            broadcastTournamentSync();
          } else if (
            tournamentState.mode === 'lan_client' &&
            slot.peerId === tournamentState.myPeerId
          ) {
            tournamentLan.send({
              type: 'tournament_claim_slot',
              slotIndex: slot.slotIndex,
              name: slot.name,
              fighterId: slot.fighterId,
              fighterIndex: slot.fighterIndex,
              ready: true,
            });
          }
        }
        return;
      }

      if (slot && event.code === 'KeyN') {
        const canEdit =
          tournamentState.mode !== 'lan_client' ||
          !slot.peerId ||
          slot.peerId === tournamentState.myPeerId;
        if (canEdit) {
          if (slot.kind === 'lan' && !slot.peerId) {
            slot.name = '';
          }
          tournamentState.editingName = true;
          audio.playUiMove();
        }
        return;
      }

      if (tournamentState.mode === 'lan_client' && event.code === 'KeyE') {
        const entered = window.prompt(
          'Endereço do Host do Campeonato LAN (ex: 192.168.1.15:8080):',
          tournamentState.hostUrl
        );
        if (entered && entered.trim()) {
          openTournament('lan_client', entered.trim());
        }
        return;
      }

      if (tournamentState.mode !== 'lan_client') {
        if (
          event.code === 'Minus' ||
          event.code === 'BracketLeft' ||
          event.code === 'NumpadSubtract'
        ) {
          resizeTournamentSlots(tournamentState, tournamentState.targetCount - 1, roster);
          audio.playUiMove();
          broadcastTournamentSync();
          return;
        }
        if (
          event.code === 'Equal' ||
          event.code === 'BracketRight' ||
          event.code === 'NumpadAdd'
        ) {
          resizeTournamentSlots(tournamentState, tournamentState.targetCount + 1, roster);
          audio.playUiMove();
          broadcastTournamentSync();
          return;
        }
        if (slot && event.code === 'KeyC') {
          if (slot.kind === 'human') {
            slot.kind = 'cpu';
            slot.name = `CPU ${slot.slotIndex + 1}`;
            slot.peerId = undefined;
          } else if (slot.kind === 'cpu' && tournamentState.mode === 'lan_host') {
            slot.kind = 'lan';
            slot.name = `Vaga LAN ${slot.slotIndex + 1}`;
            slot.peerId = undefined;
          } else {
            slot.kind = 'human';
            slot.name = `Jogador ${slot.slotIndex + 1}`;
            slot.peerId = undefined;
          }
          audio.playUiMove();
          broadcastTournamentSync();
          return;
        }
        if (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space') {
          startTournamentBracket(tournamentState);
          screen = 'tournament_bracket';
          audio.playBell();
          broadcastTournamentSync();
        }
      } else if (
        slot &&
        (event.code === 'Enter' || event.code === 'NumpadEnter' || event.code === 'Space')
      ) {
        if (!slot.peerId || slot.peerId === tournamentState.myPeerId) {
          const cleanName =
            slot.name.startsWith('Vaga LAN') || !slot.name.trim()
              ? `LAN #${slot.slotIndex + 1}`
              : slot.name;
          slot.name = cleanName;
          tournamentLan.send({
            type: 'tournament_claim_slot',
            slotIndex: slot.slotIndex,
            name: cleanName,
            fighterId: slot.fighterId,
            fighterIndex: slot.fighterIndex,
            ready: true,
          });
          audio.playUiConfirm(true);
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 1C. MODO CAMPEONATO — TELA DE CHAVES (BRACKET)
    // ------------------------------------------------------------------
    if (screen === 'tournament_bracket') {
      if (tournamentState.phase === 'champion') {
        if (
          event.code === 'Escape' ||
          P1_PUNCH_CODES.has(event.code) ||
          P2_PUNCH_CODES.has(event.code)
        ) {
          audio.playUiConfirm(true);
          screen = 'tournament_podium';
        }
        return;
      }

      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        if (tournamentState.mode !== 'lan_client') {
          tournamentState.phase = 'setup';
          screen = 'tournament_setup';
          broadcastTournamentSync();
        } else {
          openMenu();
        }
        return;
      }

      if (tournamentState.mode !== 'lan_client') {
        if (
          event.code === 'KeyR' &&
          tournamentState.phase === 'bracket' &&
          tournamentState.matchCounter === 0
        ) {
          startTournamentBracket(tournamentState);
          audio.playUiMove();
          broadcastTournamentSync();
          return;
        }
        if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
          openTournamentVs();
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 1D. MODO CAMPEONATO — TELA DE ANÚNCIO "VS"
    // ------------------------------------------------------------------
    if (screen === 'tournament_vs') {
      if (event.code === 'Escape') {
        if (tournamentState.mode !== 'lan_client') {
          audio.playUiConfirm(false);
          screen = 'tournament_bracket';
          broadcastTournamentSync();
        }
        return;
      }
      if (
        tournamentState.mode !== 'lan_client' &&
        (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code))
      ) {
        launchTournamentFight();
      }
      return;
    }

    // ------------------------------------------------------------------
    // 1E. MODO CAMPEONATO — TELA DE PÓDIO E CERIMÔNIA DE ENCERRAMENTO
    // ------------------------------------------------------------------
    if (screen === 'tournament_podium') {
      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        openMenu();
        return;
      }
      if (
        event.code === 'ArrowLeft' ||
        event.code === 'KeyA' ||
        event.code === 'ArrowUp' ||
        event.code === 'KeyW'
      ) {
        tournamentState.podiumSelectedButton = (tournamentState.podiumSelectedButton + 2) % 3;
        audio.playUiMove();
        return;
      }
      if (
        event.code === 'ArrowRight' ||
        event.code === 'KeyD' ||
        event.code === 'ArrowDown' ||
        event.code === 'KeyS'
      ) {
        tournamentState.podiumSelectedButton = (tournamentState.podiumSelectedButton + 1) % 3;
        audio.playUiMove();
        return;
      }
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        confirmPodiumAction();
      }
      return;
    }

    // ------------------------------------------------------------------
    // 2. LOBBY MULTIPLAYER LAN
    // ------------------------------------------------------------------
    if (screen === 'lan_lobby') {
      if (event.code === 'Escape') {
        audio.playUiConfirm(false);
        if (lanLobbyState.phase !== 'choose') {
          openLanLobby(null);
        } else {
          openMenu();
        }
        return;
      }

      if (lanLobbyState.phase === 'choose') {
        if (event.code === 'ArrowUp' || event.code === 'KeyW') {
          lanLobbyState.selectedIndex = (lanLobbyState.selectedIndex + 2) % 3;
          audio.playUiMove();
          return;
        }
        if (event.code === 'ArrowDown' || event.code === 'KeyS') {
          lanLobbyState.selectedIndex = (lanLobbyState.selectedIndex + 1) % 3;
          audio.playUiMove();
          return;
        }
        if (event.code === 'KeyE') {
          const entered = window.prompt(
            'Endereço do Host LAN (ex: 192.168.1.15:8080):',
            lanLobbyState.hostUrl
          );
          if (entered && entered.trim()) {
            audio.playUiConfirm(true);
            connectLan('client', entered.trim());
          }
          return;
        }
        if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
          confirmLanLobbyItem();
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // 3. SELEÇÃO DE LUTADORES
    // ------------------------------------------------------------------
    if (screen === 'select') {
      const konamiToken = konamiDetector.mapKeyboardCode(event.code);
      if (konamiToken) {
        const res = konamiDetector.push(konamiToken);
        if (res.completed) {
          triggerKonamiCrabUnlock();
          return;
        }
        if (res.consumed) {
          return;
        }
      }

      if (event.code === 'Escape') {
        handleSelectBack();
        return;
      }

      if (event.code === 'KeyQ' || event.code === 'PageUp') {
        scrollCarouselByPage(-1);
        audio.playUiMove();
        return;
      }
      if (event.code === 'KeyE' || event.code === 'PageDown') {
        scrollCarouselByPage(1);
        audio.playUiMove();
        return;
      }

      const moveLeft = event.code === 'KeyA' || event.code === 'ArrowLeft';
      const moveRight = event.code === 'KeyD' || event.code === 'ArrowRight';
      const anyConfirm = P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code);

      if (selectState.mode === 'lan_host') {
        if (!selectState.p1Ready) {
          if (moveLeft) {
            selectState.p1Index = cycleIndex(selectState.p1Index, -1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            syncSelectToClient();
            return;
          }
          if (moveRight) {
            selectState.p1Index = cycleIndex(selectState.p1Index, 1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            syncSelectToClient();
            return;
          }
        }
        if (anyConfirm) {
          selectState.p1Ready = !selectState.p1Ready;
          audio.playUiConfirm(selectState.p1Ready);
          syncSelectToClient();
          if (selectState.p1Ready && selectState.p2Ready) {
            startMatch();
          }
        }
        return;
      }

      if (selectState.mode === 'lan_client') {
        if (moveLeft) {
          lanSession.send({ type: 'client_select_action', action: 'prev' });
          audio.playUiMove();
          return;
        }
        if (moveRight) {
          lanSession.send({ type: 'client_select_action', action: 'next' });
          audio.playUiMove();
          return;
        }
        if (anyConfirm) {
          lanSession.send({ type: 'client_select_action', action: 'toggle_ready' });
          audio.playUiConfirm(!selectState.p2Ready);
        }
        return;
      }

      if (selectState.mode === 'story') {
        if (moveLeft) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          selectState.p2Index = (selectState.p1Index + 1) % roster.length;
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
        if (moveRight) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          selectState.p2Index = (selectState.p1Index + 1) % roster.length;
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
        if (anyConfirm) {
          handleSelectConfirmStory();
        }
        return;
      }

      if (selectState.mode === 'roguelite') {
        if (moveLeft) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
        if (moveRight) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
        if (
          event.code === 'ArrowUp' ||
          event.code === 'ArrowDown' ||
          event.code === 'KeyW' ||
          event.code === 'KeyS'
        ) {
          selectState.rogueliteActionIndex = selectState.rogueliteActionIndex === 1 ? 0 : 1;
          audio.playUiMove();
          return;
        }
        if (anyConfirm) {
          const picked = roster[selectState.p1Index % roster.length];
          audio.playUiConfirm(true);
          if ((selectState.rogueliteActionIndex ?? 0) === 1) {
            openRoguelitePermShop(picked.id, null);
          } else {
            startNewRogueliteRun(picked.id);
          }
        }
        return;
      }

      if (selectState.mode === '1p_cpu') {
        const toggleDiff =
          event.code === 'KeyW' ||
          event.code === 'KeyS' ||
          event.code === 'ArrowUp' ||
          event.code === 'ArrowDown';

        if (!selectState.p1Ready) {
          if (moveLeft) {
            selectState.p1Index = cycleIndex(selectState.p1Index, -1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            return;
          }
          if (moveRight) {
            selectState.p1Index = cycleIndex(selectState.p1Index, 1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            return;
          }
        } else if (!selectState.p2Ready) {
          if (moveLeft) {
            selectState.p2Index = cycleIndex(selectState.p2Index, -1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
            return;
          }
          if (moveRight) {
            selectState.p2Index = cycleIndex(selectState.p2Index, 1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
            return;
          }
          if (toggleDiff) {
            const delta = event.code === 'KeyW' || event.code === 'ArrowUp' ? -1 : 1;
            selectState.difficulty = cycleDifficulty(selectState.difficulty, delta);
            menuState.difficulty = selectState.difficulty;
            audio.playUiMove();
            return;
          }
        }

        if (anyConfirm) {
          handleSelectConfirm1P();
        }
        return;
      }

      // Modo 2P Local na seleção
      if (!selectState.p1Ready) {
        if (event.code === 'KeyA' || event.code === 'KeyW') {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
        if (event.code === 'KeyD' || event.code === 'KeyS') {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
          return;
        }
      }

      if (!selectState.p2Ready) {
        if (event.code === 'ArrowLeft' || event.code === 'ArrowUp') {
          selectState.p2Index = cycleIndex(selectState.p2Index, -1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
          return;
        }
        if (event.code === 'ArrowRight' || event.code === 'ArrowDown') {
          selectState.p2Index = cycleIndex(selectState.p2Index, 1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
          return;
        }
      }

      if (P1_PUNCH_CODES.has(event.code)) {
        selectState.p1Ready = !selectState.p1Ready;
        audio.playUiConfirm(selectState.p1Ready);
        if (selectState.p1Ready && selectState.p2Ready) {
          startMatch();
        }
        return;
      }

      if (P2_PUNCH_CODES.has(event.code)) {
        selectState.p2Ready = !selectState.p2Ready;
        audio.playUiConfirm(selectState.p2Ready);
        if (selectState.p1Ready && selectState.p2Ready) {
          startMatch();
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // ------------------------------------------------------------------
    // 3.5. TELA PÓS-LUTA (VICTORY / DEFEAT - STREET FIGHTER II)
    // ------------------------------------------------------------------
    if (screen === 'post_fight' && postFightState) {
      if (event.code === 'Escape') {
        if (postFightState.mode === 'tournament_local' || postFightState.mode === 'tournament_lan_host') {
          finalizeTournamentPostFight();
        } else if (postFightState.mode === 'tournament_lan_client') {
          openMenu();
        } else if (postFightState.mode === 'lan_host') {
          lanSession.send({ type: 'back_to_select' });
          openSelectScreen('lan_host');
        } else if (postFightState.mode === 'lan_client') {
          openLanLobby(null);
        } else {
          openSelectScreen(selectState.mode);
        }
        return;
      }

      if (
        (postFightState.mode === 'local' || postFightState.mode === 'lan_host') &&
        event.code === 'KeyR'
      ) {
        audio.playUiConfirm(true);
        startMatch();
        return;
      }

      if (
        postFightState.mode === 'story' ||
        postFightState.mode === 'roguelite' ||
        postFightState.mode === 'local' ||
        postFightState.mode === 'lan_host'
      ) {
        const optionCount =
          postFightState.mode === 'story' || postFightState.mode === 'roguelite' ? 2 : 3;
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
          postFightState.selectedOption =
            (postFightState.selectedOption + optionCount - 1) % optionCount;
          audio.playUiMove();
          return;
        }
        if (event.code === 'ArrowRight' || event.code === 'KeyD') {
          postFightState.selectedOption = (postFightState.selectedOption + 1) % optionCount;
          audio.playUiMove();
          return;
        }
      }

      if (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter') {
        confirmPostFightOption();
      }
      return;
    }

    // ------------------------------------------------------------------
    // 4. LUTA EM ANDAMENTO
    // ------------------------------------------------------------------
    if (event.code === 'Escape') {
      if (activeTournamentMatchId) {
        if (tournamentState.mode === 'lan_client') {
          openMenu();
        } else {
          activeTournamentMatchId = null;
          screen = 'tournament_bracket';
          broadcastTournamentSync();
        }
        return;
      }
      if (selectState.mode === 'lan_host') {
        lanSession.send({ type: 'back_to_select' });
        openSelectScreen('lan_host');
      } else if (selectState.mode === 'lan_client') {
        openLanLobby(null);
      } else {
        openSelectScreen(selectState.mode);
      }
      return;
    }

    if (event.code === 'KeyR' && selectState.mode !== 'lan_client' && !activeTournamentMatchId) {
      startMatch();
      return;
    }

    if (event.code === 'KeyP' && selectState.mode !== 'lan_client') {
      if (state.status === 'playing') {
        state.status = 'paused';
      } else if (state.status === 'paused') {
        state.status = 'playing';
      }
      return;
    }

    if (
      selectState.mode !== 'lan_client' &&
      (state.status === 'ko' || state.status === 'timeup') &&
      state.matchEndDelay <= 0 &&
      (event.code === 'Space' || event.code === 'Enter' || event.code === 'NumpadEnter')
    ) {
      if (activeTournamentMatchId) {
        const [f1, f2] = state.fighters;
        const winnerSlot: 1 | 2 = state.winnerId === 2 ? 2 : 1;
        const endedByKo = state.winReason === 'ko';
        recordTournamentMatchResult(
          tournamentState,
          activeTournamentMatchId,
          winnerSlot,
          f1.score,
          f2.score,
          endedByKo
        );
        activeTournamentMatchId = null;
        activeMatchIsGrandFinal = false;
        grandFinalBannerTimer = 0;

        if (tournamentState.phase === 'champion') {
          screen = 'tournament_podium';
          audio.playChampionFanfare();
        } else {
          screen = 'tournament_bracket';
        }
        broadcastTournamentSync();
        return;
      }
      startMatch();
      return;
    }

    if (activeTournamentMatchId && tournamentState.mode === 'lan_client') {
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        p2PunchQueued = true;
      }
      if (P1_SPECIAL_CODES.has(event.code) || P2_SPECIAL_CODES.has(event.code)) {
        p2SpecialQueued = true;
      }
    } else if (
      selectState.mode === 'story' ||
      selectState.mode === 'roguelite' ||
      selectState.mode === '1p_cpu' ||
      selectState.mode === 'lan_host'
    ) {
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        p1PunchQueued = true;
      }
      if (P1_SPECIAL_CODES.has(event.code) || P2_SPECIAL_CODES.has(event.code)) {
        p1SpecialQueued = true;
      }
    } else if (selectState.mode === 'lan_client') {
      if (P1_PUNCH_CODES.has(event.code) || P2_PUNCH_CODES.has(event.code)) {
        p2PunchQueued = true;
      }
      if (P1_SPECIAL_CODES.has(event.code) || P2_SPECIAL_CODES.has(event.code)) {
        p2SpecialQueued = true;
      }
    } else {
      if (P1_PUNCH_CODES.has(event.code)) {
        p1PunchQueued = true;
      }
      if (P1_SPECIAL_CODES.has(event.code)) {
        p1SpecialQueued = true;
      }
      if (P2_PUNCH_CODES.has(event.code)) {
        p2PunchQueued = true;
      }
      if (P2_SPECIAL_CODES.has(event.code)) {
        p2SpecialQueued = true;
      }
    }
  });

  window.addEventListener('keyup', (event: KeyboardEvent) => {
    pressedKeys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    pressedKeys.clear();
  });

  // Arraste (swipe/drag) e roda do mouse no carrossel da Tela de Seleção
  let carouselDragPointerId: number | null = null;
  let carouselDragLastX = 0;
  let carouselDragLastTime = 0;
  let carouselDragTotalMove = 0;
  let suppressClickUntil = 0;

  const clientToWorld = (clientX: number, clientY: number): { wx: number; wy: number } | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      wx: ((clientX - rect.left) / rect.width) * WORLD_WIDTH,
      wy: ((clientY - rect.top) / rect.height) * WORLD_HEIGHT,
    };
  };

  canvas.addEventListener(
    'wheel',
    (event: WheelEvent) => {
      if (screen !== 'select') return;
      const maxScroll = getCarouselMaxScroll(roster.length);
      if (maxScroll <= 0) return;
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      selectState.scrollVelocity = 0;
      selectState.targetScrollOffset = Math.max(
        0,
        Math.min(maxScroll, selectState.targetScrollOffset + delta * 0.85)
      );
    },
    { passive: false }
  );

  canvas.addEventListener('pointerdown', (event: PointerEvent) => {
    if (screen !== 'select') return;
    const maxScroll = getCarouselMaxScroll(roster.length);
    if (maxScroll <= 0) return;
    const pt = clientToWorld(event.clientX, event.clientY);
    if (!pt) return;
    const { viewportX, viewportY, viewportW, viewportH } = SELECT_CAROUSEL_LAYOUT;
    if (
      pt.wx >= viewportX &&
      pt.wx <= viewportX + viewportW &&
      pt.wy >= viewportY - 6 &&
      pt.wy <= viewportY + viewportH + 10
    ) {
      carouselDragPointerId = event.pointerId;
      carouselDragLastX = pt.wx;
      carouselDragLastTime = performance.now();
      carouselDragTotalMove = 0;
      selectState.isDraggingCarousel = true;
      selectState.scrollVelocity = 0;
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignora se pointer capture não for suportado
      }
    }
  });

  canvas.addEventListener('pointermove', (event: PointerEvent) => {
    if (carouselDragPointerId !== event.pointerId || screen !== 'select') return;
    const pt = clientToWorld(event.clientX, event.clientY);
    if (!pt) return;
    const now = performance.now();
    const dx = pt.wx - carouselDragLastX;
    const dtMs = Math.max(4, now - carouselDragLastTime);
    carouselDragTotalMove += Math.abs(dx);
    carouselDragLastX = pt.wx;
    carouselDragLastTime = now;

    const maxScroll = getCarouselMaxScroll(roster.length);
    const nextScroll = Math.max(0, Math.min(maxScroll, selectState.scrollOffset - dx));
    selectState.scrollOffset = nextScroll;
    selectState.targetScrollOffset = nextScroll;

    const instVel = (-dx / dtMs) * 1000;
    selectState.scrollVelocity = selectState.scrollVelocity * 0.45 + instVel * 0.55;
  });

  const endCarouselDrag = (event: PointerEvent): void => {
    if (carouselDragPointerId !== event.pointerId) return;
    carouselDragPointerId = null;
    selectState.isDraggingCarousel = false;
    try {
      if (canvas.hasPointerCapture(event.pointerId)) {
        canvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignora
    }
    if (carouselDragTotalMove >= 10) {
      suppressClickUntil = performance.now() + 220;
      selectState.scrollVelocity = Math.max(-1400, Math.min(1400, selectState.scrollVelocity));
    } else {
      selectState.scrollVelocity = 0;
    }
  };

  canvas.addEventListener('pointerup', endCarouselDrag);
  canvas.addEventListener('pointercancel', endCarouselDrag);

  canvas.addEventListener('click', (event: MouseEvent) => {
    if (performance.now() < suppressClickUntil) return;
    const pt = clientToWorld(event.clientX, event.clientY);
    if (!pt) return;
    const { wx, wy } = pt;

    if (IS_DEV_DEBUG && devWarpMenuOpen) {
      const layout = getDevWarpOverlayLayout();
      for (const row of layout.rows) {
        if (wx >= row.x && wx <= row.x + row.w && wy >= row.y && wy <= row.y + row.h) {
          audio.unlock();
          triggerDevWarpAction(row.id);
          return;
        }
      }
    }

    if (screen === 'menu') {
      if (menuState.changelogOpen) {
        const c = CHANGELOG_MODAL_CLOSE_BTN;
        const m = CHANGELOG_MODAL_RECT;
        const hitClose = wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h;
        const hitOutside = wx < m.x || wx > m.x + m.w || wy < m.y || wy > m.y + m.h;
        if (hitClose || hitOutside) {
          audio.unlock();
          menuState.changelogOpen = false;
          audio.playUiConfirm(false);
        } else if (changelogData.releases.length > 1 && wy >= m.y + m.h - 46) {
          audio.unlock();
          const delta = wx < WORLD_WIDTH / 2 ? -1 : 1;
          menuState.changelogIndex =
            (menuState.changelogIndex + delta + changelogData.releases.length) %
            changelogData.releases.length;
          audio.playUiMove();
        }
        return;
      }
      const b = MAIN_MENU_CHANGELOG_BTN;
      if (wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h) {
        audio.unlock();
        menuState.changelogOpen = true;
        menuState.changelogIndex = 0;
        audio.playUiConfirm(true);
        return;
      }
      // Toque / clique em qualquer item do Menu Principal (e setas de dificuldade/submodo)
      const menuRects = getMainMenuButtonRects();
      for (const r of menuRects) {
        if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) {
          audio.unlock();
          menuState.selectedIndex = r.index;
          if (r.hasSubBar && wy >= r.subBarY) {
            const delta = wx < WORLD_WIDTH / 2 ? -1 : 1;
            if (r.id === '1p_cpu') {
              menuState.difficulty = cycleDifficulty(menuState.difficulty, delta);
            } else if (r.id === 'tournament') {
              menuState.tournamentSubmode = cycleTournamentSubmode(
                menuState.tournamentSubmode,
                delta
              );
            }
            audio.playUiMove();
          } else {
            confirmMenuItem();
          }
          return;
        }
      }
      return;
    }

    // Toque / clique na Tela de Seleção de Personagens
    if (screen === 'select') {
      audio.unlock();

      // Backdoor secreto π ("The Net" 1995 / Mozart's Ghost): CTRL + SHIFT + Clique no símbolo π
      const pi = SELECT_PI_BACKDOOR_RECT;
      if (wx >= pi.x - 4 && wx <= pi.x + pi.w + 4 && wy >= pi.y - 4 && wy <= pi.y + pi.h + 4) {
        if (event.ctrlKey && event.shiftKey) {
          triggerPiBackdoorUnlock();
        }
        return;
      }

      if (wy < 60 && wx < 220) {
        handleSelectBack();
        return;
      }

      // 0. Setas laterais do carrossel rolável (◀ / ▶)
      const { leftArrow, rightArrow, viewportX, viewportW } = SELECT_CAROUSEL_LAYOUT;
      if (
        wx >= leftArrow.x &&
        wx <= leftArrow.x + leftArrow.w &&
        wy >= leftArrow.y &&
        wy <= leftArrow.y + leftArrow.h
      ) {
        scrollCarouselByPage(-1);
        audio.playUiMove();
        return;
      }
      if (
        wx >= rightArrow.x &&
        wx <= rightArrow.x + rightArrow.w &&
        wy >= rightArrow.y &&
        wy <= rightArrow.y + rightArrow.h
      ) {
        scrollCarouselByPage(1);
        audio.playUiMove();
        return;
      }

      // 1. Hit-test preciso na faixa rolável do elenco (respeitando o viewport recortado)
      const rosterRects = getSelectRosterRects(roster.length, selectState.scrollOffset);
      if (wx >= viewportX && wx <= viewportX + viewportW) {
        for (const card of rosterRects) {
          if (
            wx >= card.x - 2 &&
            wx <= card.x + card.w + 2 &&
            wy >= card.y - 4 &&
            wy <= card.y + card.h + 6
          ) {
            if (selectState.mode === 'lan_client') {
              if (card.index !== selectState.p2Index) {
                const delta = card.index > selectState.p2Index ? 'next' : 'prev';
                lanSession.send({ type: 'client_select_action', action: delta });
              } else {
                lanSession.send({ type: 'client_select_action', action: 'toggle_ready' });
              }
              return;
            }

            const pickingP2 =
              selectState.mode !== 'story' &&
              selectState.mode !== 'roguelite' &&
              selectState.mode !== 'lan_host' &&
              selectState.p1Ready &&
              !selectState.p2Ready;

            if (pickingP2) {
              if (selectState.p2Index !== card.index) {
                selectState.p2Index = card.index;
                focusCarouselOnIndex(card.index, 2);
                audio.playUiMove();
              } else {
                selectState.p2Ready = true;
                audio.playUiConfirm(true);
                startMatch();
              }
              return;
            }

            if (!selectState.p1Ready) {
              if (selectState.p1Index !== card.index) {
                selectState.p1Index = card.index;
                focusCarouselOnIndex(card.index, 1);
                audio.playUiMove();
                if (selectState.mode === 'lan_host') syncSelectToClient();
              } else {
                if (selectState.mode === 'roguelite') {
                  const picked = roster[selectState.p1Index % roster.length];
                  audio.playUiConfirm(true);
                  if ((selectState.rogueliteActionIndex ?? 0) === 1) {
                    openRoguelitePermShop(picked.id, null);
                  } else {
                    startNewRogueliteRun(picked.id);
                  }
                  return;
                }
                selectState.p1Ready = true;
                audio.playUiConfirm(true);
                if (selectState.mode === 'story') {
                  handleSelectConfirmStory();
                  return;
                }
                if (selectState.mode === 'lan_host') syncSelectToClient();
                if (selectState.p1Ready && selectState.p2Ready) startMatch();
              }
            }
            return;
          }
        }
      }

      // 2. Painel P1 (esquerda: x 40..380) e Painel P2 (direita: x 420..760)
      const isLeftPanel = wx >= 40 && wx <= 380 && wy >= 66 && wy <= 416;
      const isRightPanel = wx >= 420 && wx <= 760 && wy >= 66 && wy <= 416;

      if (selectState.mode === 'lan_client') {
        if (isRightPanel) {
          if (wx < 520) lanSession.send({ type: 'client_select_action', action: 'prev' });
          else if (wx > 660) lanSession.send({ type: 'client_select_action', action: 'next' });
          else lanSession.send({ type: 'client_select_action', action: 'toggle_ready' });
        }
        return;
      }

      if (selectState.mode === 'roguelite') {
        const rlBtns = getRogueliteSelectButtonRects();
        if (
          wx >= rlBtns.startRun.x &&
          wx <= rlBtns.startRun.x + rlBtns.startRun.w &&
          wy >= rlBtns.startRun.y &&
          wy <= rlBtns.startRun.y + rlBtns.startRun.h
        ) {
          selectState.rogueliteActionIndex = 0;
          const picked = roster[selectState.p1Index % roster.length];
          audio.playUiConfirm(true);
          startNewRogueliteRun(picked.id);
          return;
        }
        if (
          wx >= rlBtns.permShop.x &&
          wx <= rlBtns.permShop.x + rlBtns.permShop.w &&
          wy >= rlBtns.permShop.y &&
          wy <= rlBtns.permShop.y + rlBtns.permShop.h
        ) {
          selectState.rogueliteActionIndex = 1;
          const picked = roster[selectState.p1Index % roster.length];
          audio.playUiConfirm(true);
          openRoguelitePermShop(picked.id, null);
          return;
        }
      }

      if (isLeftPanel) {
        if (!selectState.p1Ready && wx < 120) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (!selectState.p1Ready && wx > 300) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (selectState.mode === 'roguelite') {
          const picked = roster[selectState.p1Index % roster.length];
          audio.playUiConfirm(true);
          startNewRogueliteRun(picked.id);
          return;
        } else {
          selectState.p1Ready = !selectState.p1Ready;
          audio.playUiConfirm(selectState.p1Ready);
          if (selectState.mode === 'story' && selectState.p1Ready) {
            handleSelectConfirmStory();
            return;
          }
        }
        if (selectState.mode === 'lan_host') syncSelectToClient();
        if (selectState.p1Ready && selectState.p2Ready) startMatch();
        return;
      }

      if (
        isRightPanel &&
        selectState.mode !== 'story' &&
        selectState.mode !== 'roguelite' &&
        selectState.mode !== 'lan_host'
      ) {
        if (!selectState.p2Ready && wx < 500) {
          selectState.p2Index = cycleIndex(selectState.p2Index, -1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
        } else if (!selectState.p2Ready && wx > 680) {
          selectState.p2Index = cycleIndex(selectState.p2Index, 1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
        } else {
          selectState.p2Ready = !selectState.p2Ready;
          audio.playUiConfirm(selectState.p2Ready);
        }
        if (selectState.p1Ready && selectState.p2Ready) startMatch();
      }
      return;
    }

    // Toque / clique no Lobby de Inscrição do Modo Campeonato (vagas + carrossel compacto)
    if (screen === 'tournament_setup') {
      audio.unlock();
      if (wy < 60 && wx < 180) {
        audio.playUiConfirm(false);
        openMenu();
        return;
      }
      const activeSlot = tournamentState.participants[tournamentState.selectedSlot];
      if (activeSlot && roster.length > 0) {
        const canEdit =
          tournamentState.mode !== 'lan_client' ||
          !activeSlot.peerId ||
          activeSlot.peerId === tournamentState.myPeerId;
        const applySlotFighter = (nextIndex: number): void => {
          if (!canEdit) return;
          activeSlot.fighterIndex = nextIndex;
          activeSlot.fighterId = roster[nextIndex].id;
          audio.playUiMove();
          if (tournamentState.mode === 'lan_host') {
            broadcastTournamentSync();
          } else if (
            tournamentState.mode === 'lan_client' &&
            activeSlot.peerId === tournamentState.myPeerId
          ) {
            tournamentLan.send({
              type: 'tournament_claim_slot',
              slotIndex: activeSlot.slotIndex,
              name: activeSlot.name,
              fighterId: activeSlot.fighterId,
              fighterIndex: activeSlot.fighterIndex,
              ready: true,
            });
          }
        };

        const tl = TOURNAMENT_CAROUSEL_LAYOUT;
        if (
          wx >= tl.leftArrow.x &&
          wx <= tl.leftArrow.x + tl.leftArrow.w &&
          wy >= tl.leftArrow.y &&
          wy <= tl.leftArrow.y + tl.leftArrow.h
        ) {
          applySlotFighter(cycleIndex(activeSlot.fighterIndex, -1));
          return;
        }
        if (
          wx >= tl.rightArrow.x &&
          wx <= tl.rightArrow.x + tl.rightArrow.w &&
          wy >= tl.rightArrow.y &&
          wy <= tl.rightArrow.y + tl.rightArrow.h
        ) {
          applySlotFighter(cycleIndex(activeSlot.fighterIndex, 1));
          return;
        }
        if (
          wx >= tl.viewportX &&
          wx <= tl.viewportX + tl.viewportW &&
          wy >= tl.viewportY &&
          wy <= tl.viewportY + tl.viewportH
        ) {
          const tRects = getTournamentRosterRects(roster.length, activeSlot.fighterIndex);
          for (const card of tRects) {
            if (wx >= card.x && wx <= card.x + card.w && wy >= card.y && wy <= card.y + card.h) {
              applySlotFighter(card.index);
              return;
            }
          }
        }
      }
      return;
    }

    // Toque / clique na Tela Pós-Luta (Street Fighter II — suporta Local, História, LAN e Torneio)
    if (screen === 'post_fight' && postFightState) {
      audio.unlock();
      if (
        postFightState.mode === 'tournament_local' ||
        postFightState.mode === 'tournament_lan_host'
      ) {
        confirmPostFightOption();
        return;
      }
      if (
        postFightState.mode === 'local' ||
        postFightState.mode === 'lan_host' ||
        postFightState.mode === 'story' ||
        postFightState.mode === 'roguelite'
      ) {
        const rects = getPostFightButtonRects(postFightState);
        for (const r of rects) {
          if (wx >= r.x - 8 && wx <= r.x + r.w + 8 && wy >= r.y - 8 && wy <= r.y + r.h + 8) {
            postFightState.selectedOption = r.index;
            confirmPostFightOption();
            return;
          }
        }
      }
      return;
    }

    // Toque / clique nas telas do Modo Rogue-Lite (Resumo, Loja Temporária, Loja Permanente)
    if (screen === 'roguelite_summary' && activeRogueliteRun && lastRogueliteBreakdown) {
      audio.unlock();
      const layout = getRogueliteSummaryLayout();
      if (
        wx >= layout.shopBtn.x &&
        wx <= layout.shopBtn.x + layout.shopBtn.w &&
        wy >= layout.shopBtn.y &&
        wy <= layout.shopBtn.y + layout.shopBtn.h
      ) {
        rogueliteSummarySelected = 0;
        confirmRogueliteSummaryAction();
      } else if (
        wx >= layout.skipBtn.x &&
        wx <= layout.skipBtn.x + layout.skipBtn.w &&
        wy >= layout.skipBtn.y &&
        wy <= layout.skipBtn.y + layout.skipBtn.h
      ) {
        rogueliteSummarySelected = 1;
        confirmRogueliteSummaryAction();
      }
      return;
    }

    if (screen === 'roguelite_shop' && activeRogueliteRun) {
      audio.unlock();
      const profile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      const layout = getRogueliteTempShopLayout(
        activeRogueliteRun.currentShopOfferIds,
        profile.permanentUpgrades.rerollUnlocked
      );
      for (let i = 0; i < layout.cards.length; i++) {
        const c = layout.cards[i];
        if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h) {
          rogueliteTempShopSelected = i;
          confirmRogueliteTempShopAction();
          return;
        }
      }
      if (
        layout.rerollBtn &&
        wx >= layout.rerollBtn.x &&
        wx <= layout.rerollBtn.x + layout.rerollBtn.w &&
        wy >= layout.rerollBtn.y &&
        wy <= layout.rerollBtn.y + layout.rerollBtn.h
      ) {
        rogueliteTempShopSelected = layout.cards.length;
        confirmRogueliteTempShopAction();
        return;
      }
      if (
        wx >= layout.nextFightBtn.x &&
        wx <= layout.nextFightBtn.x + layout.nextFightBtn.w &&
        wy >= layout.nextFightBtn.y &&
        wy <= layout.nextFightBtn.y + layout.nextFightBtn.h
      ) {
        rogueliteTempShopSelected = layout.rerollBtn
          ? layout.cards.length + 1
          : layout.cards.length;
        confirmRogueliteTempShopAction();
      }
      return;
    }

    if (screen === 'roguelite_perm_shop') {
      audio.unlock();
      const layout = getRoguelitePermShopLayout(Boolean(rogueliteEndRunSummary));
      for (let i = 0; i < layout.cards.length; i++) {
        const c = layout.cards[i];
        if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h) {
          roguelitePermShopSelected = i;
          confirmRoguelitePermShopAction();
          return;
        }
      }
      if (
        wx >= layout.startRunBtn.x &&
        wx <= layout.startRunBtn.x + layout.startRunBtn.w &&
        wy >= layout.startRunBtn.y &&
        wy <= layout.startRunBtn.y + layout.startRunBtn.h
      ) {
        roguelitePermShopSelected = layout.cards.length;
        confirmRoguelitePermShopAction();
        return;
      }
      if (
        wx >= layout.backBtn.x &&
        wx <= layout.backBtn.x + layout.backBtn.w &&
        wy >= layout.backBtn.y &&
        wy <= layout.backBtn.y + layout.backBtn.h
      ) {
        roguelitePermShopSelected = layout.cards.length + 1;
        confirmRoguelitePermShopAction();
      }
      return;
    }

    // Toque / clique no Menu de Pausa durante a luta
    if (screen === 'match' && state.status === 'paused') {
      audio.unlock();
      const hit = (r: { x: number; y: number; w: number; h: number }): boolean =>
        wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h;
      if (hit(PAUSE_MENU_BUTTONS.resume)) {
        state.status = 'playing';
        audio.playUiConfirm(true);
      } else if (!activeTournamentMatchId && hit(PAUSE_MENU_BUTTONS.restart)) {
        audio.playUiConfirm(true);
        startMatch();
      } else if (hit(PAUSE_MENU_BUTTONS.exit)) {
        audio.playUiConfirm(false);
        if (activeTournamentMatchId) {
          activeTournamentMatchId = null;
          screen = 'tournament_bracket';
          broadcastTournamentSync();
        } else if (selectState.mode === 'story') {
          openMenu();
        } else if (selectState.mode === 'lan_host') {
          lanSession.send({ type: 'back_to_select' });
          openSelectScreen('lan_host');
        } else {
          openSelectScreen(selectState.mode);
        }
      }
      return;
    }

    // Toque / clique nas telas de Modo História (Continue / Finais)
    if (screen === 'story_continue' && storyState && storyContinueState) {
      audio.unlock();
      if (storyContinueState.gameOver) {
        openMenu();
      } else if (wy > 450 && wx > WORLD_WIDTH * 0.65) {
        audio.playUiConfirm(false);
        openMenu();
      } else {
        recordStoryContinue(storyState);
        audio.playUiConfirm(true);
        startStoryStageMatch();
      }
      return;
    }

    if (screen === 'story_ending' || screen === 'story_real_ending') {
      audio.unlock();
      audio.playUiConfirm(true);
      openMenu();
      return;
    }

    // Toque / clique nas telas de Torneio (VS / Chaves / Pódio) e Lobby LAN
    if (screen === 'tournament_vs' && tournamentState.mode !== 'lan_client') {
      audio.unlock();
      if (wy < 60 && wx < 180) {
        screen = 'tournament_bracket';
      } else {
        launchTournamentFight();
      }
      return;
    }

    if (screen === 'tournament_bracket') {
      audio.unlock();
      if (wy < 60 && wx < 180) {
        openMenu();
      } else if (tournamentState.phase === 'champion') {
        screen = 'tournament_podium';
      } else if (tournamentState.mode !== 'lan_client') {
        openTournamentVs();
      }
      return;
    }

    if (screen === 'tournament_podium') {
      audio.unlock();
      confirmPodiumAction();
      return;
    }

    if (screen === 'lan_lobby' && lanLobbyState.phase === 'choose') {
      audio.unlock();
      if (wy < 92 && wx < 200) {
        openMenu();
        return;
      }
      for (const rect of LAN_LOBBY_CHOOSE_RECTS) {
        if (wx >= rect.x && wx <= rect.x + rect.w && wy >= rect.y && wy <= rect.y + rect.h) {
          lanLobbyState.selectedIndex = rect.index;
          confirmLanLobbyItem();
          return;
        }
      }
      return;
    }

    if (screen !== 'story_map') return;
    const isUnderworld = Boolean(storyMapState?.isUnderworld);
    const { drawX, drawY, drawW, drawH } = getStoryWorldMapRect(assets, isUnderworld);
    if (IS_DEV_DEBUG && wx >= drawX && wx <= drawX + drawW && wy >= drawY && wy <= drawY + drawH) {
      const x = Number(((wx - drawX) / drawW).toFixed(2));
      const y = Number(((wy - drawY) / drawH).toFixed(2));
      const tag = isUnderworld
        ? '[Crab Boxing Underworld Calibration]'
        : '[Crab Boxing Map Calibration]';
      console.log(tag, { x, y }, `mapCoords: ${JSON.stringify({ x, y })}`);
    }
    // Toque no Mapa-Múndi / Underworld avança para a luta (ou volta se tocar no canto superior esquerdo)
    audio.unlock();
    if (wy < 64 && wx < 140) {
      audio.stopPlaneFlight();
      audio.playUiConfirm(false);
      openMenu();
    } else if (!IS_DEV_DEBUG || wy > 460) {
      audio.stopPlaneFlight();
      audio.playUiConfirm(true);
      startStoryStageMatch();
    }
  });

  const pollGamepadNavigation = (pad0: GamepadSnapshot, pad1: GamepadSnapshot): void => {
    if (screen === 'story_map') {
      if (pad0.cancelPressed) {
        audio.stopPlaneFlight();
        audio.playUiConfirm(false);
        openMenu();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        audio.stopPlaneFlight();
        audio.playUiConfirm(true);
        startStoryStageMatch();
      }
      return;
    }

    if (screen === 'story_continue' && storyState && storyContinueState) {
      if (storyContinueState.gameOver) {
        if (pad0.confirmPressed || pad0.startPressed || pad0.cancelPressed) {
          openMenu();
        }
      } else if (pad0.cancelPressed) {
        audio.playUiConfirm(false);
        openMenu();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        recordStoryContinue(storyState);
        audio.playUiConfirm(true);
        startStoryStageMatch();
      }
      return;
    }

    if (screen === 'story_ending' || screen === 'story_real_ending') {
      if (pad0.confirmPressed || pad0.startPressed || pad0.cancelPressed) {
        audio.playUiConfirm(true);
        openMenu();
      }
      return;
    }

    if (screen === 'roguelite_summary' && activeRogueliteRun && lastRogueliteBreakdown) {
      if (pad0.leftEdge || pad0.rightEdge || pad0.upEdge || pad0.downEdge) {
        rogueliteSummarySelected = rogueliteSummarySelected === 0 ? 1 : 0;
        audio.playUiMove();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        confirmRogueliteSummaryAction();
      }
      return;
    }

    if (screen === 'roguelite_shop' && activeRogueliteRun) {
      const profile = loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      const layout = getRogueliteTempShopLayout(
        activeRogueliteRun.currentShopOfferIds,
        profile.permanentUpgrades.rerollUnlocked
      );
      const totalItems = layout.cards.length + (layout.rerollBtn ? 2 : 1);
      if (pad0.leftEdge || pad0.upEdge) {
        rogueliteTempShopSelected = (rogueliteTempShopSelected - 1 + totalItems) % totalItems;
        audio.playUiMove();
      } else if (pad0.rightEdge || pad0.downEdge) {
        rogueliteTempShopSelected = (rogueliteTempShopSelected + 1) % totalItems;
        audio.playUiMove();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        confirmRogueliteTempShopAction();
      }
      return;
    }

    if (screen === 'roguelite_perm_shop') {
      const layout = getRoguelitePermShopLayout(Boolean(rogueliteEndRunSummary));
      const totalItems = layout.cards.length + 2;
      if (pad0.leftEdge || pad0.upEdge) {
        roguelitePermShopSelected = (roguelitePermShopSelected - 1 + totalItems) % totalItems;
        audio.playUiMove();
      } else if (pad0.rightEdge || pad0.downEdge) {
        roguelitePermShopSelected = (roguelitePermShopSelected + 1) % totalItems;
        audio.playUiMove();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        confirmRoguelitePermShopAction();
      } else if (pad0.cancelPressed) {
        audio.playUiConfirm(false);
        openSelectScreen('roguelite');
      }
      return;
    }

    if (screen === 'menu') {
      if (menuState.changelogOpen) {
        if (pad0.cancelPressed || pad0.confirmPressed || pad0.startPressed) {
          menuState.changelogOpen = false;
          audio.playUiConfirm(false);
        } else if (changelogData.releases.length > 1 && (pad0.leftEdge || pad0.rightEdge)) {
          const delta = pad0.leftEdge ? -1 : 1;
          menuState.changelogIndex =
            (menuState.changelogIndex + delta + changelogData.releases.length) %
            changelogData.releases.length;
          audio.playUiMove();
        }
        return;
      }

      if (pad0.upEdge) {
        menuState.selectedIndex =
          (menuState.selectedIndex - 1 + MENU_ITEM_COUNT) % MENU_ITEM_COUNT;
        audio.playUiMove();
      } else if (pad0.downEdge) {
        menuState.selectedIndex = (menuState.selectedIndex + 1) % MENU_ITEM_COUNT;
        audio.playUiMove();
      } else if (menuState.selectedIndex === 2 && (pad0.leftEdge || pad0.rightEdge)) {
        menuState.difficulty = cycleDifficulty(menuState.difficulty, pad0.leftEdge ? -1 : 1);
        audio.playUiMove();
      } else if (menuState.selectedIndex === 5 && (pad0.leftEdge || pad0.rightEdge)) {
        menuState.tournamentSubmode = cycleTournamentSubmode(
          menuState.tournamentSubmode,
          pad0.leftEdge ? -1 : 1
        );
        audio.playUiMove();
      } else if (pad0.confirmPressed || pad0.startPressed) {
        confirmMenuItem();
      }
      return;
    }

    if (
      screen === 'tournament_setup' ||
      screen === 'tournament_bracket' ||
      screen === 'tournament_vs' ||
      screen === 'tournament_podium'
    ) {
      if (screen === 'tournament_podium') {
        if (pad0.leftEdge || pad0.upEdge) {
          tournamentState.podiumSelectedButton = (tournamentState.podiumSelectedButton + 2) % 3;
          audio.playUiMove();
        } else if (pad0.rightEdge || pad0.downEdge) {
          tournamentState.podiumSelectedButton = (tournamentState.podiumSelectedButton + 1) % 3;
          audio.playUiMove();
        } else if (pad0.confirmPressed || pad0.startPressed) {
          confirmPodiumAction();
        } else if (pad0.cancelPressed) {
          openMenu();
        }
        return;
      }
      if (pad0.cancelPressed) {
        if (screen === 'tournament_bracket' && tournamentState.phase === 'champion') {
          screen = 'tournament_podium';
        } else if (screen === 'tournament_vs' && tournamentState.mode !== 'lan_client') {
          screen = 'tournament_bracket';
          broadcastTournamentSync();
        } else {
          openMenu();
        }
      } else if (screen === 'tournament_bracket' && (pad0.confirmPressed || pad0.startPressed)) {
        if (tournamentState.phase === 'champion') {
          screen = 'tournament_podium';
        } else if (tournamentState.mode !== 'lan_client') {
          openTournamentVs();
        }
      } else if (screen === 'tournament_vs' && (pad0.confirmPressed || pad0.startPressed)) {
        if (tournamentState.mode !== 'lan_client') {
          launchTournamentFight();
        }
      }
      return;
    }

    if (screen === 'lan_lobby') {
      if (pad0.cancelPressed) {
        audio.playUiConfirm(false);
        if (lanLobbyState.phase !== 'choose') openLanLobby(null);
        else openMenu();
        return;
      }
      if (lanLobbyState.phase === 'choose') {
        if (pad0.upEdge) {
          lanLobbyState.selectedIndex = (lanLobbyState.selectedIndex + 2) % 3;
          audio.playUiMove();
        } else if (pad0.downEdge) {
          lanLobbyState.selectedIndex = (lanLobbyState.selectedIndex + 1) % 3;
          audio.playUiMove();
        } else if (pad0.confirmPressed || pad0.startPressed) {
          confirmLanLobbyItem();
        }
      }
      return;
    }

    if (screen === 'select') {
      const padToken = pad0.upEdge
        ? 'up'
        : pad0.downEdge
          ? 'down'
          : pad0.leftEdge
            ? 'left'
            : pad0.rightEdge
              ? 'right'
              : pad0.cancelPressed
                ? 'b'
                : pad0.confirmPressed
                  ? 'a'
                  : null;
      if (padToken) {
        const res = konamiDetector.push(padToken);
        if (res.completed) {
          triggerKonamiCrabUnlock();
          return;
        }
        if (res.consumed) {
          return;
        }
      }

      if (pad0.cancelPressed) {
        handleSelectBack();
        return;
      }
      if (pad0.shoulderLeftEdge || pad1.shoulderLeftEdge) {
        scrollCarouselByPage(-1);
        audio.playUiMove();
      } else if (pad0.shoulderRightEdge || pad1.shoulderRightEdge) {
        scrollCarouselByPage(1);
        audio.playUiMove();
      }
      if (selectState.mode === 'lan_host') {
        if (!selectState.p1Ready) {
          if (pad0.leftEdge) {
            selectState.p1Index = cycleIndex(selectState.p1Index, -1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            syncSelectToClient();
          } else if (pad0.rightEdge) {
            selectState.p1Index = cycleIndex(selectState.p1Index, 1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
            syncSelectToClient();
          }
        }
        if (pad0.confirmPressed || pad0.startPressed) {
          selectState.p1Ready = !selectState.p1Ready;
          audio.playUiConfirm(selectState.p1Ready);
          syncSelectToClient();
          if (selectState.p1Ready && selectState.p2Ready) startMatch();
        }
        return;
      }
      if (selectState.mode === 'lan_client') {
        if (pad0.leftEdge) {
          lanSession.send({ type: 'client_select_action', action: 'prev' });
          audio.playUiMove();
        } else if (pad0.rightEdge) {
          lanSession.send({ type: 'client_select_action', action: 'next' });
          audio.playUiMove();
        } else if (pad0.confirmPressed || pad0.startPressed) {
          lanSession.send({ type: 'client_select_action', action: 'toggle_ready' });
          audio.playUiConfirm(!selectState.p2Ready);
        }
        return;
      }
      if (selectState.mode === 'story') {
        if (pad0.leftEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          selectState.p2Index = (selectState.p1Index + 1) % roster.length;
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (pad0.rightEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          selectState.p2Index = (selectState.p1Index + 1) % roster.length;
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        }
        if (pad0.confirmPressed || pad0.startPressed) {
          handleSelectConfirmStory();
        }
        return;
      }
      if (selectState.mode === 'roguelite') {
        if (pad0.leftEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (pad0.rightEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (pad0.upEdge || pad0.downEdge) {
          selectState.rogueliteActionIndex = selectState.rogueliteActionIndex === 1 ? 0 : 1;
          audio.playUiMove();
        }
        if (pad0.confirmPressed || pad0.startPressed) {
          const picked = roster[selectState.p1Index % roster.length];
          audio.playUiConfirm(true);
          if ((selectState.rogueliteActionIndex ?? 0) === 1) {
            openRoguelitePermShop(picked.id, null);
          } else {
            startNewRogueliteRun(picked.id);
          }
        }
        return;
      }
      if (selectState.mode === '1p_cpu') {
        if (!selectState.p1Ready) {
          if (pad0.leftEdge) {
            selectState.p1Index = cycleIndex(selectState.p1Index, -1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
          } else if (pad0.rightEdge) {
            selectState.p1Index = cycleIndex(selectState.p1Index, 1);
            focusCarouselOnIndex(selectState.p1Index, 1);
            audio.playUiMove();
          }
        } else if (!selectState.p2Ready) {
          if (pad0.leftEdge) {
            selectState.p2Index = cycleIndex(selectState.p2Index, -1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
          } else if (pad0.rightEdge) {
            selectState.p2Index = cycleIndex(selectState.p2Index, 1);
            focusCarouselOnIndex(selectState.p2Index, 2);
            audio.playUiMove();
          } else if (pad0.upEdge || pad0.downEdge) {
            selectState.difficulty = cycleDifficulty(
              selectState.difficulty,
              pad0.upEdge ? -1 : 1
            );
            menuState.difficulty = selectState.difficulty;
            audio.playUiMove();
          }
        }
        if (pad0.confirmPressed || pad0.startPressed) {
          handleSelectConfirm1P();
        }
        return;
      }

      // 2P Local via gamepads 0 e 1
      if (!selectState.p1Ready) {
        if (pad0.leftEdge || pad0.upEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, -1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        } else if (pad0.rightEdge || pad0.downEdge) {
          selectState.p1Index = cycleIndex(selectState.p1Index, 1);
          focusCarouselOnIndex(selectState.p1Index, 1);
          audio.playUiMove();
        }
      }
      if (pad0.confirmPressed) {
        selectState.p1Ready = !selectState.p1Ready;
        audio.playUiConfirm(selectState.p1Ready);
        if (selectState.p1Ready && selectState.p2Ready) startMatch();
      }

      if (!selectState.p2Ready) {
        if (pad1.leftEdge || pad1.upEdge) {
          selectState.p2Index = cycleIndex(selectState.p2Index, -1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
        } else if (pad1.rightEdge || pad1.downEdge) {
          selectState.p2Index = cycleIndex(selectState.p2Index, 1);
          focusCarouselOnIndex(selectState.p2Index, 2);
          audio.playUiMove();
        }
      }
      if (pad1.confirmPressed) {
        selectState.p2Ready = !selectState.p2Ready;
        audio.playUiConfirm(selectState.p2Ready);
        if (selectState.p1Ready && selectState.p2Ready) startMatch();
      }
      return;
    }

    if (screen === 'post_fight' && postFightState) {
      if (
        postFightState.mode === 'story' ||
        postFightState.mode === 'roguelite' ||
        postFightState.mode === 'local' ||
        postFightState.mode === 'lan_host'
      ) {
        const optionCount =
          postFightState.mode === 'story' || postFightState.mode === 'roguelite' ? 2 : 3;
        if (pad0.leftEdge || pad1.leftEdge) {
          postFightState.selectedOption =
            (postFightState.selectedOption + optionCount - 1) % optionCount;
          audio.playUiMove();
        } else if (pad0.rightEdge || pad1.rightEdge) {
          postFightState.selectedOption = (postFightState.selectedOption + 1) % optionCount;
          audio.playUiMove();
        }
      }
      if (pad0.confirmPressed || pad0.startPressed || pad1.confirmPressed || pad1.startPressed) {
        confirmPostFightOption();
      } else if (pad0.cancelPressed) {
        if (postFightState.mode === 'local') {
          openSelectScreen(selectState.mode);
        } else if (postFightState.mode === 'lan_host') {
          lanSession.send({ type: 'back_to_select' });
          openSelectScreen('lan_host');
        } else if (postFightState.mode === 'tournament_local' || postFightState.mode === 'tournament_lan_host') {
          finalizeTournamentPostFight();
        }
      }
      return;
    }

    // Match: botões Start/Confirm no Gamepad
    if (selectState.mode !== 'lan_client' && (pad0.startPressed || pad1.startPressed)) {
      if (state.status === 'playing') state.status = 'paused';
      else if (state.status === 'paused') state.status = 'playing';
    }
    if (
      selectState.mode !== 'lan_client' &&
      (state.status === 'ko' || state.status === 'timeup') &&
      state.matchEndDelay <= 0 &&
      (pad0.confirmPressed || pad1.confirmPressed)
    ) {
      startMatch();
    }
    if (pad0.confirmPressed) {
      if (
        selectState.mode === 'lan_client' ||
        (activeTournamentMatchId && tournamentState.mode === 'lan_client')
      ) {
        p2PunchQueued = true;
      } else {
        p1PunchQueued = true;
      }
    }
    if (pad0.specialPressed) {
      if (
        selectState.mode === 'lan_client' ||
        (activeTournamentMatchId && tournamentState.mode === 'lan_client')
      ) {
        p2SpecialQueued = true;
      } else {
        p1SpecialQueued = true;
      }
    }
    if (selectState.mode === '2p_local' && pad1.confirmPressed) {
      p2PunchQueued = true;
    }
    if (selectState.mode === '2p_local' && pad1.specialPressed) {
      p2SpecialQueued = true;
    }
  };

  const readSinglePlayerAxes = (pad0: GamepadSnapshot): { x: number; y: number } => {
    const p1KeyX = (pressedKeys.has('KeyD') ? 1 : 0) - (pressedKeys.has('KeyA') ? 1 : 0);
    const p1KeyY = (pressedKeys.has('KeyS') ? 1 : 0) - (pressedKeys.has('KeyW') ? 1 : 0);
    const arrowX =
      (pressedKeys.has('ArrowRight') ? 1 : 0) - (pressedKeys.has('ArrowLeft') ? 1 : 0);
    const arrowY =
      (pressedKeys.has('ArrowDown') ? 1 : 0) - (pressedKeys.has('ArrowUp') ? 1 : 0);

    return {
      x: Math.sign(p1KeyX + arrowX + pad0.moveX + latestTouchInput.moveX),
      y: Math.sign(p1KeyY + arrowY + pad0.moveY + latestTouchInput.moveY),
    };
  };

  const updateHoldForSpecial = (
    pad0: GamepadSnapshot,
    pad1: GamepadSnapshot,
    dt: number
  ): void => {
    const p1PunchHeld =
      pressedKeys.has('Space') ||
      pressedKeys.has('KeyF') ||
      pad0.confirmHeld ||
      latestTouchInput.punchHeld;
    const p2PunchHeld =
      pressedKeys.has('Enter') ||
      pressedKeys.has('NumpadEnter') ||
      pressedKeys.has('KeyL') ||
      pad1.confirmHeld;

    const isClientRole =
      selectState.mode === 'lan_client' ||
      (Boolean(activeTournamentMatchId) && tournamentState.mode === 'lan_client');

    if (isClientRole) {
      const anyHeld = p1PunchHeld || p2PunchHeld;
      if (anyHeld) {
        p2HoldTimer += dt;
        if (p2HoldTimer >= HOLD_FOR_SPECIAL_SECONDS) {
          p2SpecialQueued = true;
          p2HoldTimer = 0;
        }
      } else {
        p2HoldTimer = 0;
      }
      return;
    }

    if (p1PunchHeld && state.fighters[0].isSpecialReady) {
      p1HoldTimer += dt;
      if (p1HoldTimer >= HOLD_FOR_SPECIAL_SECONDS) {
        p1SpecialQueued = true;
        p1HoldTimer = 0;
      }
    } else {
      p1HoldTimer = 0;
    }

    if (p2PunchHeld && state.fighters[1].isSpecialReady) {
      p2HoldTimer += dt;
      if (p2HoldTimer >= HOLD_FOR_SPECIAL_SECONDS) {
        p2SpecialQueued = true;
        p2HoldTimer = 0;
      }
    } else {
      p2HoldTimer = 0;
    }
  };

  const readMatchInputs = (
    pad0: GamepadSnapshot,
    pad1: GamepadSnapshot,
    dt: number
  ): [FighterInput, FighterInput] => {
    if (activeTournamentMatchId) {
      const p1KeyX = (pressedKeys.has('KeyD') ? 1 : 0) - (pressedKeys.has('KeyA') ? 1 : 0);
      const p1KeyY = (pressedKeys.has('KeyS') ? 1 : 0) - (pressedKeys.has('KeyW') ? 1 : 0);
      const arrowX =
        (pressedKeys.has('ArrowRight') ? 1 : 0) - (pressedKeys.has('ArrowLeft') ? 1 : 0);
      const arrowY =
        (pressedKeys.has('ArrowDown') ? 1 : 0) - (pressedKeys.has('ArrowUp') ? 1 : 0);

      let p1: FighterInput;
      if (tournamentP1IsCpu) {
        const swapped: GameState = {
          ...state,
          fighters: [state.fighters[1], state.fighters[0]],
        };
        p1 = computeCpuInput(cpuControllerP1, swapped, dt);
      } else if (tournamentP1PeerId) {
        const remote = tournamentRemoteInputs.get(tournamentP1PeerId);
        p1 = {
          moveX: remote ? remote.moveX : 0,
          moveY: remote ? remote.moveY : 0,
          punchPressed: remote ? remote.punchQueued : false,
          specialPressed: remote ? remote.specialQueued : false,
        };
        if (remote) {
          remote.punchQueued = false;
          remote.specialQueued = false;
        }
      } else {
        p1 = {
          moveX: Math.sign(p1KeyX + pad0.moveX),
          moveY: Math.sign(p1KeyY + pad0.moveY),
          punchPressed: p1PunchQueued,
          specialPressed: p1SpecialQueued,
        };
      }

      let p2: FighterInput;
      if (tournamentP2IsCpu) {
        p2 = computeCpuInput(cpuController, state, dt);
      } else if (tournamentP2PeerId) {
        const remote = tournamentRemoteInputs.get(tournamentP2PeerId);
        p2 = {
          moveX: remote ? remote.moveX : 0,
          moveY: remote ? remote.moveY : 0,
          punchPressed: remote ? remote.punchQueued : false,
          specialPressed: remote ? remote.specialQueued : false,
        };
        if (remote) {
          remote.punchQueued = false;
          remote.specialQueued = false;
        }
      } else {
        p2 = {
          moveX: Math.sign(arrowX + pad1.moveX),
          moveY: Math.sign(arrowY + pad1.moveY),
          punchPressed: p2PunchQueued,
          specialPressed: p2SpecialQueued,
        };
      }

      p1PunchQueued = false;
      p2PunchQueued = false;
      p1SpecialQueued = false;
      p2SpecialQueued = false;
      return [p1, p2];
    }

    if (selectState.mode === 'lan_host') {
      const axes = readSinglePlayerAxes(pad0);
      const p1: FighterInput = {
        moveX: axes.x,
        moveY: axes.y,
        punchPressed: p1PunchQueued,
        specialPressed: p1SpecialQueued,
      };
      const p2: FighterInput = {
        moveX: remoteClientMoveX,
        moveY: remoteClientMoveY,
        punchPressed: remoteClientPunchQueued,
        specialPressed: remoteClientSpecialQueued,
      };
      p1PunchQueued = false;
      p1SpecialQueued = false;
      remoteClientPunchQueued = false;
      remoteClientSpecialQueued = false;
      return [p1, p2];
    }

    const p1KeyX = (pressedKeys.has('KeyD') ? 1 : 0) - (pressedKeys.has('KeyA') ? 1 : 0);
    const p1KeyY = (pressedKeys.has('KeyS') ? 1 : 0) - (pressedKeys.has('KeyW') ? 1 : 0);
    const arrowX =
      (pressedKeys.has('ArrowRight') ? 1 : 0) - (pressedKeys.has('ArrowLeft') ? 1 : 0);
    const arrowY =
      (pressedKeys.has('ArrowDown') ? 1 : 0) - (pressedKeys.has('ArrowUp') ? 1 : 0);

    const isSinglePlayerCpu =
      selectState.mode === '1p_cpu' ||
      selectState.mode === 'story' ||
      selectState.mode === 'roguelite';
    const p1MoveX = isSinglePlayerCpu
      ? Math.sign(p1KeyX + arrowX + pad0.moveX + latestTouchInput.moveX)
      : Math.sign(p1KeyX + pad0.moveX + latestTouchInput.moveX);
    const p1MoveY = isSinglePlayerCpu
      ? Math.sign(p1KeyY + arrowY + pad0.moveY + latestTouchInput.moveY)
      : Math.sign(p1KeyY + pad0.moveY + latestTouchInput.moveY);

    const p1: FighterInput = {
      moveX: p1MoveX,
      moveY: p1MoveY,
      punchPressed: p1PunchQueued,
      specialPressed: p1SpecialQueued,
    };

    const p2: FighterInput = isSinglePlayerCpu
      ? computeCpuInput(cpuController, state, dt)
      : {
          moveX: Math.sign(arrowX + pad1.moveX),
          moveY: Math.sign(arrowY + pad1.moveY),
          punchPressed: p2PunchQueued,
          specialPressed: p2SpecialQueued,
        };

    p1PunchQueued = false;
    p2PunchQueued = false;
    p1SpecialQueued = false;
    p2SpecialQueued = false;
    return [p1, p2];
  };

  const LOCAL_FIXED_DT = 1 / 120;
  const LAN_HOST_DT = 1 / 60;
  let accumulator = 0;
  let lastTime = performance.now();

  const frame = (now: number): void => {
    if (isPortraitBlocked()) {
      syncPortraitOverlay();
      lastTime = now;
      requestAnimationFrame(frame);
      return;
    }
    if (wasPortraitBlocked) {
      syncPortraitOverlay();
    }

    const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    const pad0 = gamepads.readSlot(0);
    const pad1 = gamepads.readSlot(1);
    if (pad0.confirmPressed || pad0.startPressed || pad1.confirmPressed || pad1.startPressed) {
      audio.unlock();
    }
    pollGamepadNavigation(pad0, pad1);

    const isCombatTouchActive =
      screen === 'match' &&
      state.status === 'playing' &&
      !(
        Boolean(activeTournamentMatchId) &&
        tournamentState.mode === 'lan_client' &&
        (!tournamentState.myPeerId ||
          (tournamentState.myPeerId !== tournamentP1PeerId &&
            tournamentState.myPeerId !== tournamentP2PeerId))
      );
    touchController.setCombatActive(isCombatTouchActive);
    latestTouchInput = touchController.consumeInputs();

    if (isCombatTouchActive) {
      if (latestTouchInput.pausePressed && selectState.mode !== 'lan_client') {
        state.status = state.status === 'playing' ? 'paused' : 'playing';
      }
      const isClientRole =
        selectState.mode === 'lan_client' ||
        (Boolean(activeTournamentMatchId) && tournamentState.mode === 'lan_client');
      if (latestTouchInput.punchPressed) {
        if (isClientRole) p2PunchQueued = true;
        else p1PunchQueued = true;
      }
      if (latestTouchInput.specialPressed) {
        if (isClientRole) p2SpecialQueued = true;
        else p1SpecialQueued = true;
      }
    }

    if (screen === 'menu') {
      menuState.animTime += frameDt;
      if (menuState.noticeTimer > 0) {
        menuState.noticeTimer = Math.max(0, menuState.noticeTimer - frameDt);
      }
      renderMainMenu(
        ctx,
        menuState,
        roster,
        assets,
        {
          muted: audio.muted,
          devMode: IS_DEV_DEBUG,
        },
        changelogData
      );
    } else if (screen === 'lan_lobby') {
      lanLobbyState.animTime += frameDt;
      renderLanLobby(ctx, lanLobbyState, { muted: audio.muted });
    } else if (screen === 'tournament_setup') {
      tournamentState.animTime += frameDt;
      renderTournamentSetup(ctx, tournamentState, roster, assets, { muted: audio.muted });
    } else if (screen === 'tournament_bracket') {
      tournamentState.animTime += frameDt;
      renderTournamentBracket(ctx, tournamentState, roster, assets, { muted: audio.muted });
    } else if (screen === 'tournament_vs') {
      tournamentState.animTime += frameDt;
      const vsMatch = findMatchById(tournamentState.rounds, tournamentState.currentMatchId);
      if (vsMatch) {
        renderTournamentVs(
          ctx,
          tournamentState,
          vsMatch,
          tournamentVsMatchNumber,
          roster,
          assets,
          { muted: audio.muted }
        );
      }
    } else if (screen === 'tournament_podium') {
      tournamentState.animTime += frameDt;
      renderTournamentPodium(ctx, tournamentState, roster, assets, { muted: audio.muted });
    } else if (screen === 'select') {
      selectState.animTime += frameDt;
      const maxScroll = getCarouselMaxScroll(roster.length);
      if (!selectState.isDraggingCarousel) {
        if (Math.abs(selectState.scrollVelocity) > 6) {
          selectState.targetScrollOffset = Math.max(
            0,
            Math.min(maxScroll, selectState.targetScrollOffset + selectState.scrollVelocity * frameDt)
          );
          selectState.scrollVelocity *= Math.exp(-8.5 * frameDt);
          if (
            selectState.targetScrollOffset <= 0 ||
            selectState.targetScrollOffset >= maxScroll
          ) {
            selectState.scrollVelocity = 0;
          }
        } else {
          selectState.scrollVelocity = 0;
        }
        selectState.targetScrollOffset = Math.max(0, Math.min(maxScroll, selectState.targetScrollOffset));
        const lerpAlpha = Math.min(1, frameDt * 14);
        selectState.scrollOffset += (selectState.targetScrollOffset - selectState.scrollOffset) * lerpAlpha;
        if (Math.abs(selectState.targetScrollOffset - selectState.scrollOffset) < 0.35) {
          selectState.scrollOffset = selectState.targetScrollOffset;
        }
      }
      if ((selectState.crabUnlockBannerTimer ?? 0) > 0) {
        selectState.crabUnlockBannerTimer = Math.max(
          0,
          (selectState.crabUnlockBannerTimer ?? 0) - frameDt
        );
      }
      if ((selectState.crabUnlockFlashTimer ?? 0) > 0) {
        selectState.crabUnlockFlashTimer = Math.max(
          0,
          (selectState.crabUnlockFlashTimer ?? 0) - frameDt
        );
      }
      if ((selectState.atariUnlockBannerTimer ?? 0) > 0) {
        selectState.atariUnlockBannerTimer = Math.max(
          0,
          (selectState.atariUnlockBannerTimer ?? 0) - frameDt
        );
      }
      if ((selectState.atariUnlockFlashTimer ?? 0) > 0) {
        selectState.atariUnlockFlashTimer = Math.max(
          0,
          (selectState.atariUnlockFlashTimer ?? 0) - frameDt
        );
      }
      renderSelectScreen(ctx, roster, selectState, assets, { muted: audio.muted });
    } else if (screen === 'story_map' && storyState && storyMapState) {
      storyState.animTime += frameDt;
      storyMapState.elapsed += frameDt;

      if (!storyMapState.landed && storyMapState.elapsed >= storyMapState.flightDuration) {
        storyMapState.landed = true;
        storyMapState.landingFlash = 1.0;
        audio.playPlaneLand();
      }
      if (storyMapState.landingFlash > 0) {
        storyMapState.landingFlash = Math.max(0, storyMapState.landingFlash - frameDt * 2.2);
      }

      if (
        storyMapState.elapsed >=
        storyMapState.flightDuration + storyMapState.arrivalBannerDuration
      ) {
        startStoryStageMatch();
      } else {
        renderStoryWorldMap(ctx, storyState, storyMapState, assets, { muted: audio.muted });
      }
    } else if (screen === 'story_continue' && storyState && storyContinueState) {
      storyContinueState.animTime += frameDt;
      if (!storyContinueState.gameOver) {
        storyContinueState.countdown = Math.max(0, storyContinueState.countdown - frameDt);
        const digit = Math.floor(storyContinueState.countdown);
        if (digit < storyContinueState.lastBeepDigit && digit >= 0) {
          storyContinueState.lastBeepDigit = digit;
          audio.playUiMove();
        }
        if (storyContinueState.countdown <= 0) {
          storyContinueState.gameOver = true;
          audio.playUiDisabled();
        }
      } else {
        storyContinueState.gameOverTimer -= frameDt;
        if (storyContinueState.gameOverTimer <= 0) {
          openMenu();
        }
      }
      if (screen === 'story_continue' && storyState && storyContinueState) {
        renderStoryContinueScreen(ctx, storyState, storyContinueState, assets, {
          muted: audio.muted,
        });
      }
    } else if (screen === 'story_ending' && storyState) {
      storyState.animTime += frameDt;
      renderStoryEndingScreen(ctx, storyState, assets, { muted: audio.muted });
    } else if (screen === 'story_real_ending' && storyState) {
      storyState.animTime += frameDt;
      renderStoryRealEndingScreen(ctx, storyState, assets, { muted: audio.muted });
    } else if (
      screen === 'roguelite_summary' &&
      activeRogueliteRun &&
      lastRogueliteBreakdown
    ) {
      const rlFighter =
        allFighters.find((f) => f.id === activeRogueliteRun!.fighterId) ?? roster[0];
      renderRogueliteSummaryScreen(
        ctx,
        activeRogueliteRun,
        lastRogueliteBreakdown,
        rlFighter,
        rogueliteSummarySelected,
        assets,
        { muted: audio.muted }
      );
    } else if (screen === 'roguelite_shop' && activeRogueliteRun) {
      const rlFighter =
        allFighters.find((f) => f.id === activeRogueliteRun!.fighterId) ?? roster[0];
      const rlProfile =
        rogueliteProfile ?? loadFighterRogueliteProfile(activeRogueliteRun.fighterId);
      renderRogueliteTempShopScreen(
        ctx,
        activeRogueliteRun,
        rlProfile,
        rlFighter,
        rogueliteTempShopSelected,
        assets,
        { muted: audio.muted }
      );
    } else if (screen === 'roguelite_perm_shop') {
      const fid =
        roguelitePermShopFighterId ?? roster[selectState.p1Index % roster.length]?.id ?? roster[0].id;
      const rlFighter = allFighters.find((f) => f.id === fid) ?? roster[0];
      const rlProfile = rogueliteProfile ?? loadFighterRogueliteProfile(fid);
      renderRoguelitePermShopScreen(
        ctx,
        rlProfile,
        rlFighter,
        roguelitePermShopSelected,
        rogueliteEndRunSummary,
        assets,
        { muted: audio.muted }
      );
    } else if (screen === 'post_fight' && postFightState) {
      postFightState.animTime += frameDt;
      if (
        postFightState.mode === 'tournament_local' ||
        postFightState.mode === 'tournament_lan_host'
      ) {
        postFightState.tournamentAutoAdvanceTimer -= frameDt;
        if (postFightState.tournamentAutoAdvanceTimer <= 0) {
          finalizeTournamentPostFight();
        }
      } else if (postFightState.mode === 'tournament_lan_client') {
        postFightState.tournamentAutoAdvanceTimer = Math.max(
          0,
          postFightState.tournamentAutoAdvanceTimer - frameDt
        );
      }
      if (screen === 'post_fight' && postFightState) {
        renderPostFightScreen(ctx, postFightState, allFighters, assets, { muted: audio.muted });
      }
    } else {
      if (grandFinalBannerTimer > 0) {
        grandFinalBannerTimer = Math.max(0, grandFinalBannerTimer - frameDt);
      }
      updateHoldForSpecial(pad0, pad1, frameDt);
      const isTournamentLanClient =
        Boolean(activeTournamentMatchId) && tournamentState.mode === 'lan_client';
      const isTournamentLanHost =
        Boolean(activeTournamentMatchId) && tournamentState.mode === 'lan_host';
      const isTournamentClientFighter =
        isTournamentLanClient &&
        Boolean(tournamentState.myPeerId) &&
        (tournamentState.myPeerId === tournamentP1PeerId ||
          tournamentState.myPeerId === tournamentP2PeerId);

      if (isTournamentLanClient) {
        if (isTournamentClientFighter) {
          const axes = readSinglePlayerAxes(pad0);
          clientSendAccum += frameDt;
          const changed = axes.x !== lastSentClientX || axes.y !== lastSentClientY;
          if (p2PunchQueued || p2SpecialQueued || changed || clientSendAccum >= LAN_HOST_DT) {
            tournamentLan.send({
              type: 'tournament_player_input',
              moveX: axes.x,
              moveY: axes.y,
              punchPressed: p2PunchQueued,
              specialPressed: p2SpecialQueued,
            });
            lastSentClientX = axes.x;
            lastSentClientY = axes.y;
            p2PunchQueued = false;
            p2SpecialQueued = false;
            clientSendAccum = 0;
          }
        } else {
          p2PunchQueued = false;
          p2SpecialQueued = false;
        }
      } else if (isTournamentLanHost) {
        accumulator += frameDt;
        while (accumulator >= LAN_HOST_DT) {
          const inputs = readMatchInputs(pad0, pad1, LAN_HOST_DT);
          stepGame(state, inputs, LAN_HOST_DT);
          audio.playEvents(state.events);
          tournamentLan.send({ type: 'tournament_match_state', state });
          accumulator -= LAN_HOST_DT;
        }
      } else if (selectState.mode === 'lan_client') {
        const axes = readSinglePlayerAxes(pad0);
        clientSendAccum += frameDt;
        const changed = axes.x !== lastSentClientX || axes.y !== lastSentClientY;
        if (p2PunchQueued || p2SpecialQueued || changed || clientSendAccum >= LAN_HOST_DT) {
          lanSession.send({
            type: 'client_input',
            moveX: axes.x,
            moveY: axes.y,
            punchPressed: p2PunchQueued,
            specialPressed: p2SpecialQueued,
          });
          lastSentClientX = axes.x;
          lastSentClientY = axes.y;
          p2PunchQueued = false;
          p2SpecialQueued = false;
          clientSendAccum = 0;
        }
      } else if (selectState.mode === 'lan_host') {
        accumulator += frameDt;
        while (accumulator >= LAN_HOST_DT) {
          const inputs = readMatchInputs(pad0, pad1, LAN_HOST_DT);
          stepGame(state, inputs, LAN_HOST_DT);
          audio.playEvents(state.events);
          lanSession.send({ type: 'state_sync', state });
          accumulator -= LAN_HOST_DT;
        }
      } else {
        accumulator += frameDt;
        while (accumulator >= LOCAL_FIXED_DT) {
          const inputs = readMatchInputs(pad0, pad1, LOCAL_FIXED_DT);
          stepGame(state, inputs, LOCAL_FIXED_DT);
          audio.playEvents(state.events);
          accumulator -= LOCAL_FIXED_DT;
        }
      }

      // Transição automática para a Tela Pós-Luta (Street Fighter II) após o ~1s de K.O. / TIME OVER
      const isAuthoritativeHost =
        !isTournamentLanClient && selectState.mode !== 'lan_client';
      if (
        isAuthoritativeHost &&
        (state.status === 'ko' || state.status === 'timeup') &&
        state.matchEndDelay <= 0
      ) {
        enterPostFightFromMatch();
        if (postFightState) {
          renderPostFightScreen(ctx, postFightState, roster, assets, { muted: audio.muted });
        }
        if (IS_DEV_DEBUG && devWarpMenuOpen) {
      renderDevWarpOverlay(ctx);
    }

    requestAnimationFrame(frame);
        return;
      }

      const p1Tag = activeTournamentMatchId
        ? tournamentP1IsCpu
          ? 'CPU'
          : 'P1'
        : selectState.mode === 'lan_host' || selectState.mode === 'lan_client'
          ? 'P1 (HOST)'
          : 'P1';
      const rogueliteStageCfg =
        selectState.mode === 'roguelite' && activeRogueliteRun
          ? getRogueliteStageConfig(activeRogueliteRun.currentStage)
          : null;
      const storyOpp = selectState.mode === 'story' && storyState ? getCurrentStoryOpponent(storyState) : null;
      const p2Tag = activeTournamentMatchId
        ? tournamentP2IsCpu
          ? 'CPU'
          : 'P2'
        : rogueliteStageCfg
          ? rogueliteStageCfg.label
          : storyOpp
          ? storyState?.inUnderworld
            ? storyOpp.isFinalBoss
              ? `CHEFE SUPREMO · ${storyOpp.countryName.toUpperCase()}`
              : `UNDERWORLD · ${storyOpp.countryName.toUpperCase()}`
            : storyOpp.isFinalBoss
              ? `CHEFE · ${storyOpp.countryName.toUpperCase()}`
              : `EST. ${storyOpp.stageNumber} · ${storyOpp.countryName.toUpperCase()}`
          : selectState.mode === '1p_cpu'
            ? selectState.difficulty === 'profissional'
              ? 'CPU (PRO)'
              : selectState.difficulty === 'amador'
                ? 'CPU (AMADOR)'
                : 'CPU (INICIANTE)'
            : selectState.mode === 'lan_host' || selectState.mode === 'lan_client'
              ? 'P2 (LAN)'
              : 'P2';
      const spectatorBanner =
        isTournamentLanClient && !isTournamentClientFighter
          ? '👁 MODO ESPECTADOR — ASSISTINDO AO VIVO'
          : undefined;
      const touchControlFighterId: 1 | 2 =
        selectState.mode === 'lan_client' ||
        (isTournamentLanClient && tournamentState.myPeerId === tournamentP2PeerId)
          ? 2
          : 1;
      renderGame(ctx, state, assets, {
        muted: audio.muted,
        p1Tag,
        p2Tag,
        spectatorBanner,
        tournamentMatch: Boolean(activeTournamentMatchId),
        isGrandFinal: activeMatchIsGrandFinal,
        grandFinalBannerTimer,
        touchControls: touchController.getVisualState(frameDt),
        touchControlFighterId,
      });
    }

    if (IS_DEV_DEBUG && devWarpMenuOpen) {
      renderDevWarpOverlay(ctx);
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
