import type { FighterProfile } from './physics';

export type AssetSlotName =
  | 'headNormal'
  | 'headHit'
  | 'headSelect'
  | 'headHud'
  | 'headWin'
  | 'headLose'
  | 'armSprite';

export interface AssetSlot {
  loaded: boolean;
  img: HTMLImageElement | null;
}

export interface FighterAssetSlots {
  headNormal: AssetSlot;
  headHit: AssetSlot;
  headSelect: AssetSlot;
  headHud: AssetSlot;
  headWin: AssetSlot;
  headLose: AssetSlot;
  armSprite: AssetSlot;
}

export interface ResolvedHeadHit {
  img: HTMLImageElement | null;
  /** Verdadeiro quando headHit não existe e reutilizamos headNormal com efeito visual extra de tontura. */
  isFallbackFromNormal: boolean;
}

export interface ResolvedHeadLose {
  img: HTMLImageElement | null;
  /** Verdadeiro quando headLose e headHit não existem e reutilizamos headNormal em tons dessaturados/cinza. */
  shouldDesaturate: boolean;
}

function createEmptySlot(): AssetSlot {
  return { loaded: false, img: null };
}

function normalizeAssetPath(path: string): string {
  if (path.startsWith('./') || path.startsWith('/') || path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `./${path}`;
}

export class AssetManager {
  private readonly byFighterId = new Map<string, FighterAssetSlots>();
  private readonly worldMap: AssetSlot = createEmptySlot();
  private readonly underworldMap: AssetSlot = createEmptySlot();
  private worldMapRequested = false;
  private underworldMapRequested = false;

  public preloadWorldMap(path = 'world_map.jpeg'): void {
    if (this.worldMapRequested) {
      return;
    }
    this.worldMapRequested = true;
    this.loadSlot(this.worldMap, path);
  }

  public getWorldMap(): HTMLImageElement | null {
    return this.worldMap.loaded ? this.worldMap.img : null;
  }

  public preloadUnderworldMap(path = 'underworld_map.jpeg'): void {
    if (this.underworldMapRequested) {
      return;
    }
    this.underworldMapRequested = true;
    this.loadSlot(this.underworldMap, path);
  }

  public getUnderworldMap(): HTMLImageElement | null {
    return this.underworldMap.loaded ? this.underworldMap.img : null;
  }

  private loadSlot(slot: AssetSlot, path?: string): void {
    if (!path || !path.trim()) {
      slot.loaded = false;
      slot.img = null;
      return;
    }

    const img = new Image();
    slot.img = img;
    slot.loaded = false;

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        slot.loaded = true;
      } else {
        slot.loaded = false;
      }
    };

    img.onerror = () => {
      // Fallback silencioso: nunca trava o jogo se o PNG retornar 404 ou falhar
      slot.loaded = false;
    };

    img.src = normalizeAssetPath(path.trim());
  }

  public preloadRoster(profiles: readonly FighterProfile[]): void {
    for (const profile of profiles) {
      if (this.byFighterId.has(profile.id)) {
        continue;
      }

      const slots: FighterAssetSlots = {
        headNormal: createEmptySlot(),
        headHit: createEmptySlot(),
        headSelect: createEmptySlot(),
        headHud: createEmptySlot(),
        headWin: createEmptySlot(),
        headLose: createEmptySlot(),
        armSprite: createEmptySlot(),
      };

      this.byFighterId.set(profile.id, slots);

      this.loadSlot(slots.headNormal, profile.headNormal);
      this.loadSlot(slots.headHit, profile.headHit);
      this.loadSlot(slots.headSelect, profile.headSelect);
      this.loadSlot(slots.headHud, profile.headHud);
      this.loadSlot(slots.headWin, profile.headWin);
      this.loadSlot(slots.headLose, profile.headLose);
      this.loadSlot(slots.armSprite, profile.armSprite);
    }
  }

  public getSlots(fighterId: string): FighterAssetSlots | undefined {
    return this.byFighterId.get(fighterId);
  }

  public getHeadNormal(fighterId: string): HTMLImageElement | null {
    const slot = this.byFighterId.get(fighterId)?.headNormal;
    return slot && slot.loaded ? slot.img : null;
  }

  /**
   * Fallback inteligente para headHit:
   * 1. Usa headHit se carregado.
   * 2. Reutiliza headNormal (marcando isFallbackFromNormal=true para o renderer aplicar efeito de tontura).
   * 3. Caso contrário, retorna null para o desenho vetorial procedural.
   */
  public getHeadHit(fighterId: string): ResolvedHeadHit {
    const slots = this.byFighterId.get(fighterId);
    if (!slots) {
      return { img: null, isFallbackFromNormal: false };
    }
    if (slots.headHit.loaded && slots.headHit.img) {
      return { img: slots.headHit.img, isFallbackFromNormal: false };
    }
    if (slots.headNormal.loaded && slots.headNormal.img) {
      return { img: slots.headNormal.img, isFallbackFromNormal: true };
    }
    return { img: null, isFallbackFromNormal: false };
  }

  /**
   * Fallback inteligente para headSelect:
   * 1. Usa headSelect se carregado.
   * 2. Reutiliza headNormal redimensionado se carregado.
   * 3. Caso contrário, retorna null para o placeholder vetorial.
   */
  public getHeadSelect(fighterId: string): HTMLImageElement | null {
    const slots = this.byFighterId.get(fighterId);
    if (!slots) return null;
    if (slots.headSelect.loaded && slots.headSelect.img) {
      return slots.headSelect.img;
    }
    if (slots.headNormal.loaded && slots.headNormal.img) {
      return slots.headNormal.img;
    }
    return null;
  }

  /**
   * Fallback inteligente para headHud:
   * 1. Usa headHud se carregado.
   * 2. Reutiliza headNormal redimensionado se carregado.
   * 3. Caso contrário, retorna null para o placeholder vetorial.
   */
  public getHeadHud(fighterId: string): HTMLImageElement | null {
    const slots = this.byFighterId.get(fighterId);
    if (!slots) return null;
    if (slots.headHud.loaded && slots.headHud.img) {
      return slots.headHud.img;
    }
    if (slots.headNormal.loaded && slots.headNormal.img) {
      return slots.headNormal.img;
    }
    return null;
  }

  /**
   * Fallback inteligente para headWin (tela de vitória pós-luta):
   * 1. Usa headWin se carregado.
   * 2. Reutiliza headSelect se carregado.
   * 3. Reutiliza headNormal se carregado.
   * 4. Caso contrário, retorna null para o placeholder vetorial.
   */
  public getHeadWin(fighterId: string): HTMLImageElement | null {
    const slots = this.byFighterId.get(fighterId);
    if (!slots) return null;
    if (slots.headWin.loaded && slots.headWin.img) {
      return slots.headWin.img;
    }
    if (slots.headSelect.loaded && slots.headSelect.img) {
      return slots.headSelect.img;
    }
    if (slots.headNormal.loaded && slots.headNormal.img) {
      return slots.headNormal.img;
    }
    return null;
  }

  /**
   * Fallback inteligente para headLose (tela de derrota pós-luta):
   * 1. Usa headLose se carregado.
   * 2. Reutiliza headHit se carregado.
   * 3. Reutiliza headNormal com shouldDesaturate=true (tons cinza/dessaturados).
   * 4. Caso contrário, retorna null com shouldDesaturate=true para o placeholder vetorial.
   */
  public getHeadLose(fighterId: string): ResolvedHeadLose {
    const slots = this.byFighterId.get(fighterId);
    if (!slots) {
      return { img: null, shouldDesaturate: true };
    }
    if (slots.headLose.loaded && slots.headLose.img) {
      return { img: slots.headLose.img, shouldDesaturate: false };
    }
    if (slots.headHit.loaded && slots.headHit.img) {
      return { img: slots.headHit.img, shouldDesaturate: false };
    }
    if (slots.headNormal.loaded && slots.headNormal.img) {
      return { img: slots.headNormal.img, shouldDesaturate: true };
    }
    return { img: null, shouldDesaturate: true };
  }

  public getArmSprite(fighterId: string): HTMLImageElement | null {
    const slot = this.byFighterId.get(fighterId)?.armSprite;
    return slot && slot.loaded ? slot.img : null;
  }
}
