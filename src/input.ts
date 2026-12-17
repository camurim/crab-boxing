import { WORLD_HEIGHT, WORLD_WIDTH } from './physics';

export type TouchOverrideMode = 'auto' | 'on' | 'off';

export const VIRTUAL_CONTROLS_LAYOUT = {
  // Margens de segurança amplas nas laterais e base para evitar notch/câmera frontal e gestos do Android
  joystick: {
    cx: 126,
    cy: 438,
    radius: 65,
    knobRadius: 26,
    deadzone: 0.15,
    captureRadius: 118,
  },
  punchBtn: {
    cx: 674,
    cy: 446,
    radius: 48,
    hitRadius: 58,
  },
  specialBtn: {
    cx: 584,
    cy: 392,
    radius: 36,
    hitRadius: 46,
  },
  pauseBtn: {
    x: 378,
    y: 84,
    w: 44,
    h: 24,
  },
} as const;

export interface VirtualControlsVisualState {
  visible: boolean;
  joystickActive: boolean;
  knobDx: number; // -1..1 relativo ao raio do joystick
  knobDy: number; // -1..1 relativo ao raio do joystick
  punchPressed: boolean;
  specialPressed: boolean;
  pausePressed: boolean;
}

export interface VirtualControlsFrameInput {
  moveX: number;
  moveY: number;
  punchPressed: boolean;
  punchHeld: boolean;
  specialPressed: boolean;
  pausePressed: boolean;
}

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
  );
}

/**
 * Gerenciador Multi-Touch de controles virtuais (Analógico Esquerdo + SOCO + ESPECIAL + PAUSA).
 * Rastreia cada dedo por `Touch.identifier` para permitir movimentação simultânea com ataques,
 * além de suportar mouse/pointer quando o modo Touch é forçado no desktop para testes.
 */
export class TouchController {
  private readonly canvas: HTMLCanvasElement;
  public readonly isNativeTouchDevice: boolean;
  public overrideMode: TouchOverrideMode = 'auto';

  private combatActive = false;

  // Rastreamento multi-touch por identificador (usamos -1 para simulação via mouse no modo force ON)
  private joystickPointerId: number | null = null;
  private punchPointerId: number | null = null;
  private specialPointerId: number | null = null;

  private knobDx = 0;
  private knobDy = 0;
  private moveX = 0;
  private moveY = 0;

  private punchHeld = false;
  private punchEdgeQueued = false;
  private specialHeld = false;
  private specialEdgeQueued = false;
  private pauseEdgeQueued = false;
  private pauseFlashTimer = 0;

  private onFirstInteraction?: () => void;

  constructor(canvas: HTMLCanvasElement, onFirstInteraction?: () => void) {
    this.canvas = canvas;
    this.isNativeTouchDevice = detectTouchDevice();
    this.onFirstInteraction = onFirstInteraction;

    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.handleTouchEnd, { passive: false });
    this.canvas.addEventListener('touchcancel', this.handleTouchEnd, { passive: false });

    // Suporte a clique/arraste com mouse quando o usuário força o overlay Touch no desktop
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  public isOverlayEnabled(): boolean {
    if (this.overrideMode === 'on') return true;
    if (this.overrideMode === 'off') return false;
    return this.isNativeTouchDevice;
  }

  public isVisible(): boolean {
    return this.combatActive && this.isOverlayEnabled();
  }

  public cycleOverrideMode(): TouchOverrideMode {
    const order: TouchOverrideMode[] = ['auto', 'on', 'off'];
    const idx = order.indexOf(this.overrideMode);
    this.overrideMode = order[(idx + 1) % order.length];
    if (!this.isVisible()) {
      this.reset();
    }
    return this.overrideMode;
  }

  public setCombatActive(active: boolean): void {
    if (this.combatActive === active) return;
    this.combatActive = active;
    if (!active) {
      this.reset();
    }
  }

  public reset(): void {
    this.joystickPointerId = null;
    this.punchPointerId = null;
    this.specialPointerId = null;
    this.knobDx = 0;
    this.knobDy = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.punchHeld = false;
    this.punchEdgeQueued = false;
    this.specialHeld = false;
    this.specialEdgeQueued = false;
    this.pauseEdgeQueued = false;
    this.pauseFlashTimer = 0;
  }

  public getVisualState(dt = 0): VirtualControlsVisualState {
    if (this.pauseFlashTimer > 0) {
      this.pauseFlashTimer = Math.max(0, this.pauseFlashTimer - dt);
    }
    return {
      visible: this.isVisible(),
      joystickActive: this.joystickPointerId !== null,
      knobDx: this.knobDx,
      knobDy: this.knobDy,
      punchPressed: this.punchHeld,
      specialPressed: this.specialHeld,
      pausePressed: this.pauseFlashTimer > 0,
    };
  }

  public consumeInputs(): VirtualControlsFrameInput {
    const result: VirtualControlsFrameInput = {
      moveX: this.isVisible() ? this.moveX : 0,
      moveY: this.isVisible() ? this.moveY : 0,
      punchPressed: this.isVisible() ? this.punchEdgeQueued : false,
      punchHeld: this.isVisible() ? this.punchHeld : false,
      specialPressed: this.isVisible() ? this.specialEdgeQueued : false,
      pausePressed: this.isVisible() ? this.pauseEdgeQueued : false,
    };
    this.punchEdgeQueued = false;
    this.specialEdgeQueued = false;
    this.pauseEdgeQueued = false;
    return result;
  }

  private toWorldCoords(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_WIDTH,
      y: ((clientY - rect.top) / rect.height) * WORLD_HEIGHT,
    };
  }

  private updateJoystickFromPoint(wx: number, wy: number): void {
    const { cx, cy, radius, deadzone } = VIRTUAL_CONTROLS_LAYOUT.joystick;
    const dx = wx - cx;
    const dy = wy - cy;
    const dist = Math.hypot(dx, dy);

    if (dist <= 0.001) {
      this.knobDx = 0;
      this.knobDy = 0;
      this.moveX = 0;
      this.moveY = 0;
      return;
    }

    const clamped = Math.min(dist, radius);
    const nx = dx / dist;
    const ny = dy / dist;
    const normMag = clamped / radius;

    this.knobDx = nx * normMag;
    this.knobDy = ny * normMag;

    if (normMag < deadzone) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      // Converte vetor normalizado em 8 direções responsivas (mantendo precisão no ringue)
      const angle = Math.atan2(ny, nx);
      const octant = Math.round(angle / (Math.PI / 4));
      const snapped = octant * (Math.PI / 4);
      const sx = Math.cos(snapped);
      const sy = Math.sin(snapped);
      this.moveX = Math.abs(sx) < 0.35 ? 0 : Math.sign(sx);
      this.moveY = Math.abs(sy) < 0.35 ? 0 : Math.sign(sy);
    }
  }

  private handlePointerStart(id: number, clientX: number, clientY: number): boolean {
    if (!this.isVisible()) return false;
    const pt = this.toWorldCoords(clientX, clientY);
    if (!pt) return false;

    const { joystick, punchBtn, specialBtn, pauseBtn } = VIRTUAL_CONTROLS_LAYOUT;

    // 1. Botão de Pausa no topo central
    if (
      pt.x >= pauseBtn.x - 10 &&
      pt.x <= pauseBtn.x + pauseBtn.w + 10 &&
      pt.y >= pauseBtn.y - 8 &&
      pt.y <= pauseBtn.y + pauseBtn.h + 8
    ) {
      this.onFirstInteraction?.();
      this.pauseEdgeQueued = true;
      this.pauseFlashTimer = 0.16;
      return true;
    }

    // 2. Botão Principal de Soco (canto inferior direito)
    if (
      this.punchPointerId === null &&
      Math.hypot(pt.x - punchBtn.cx, pt.y - punchBtn.cy) <= punchBtn.hitRadius
    ) {
      this.onFirstInteraction?.();
      this.punchPointerId = id;
      this.punchHeld = true;
      this.punchEdgeQueued = true;
      return true;
    }

    // 3. Botão de Golpe Especial (acima/esquerda do soco)
    if (
      this.specialPointerId === null &&
      Math.hypot(pt.x - specialBtn.cx, pt.y - specialBtn.cy) <= specialBtn.hitRadius
    ) {
      this.onFirstInteraction?.();
      this.specialPointerId = id;
      this.specialHeld = true;
      this.specialEdgeQueued = true;
      return true;
    }

    // 4. Analógico Virtual (canto inferior esquerdo — aceita toque amplo na metade esquerda inferior)
    const distJoy = Math.hypot(pt.x - joystick.cx, pt.y - joystick.cy);
    if (
      this.joystickPointerId === null &&
      (distJoy <= joystick.captureRadius || (pt.x <= WORLD_WIDTH * 0.42 && pt.y >= WORLD_HEIGHT * 0.52))
    ) {
      this.onFirstInteraction?.();
      this.joystickPointerId = id;
      this.updateJoystickFromPoint(pt.x, pt.y);
      return true;
    }

    return false;
  }

  private handlePointerMove(id: number, clientX: number, clientY: number): boolean {
    if (id !== this.joystickPointerId) return false;
    const pt = this.toWorldCoords(clientX, clientY);
    if (!pt) return false;
    this.updateJoystickFromPoint(pt.x, pt.y);
    return true;
  }

  private handlePointerEnd(id: number): boolean {
    let handled = false;
    if (id === this.joystickPointerId) {
      this.joystickPointerId = null;
      this.knobDx = 0;
      this.knobDy = 0;
      this.moveX = 0;
      this.moveY = 0;
      handled = true;
    }
    if (id === this.punchPointerId) {
      this.punchPointerId = null;
      this.punchHeld = false;
      handled = true;
    }
    if (id === this.specialPointerId) {
      this.specialPointerId = null;
      this.specialHeld = false;
      handled = true;
    }
    return handled;
  }

  private readonly handleTouchStart = (event: TouchEvent): void => {
    if (!this.isVisible()) return;
    let capturedAny = false;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const t = event.changedTouches[i];
      if (this.handlePointerStart(t.identifier, t.clientX, t.clientY)) {
        capturedAny = true;
      }
    }
    if (capturedAny) {
      event.preventDefault();
    }
  };

  private readonly handleTouchMove = (event: TouchEvent): void => {
    if (!this.isVisible()) return;
    let handled = false;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const t = event.changedTouches[i];
      if (this.handlePointerMove(t.identifier, t.clientX, t.clientY)) {
        handled = true;
      }
    }
    if (handled || this.joystickPointerId !== null) {
      event.preventDefault();
    }
  };

  private readonly handleTouchEnd = (event: TouchEvent): void => {
    let handled = false;
    for (let i = 0; i < event.changedTouches.length; i++) {
      const t = event.changedTouches[i];
      if (this.handlePointerEnd(t.identifier)) {
        handled = true;
      }
    }
    if (handled && this.isVisible()) {
      event.preventDefault();
    }
  };

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (event.button !== 0 || this.overrideMode !== 'on' || !this.isVisible()) return;
    if (this.handlePointerStart(-1, event.clientX, event.clientY)) {
      event.preventDefault();
    }
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (this.joystickPointerId !== -1) return;
    this.handlePointerMove(-1, event.clientX, event.clientY);
  };

  private readonly handleMouseUp = (): void => {
    this.handlePointerEnd(-1);
  };
}

export type KonamiToken = 'up' | 'down' | 'left' | 'right' | 'b' | 'a';

const KONAMI_SEQUENCE: readonly KonamiToken[] = [
  'up',
  'up',
  'down',
  'down',
  'left',
  'right',
  'left',
  'right',
  'b',
  'a',
];

/**
 * Detector do clássico Konami Code (↑ ↑ ↓ ↓ ← → ← → B A) com janela deslizante
 * e timeout de 3 segundos entre entradas, suportando Teclado (Setas ou WASD + B/A) e Gamepad.
 */
export class KonamiCodeDetector {
  private readonly timeoutMs: number;
  private index = 0;
  private lastInputTime = 0;

  constructor(timeoutMs = 3000) {
    this.timeoutMs = timeoutMs;
  }

  public reset(): void {
    this.index = 0;
    this.lastInputTime = 0;
  }

  public getProgress(): number {
    return this.index;
  }

  /**
   * Mapeia event.code do teclado para o token esperado (resolvendo KeyA como 'left'
   * durante a parte direcional e como 'a' no passo final).
   */
  public mapKeyboardCode(code: string): KonamiToken | null {
    const expected = KONAMI_SEQUENCE[this.index];
    if (code === 'ArrowUp' || code === 'KeyW') return 'up';
    if (code === 'ArrowDown' || code === 'KeyS') return 'down';
    if (code === 'ArrowRight' || code === 'KeyD') return 'right';
    if (code === 'KeyB') return 'b';
    if (code === 'ArrowLeft') return 'left';
    if (code === 'KeyA') {
      return expected === 'a' ? 'a' : 'left';
    }
    return null;
  }

  /**
   * Registra um token e retorna `{ completed, consumed }`:
   * - `completed`: true quando a sequência completa de 10 entradas é concluída.
   * - `consumed`: true quando o jogador já completou as 8 direções e pressionou B/A,
   *   evitando que B/A dispare ações normais de menu durante o desbloqueio.
   */
  public push(token: KonamiToken, now = performance.now()): { completed: boolean; consumed: boolean } {
    if (this.index > 0 && now - this.lastInputTime > this.timeoutMs) {
      this.index = 0;
    }

    const expected = KONAMI_SEQUENCE[this.index];
    if (token === expected) {
      const wasFinalPhase = this.index >= 8;
      this.index += 1;
      this.lastInputTime = now;

      if (this.index >= KONAMI_SEQUENCE.length) {
        this.index = 0;
        this.lastInputTime = 0;
        return { completed: true, consumed: true };
      }
      return { completed: false, consumed: wasFinalPhase };
    }

    // Fallback inteligente de prefixo (ex.: 3x 'up' seguidos mantém o progresso em 2)
    if (token === 'up') {
      this.index = this.index >= 2 ? 2 : 1;
      this.lastInputTime = now;
    } else {
      this.index = 0;
      this.lastInputTime = 0;
    }
    return { completed: false, consumed: false };
  }
}

