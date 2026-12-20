import type { NemesisIntroReaction } from './nemesis';
import type { CombatEvent } from './physics';

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private planeFlightStop: (() => void) | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopPlaneFlight();
    }
    return this.muted;
  }

  /**
   * Som sintetizado de motor de aviãozinho monomotor + vento durante o voo no Mapa-Múndi.
   */
  public startPlaneFlight(durationSeconds = 2.8): void {
    this.stopPlaneFlight();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = Math.max(0.4, durationSeconds);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.11, now + 0.2);
    masterGain.gain.setValueAtTime(0.11, now + Math.max(0.25, dur - 0.35));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.04);
    masterGain.connect(ctx.destination);

    // Motor monomotor (oscilador grave modulado por LFO simulando a hélice)
    const engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.setValueAtTime(78, now);
    engineOsc.frequency.linearRampToValueAtTime(102, now + dur * 0.45);
    engineOsc.frequency.linearRampToValueAtTime(84, now + dur);

    const propLfo = ctx.createOscillator();
    propLfo.type = 'sine';
    propLfo.frequency.setValueAtTime(15, now);
    propLfo.frequency.linearRampToValueAtTime(19, now + dur * 0.5);
    propLfo.frequency.linearRampToValueAtTime(13, now + dur);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(14, now);
    propLfo.connect(lfoGain);
    lfoGain.connect(engineOsc.frequency);

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.setValueAtTime(340, now);
    engineFilter.Q.setValueAtTime(1.4, now);

    const engineGain = ctx.createGain();
    engineGain.gain.setValueAtTime(0.55, now);

    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    // Vento contínuo suave (ruído em loop com bandpass)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.getNoiseBuffer(ctx);
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(720, now);
    windFilter.frequency.linearRampToValueAtTime(1120, now + dur * 0.5);
    windFilter.frequency.linearRampToValueAtTime(640, now + dur);
    windFilter.Q.setValueAtTime(0.9, now);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.32, now);

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    engineOsc.start(now);
    propLfo.start(now);
    windSrc.start(now);

    const stopAt = now + dur + 0.08;
    engineOsc.stop(stopAt);
    propLfo.stop(stopAt);
    windSrc.stop(stopAt);

    let stopped = false;
    this.planeFlightStop = () => {
      if (stopped) return;
      stopped = true;
      try {
        const t = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), t);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        engineOsc.stop(t + 0.05);
        propLfo.stop(t + 0.05);
        windSrc.stop(t + 0.05);
      } catch {
        // Ignora caso os nós já tenham sido encerrados
      }
      this.planeFlightStop = null;
    };
  }

  public stopPlaneFlight(): void {
    if (this.planeFlightStop) {
      this.planeFlightStop();
    }
  }

  /** Acorde curto estilo arcade + impacto leve ao pousar no país de destino. */
  public playPlaneLand(): void {
    this.stopPlaneFlight();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Impacto leve de pouso
    this.tone(ctx, now, 165, 58, 0.14, 'triangle', 0.18);
    this.filteredNoise(ctx, now, 0.08, 'lowpass', 480, 0.9, 0.14);

    // Acorde arcade curto (D5 + F#5 + A5 -> D6)
    const chord = [587.33, 739.99, 880.0];
    for (let i = 0; i < chord.length; i++) {
      this.tone(ctx, now + 0.03 + i * 0.025, chord[i], chord[i] * 1.002, 0.28, 'square', 0.08);
      this.tone(ctx, now + 0.03 + i * 0.025, chord[i] * 0.5, chord[i] * 0.5, 0.26, 'triangle', 0.07);
    }
    this.tone(ctx, now + 0.11, 1174.66, 1174.66, 0.34, 'triangle', 0.11);
  }

  /** Trovão dramático + grave profundo ao abrir o portal secreto para o Underworld. */
  public playUnderworldPortal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Clarão / trovão inicial
    this.filteredNoise(ctx, now, 0.65, 'lowpass', 620, 0.9, 0.34);
    this.filteredNoise(ctx, now + 0.06, 0.45, 'bandpass', 1100, 1.2, 0.18);

    // Sub-grave abissal descendente
    this.tone(ctx, now, 110, 34, 0.9, 'sawtooth', 0.22);
    this.tone(ctx, now + 0.04, 73.42, 28, 0.95, 'sine', 0.28);

    // Acorde sombrio diminuto (D3 + F3 + Ab3 + B3)
    const darkChord = [146.83, 174.61, 207.65, 246.94];
    for (let i = 0; i < darkChord.length; i++) {
      this.tone(ctx, now + 0.12 + i * 0.05, darkChord[i], darkChord[i] * 0.96, 0.72, 'sawtooth', 0.075);
    }
  }

  /** Varredura rápida de frequência estilo sci-fi anos 80 (Portal Temporal / DeLorean do Atari). */
  public playTimeWarp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Abertura elétrica do vórtice (ruído filtrado em banda estreita)
    this.filteredNoise(ctx, now, 0.35, 'bandpass', 1400, 2.2, 0.16);
    this.filteredNoise(ctx, now + 0.38, 0.28, 'highpass', 2400, 1.4, 0.12);

    // Varredura ascendente rápida (88 MPH — Capacitor de Fluxo)
    this.tone(ctx, now, 110, 1760, 0.55, 'sawtooth', 0.13);
    this.tone(ctx, now + 0.04, 220, 2640, 0.52, 'sine', 0.12);
    this.tone(ctx, now + 0.12, 440, 3520, 0.44, 'triangle', 0.09);

    // Clarão de materialização + fechamento descendente do portal
    this.tone(ctx, now + 0.56, 1760, 160, 0.42, 'sine', 0.14);
    this.tone(ctx, now + 0.58, 880, 95, 0.38, 'square', 0.07);
    this.filteredNoise(ctx, now + 0.62, 0.25, 'lowpass', 780, 1.0, 0.18);
  }

  /** Arpejo ascendente curto em onda quadrada 8-bit (easter egg / backdoor π do Atari 2600). */
  public playAtariBackdoorUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sequência nostálgica de power-up 8-bit em onda quadrada (C5 → E5 → G5 → C6 → E6 → G6 → C7)
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.055;
      const dur = i === notes.length - 1 ? 0.26 : 0.05;
      this.tone(ctx, t, notes[i], notes[i], dur, 'square', i === notes.length - 1 ? 0.14 : 0.11);
    }
    // Leve chiado de terminal CRT
    this.filteredNoise(ctx, now, 0.08, 'highpass', 2400, 1.8, 0.07);
  }

  public playUiMove(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, ctx.currentTime, 440, 560, 0.045, 'triangle', 0.07);
  }

  public playUiConfirm(confirmed: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (confirmed) {
      this.tone(ctx, now, 520, 780, 0.085, 'square', 0.09);
    } else {
      this.tone(ctx, now, 360, 240, 0.07, 'triangle', 0.08);
    }
  }

  public playUiDisabled(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.tone(ctx, ctx.currentTime, 180, 125, 0.09, 'sawtooth', 0.07);
  }

  /** Som satisfatório de compra de melhoria nas lojas do modo Rogue-Lite. */
  public playShopBuy(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.tone(ctx, now + i * 0.045, notes[i], notes[i] * 1.01, 0.11, 'triangle', 0.12);
    }
  }

  /** Som rápido de dado/roleta ao sortear novos itens (reroll) na loja. */
  public playShopReroll(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pips = [360, 480, 410, 560, 680];
    for (let i = 0; i < pips.length; i++) {
      this.tone(ctx, now + i * 0.04, pips[i], pips[i] * 1.08, 0.045, 'square', 0.075);
    }
  }

  /** Toque especial dourado quando o Bônus de Nêmesis (+120 pts) aparece no resumo pós-luta. */
  public playNemesisBonusSting(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [783.99, 987.77, 1174.66, 1567.98];
    for (let i = 0; i < chord.length; i++) {
      this.tone(ctx, now + i * 0.055, chord[i], chord[i] * 1.005, 0.24, 'triangle', 0.11);
      this.tone(ctx, now + i * 0.055, chord[i] * 0.5, chord[i] * 0.5, 0.2, 'sine', 0.07);
    }
  }

  /** Efeitos cômicos curtos de introdução quando há reação de nêmesis/rivalidade no início do round. */
  public playNemesisReaction(reaction: NemesisIntroReaction, delaySeconds = 0.08): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + Math.max(0, delaySeconds);

    switch (reaction) {
      case 'fear': {
        // Susto clássico estilo alert ("!") + leve tremor sonoro de calafrio
        this.tone(ctx, now, 740, 1480, 0.14, 'square', 0.11);
        this.tone(ctx, now + 0.02, 1108.73, 1480, 0.16, 'triangle', 0.12);
        // Tremor sonoro rápido (0.55s..1.05s)
        for (let i = 0; i < 6; i++) {
          const t = now + 0.52 + i * 0.075;
          const freq = i % 2 === 0 ? 195 : 225;
          this.tone(ctx, t, freq, freq * 0.96, 0.06, 'triangle', 0.08);
        }
        break;
      }
      case 'disdain': {
        // "Humph!" nasal curto descendente + leve bufo de desprezo
        this.tone(ctx, now, 320, 155, 0.18, 'sawtooth', 0.1);
        this.tone(ctx, now + 0.04, 240, 130, 0.16, 'triangle', 0.09);
        this.filteredNoise(ctx, now, 0.14, 'bandpass', 720, 1.8, 0.12);
        break;
      }
      case 'secret_crush': {
        // Dois plims agudos fofinhos (subindo) + som seco rápido na hora de disfarçar (~1.3s)
        this.tone(ctx, now, 987.77, 1046.5, 0.14, 'sine', 0.12);
        this.tone(ctx, now + 0.18, 1318.51, 1567.98, 0.18, 'sine', 0.13);
        this.tone(ctx, now + 0.18, 659.25, 783.99, 0.16, 'triangle', 0.07);
        // Disfarce rápido em ~1.3s
        this.tone(ctx, now + 1.3, 540, 260, 0.08, 'triangle', 0.12);
        this.filteredNoise(ctx, now + 1.3, 0.06, 'highpass', 1600, 1.2, 0.11);
        break;
      }
      case 'anger': {
        // Rosnado grave + acento curto de raiva
        this.tone(ctx, now, 135, 88, 0.22, 'sawtooth', 0.12);
        this.tone(ctx, now + 0.08, 220, 175, 0.16, 'square', 0.08);
        break;
      }
      case 'sweat': {
        // Apito descendente cômico de gotinha de suor
        this.tone(ctx, now, 620, 320, 0.2, 'sine', 0.1);
        break;
      }
    }
  }

  /** Gongo metálico único (início ou fim de round por tempo). */
  public playBell(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.metallicGongAt(ctx, ctx.currentTime, 0.95, 0.16);
  }

  /** Sequência rápida de 3 batidas de gongo metálico para KO (100 pontos). */
  public playKoBellSequence(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.metallicGongAt(ctx, now, 0.45, 0.17);
    this.metallicGongAt(ctx, now + 0.21, 0.45, 0.17);
    this.metallicGongAt(ctx, now + 0.42, 1.05, 0.2);
  }

  /** Fanfarra arcade sintetizada para a cerimônia de Pódio do Campeão. */
  public playChampionFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Arpejo triunfal: C5 -> E5 -> G5 -> C6 -> G5 -> C6 (sustentado)
    const notes: Array<{ freq: number; offset: number; dur: number; vol: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.13, vol: 0.14 },
      { freq: 659.25, offset: 0.12, dur: 0.13, vol: 0.14 },
      { freq: 783.99, offset: 0.24, dur: 0.13, vol: 0.15 },
      { freq: 1046.5, offset: 0.36, dur: 0.22, vol: 0.17 },
      { freq: 783.99, offset: 0.56, dur: 0.12, vol: 0.13 },
      { freq: 1046.5, offset: 0.68, dur: 0.72, vol: 0.19 },
    ];

    for (const n of notes) {
      this.tone(ctx, now + n.offset, n.freq, n.freq * 0.998, n.dur, 'square', n.vol * 0.65);
      this.tone(ctx, now + n.offset, n.freq * 0.5, n.freq * 0.5, n.dur, 'triangle', n.vol * 0.55);
    }

    // Acorde brilhante final (C5 + E5 + G5 + C6)
    const chordStart = now + 0.68;
    for (const freq of [523.25, 659.25, 783.99]) {
      this.tone(ctx, chordStart, freq, freq, 0.68, 'triangle', 0.09);
    }
  }

  /** Fanfarra triunfal estendida estilo 16-bit para o Final Real ("Salvador do Mundo"). */
  public playRealEndingFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Frase 1: Chamada heroica (C5 -> E5 -> G5 -> C6)
    // Frase 2: Ascensão gloriosa (A5 -> B5 -> C6 -> D6 -> E6 -> C6 -> G6)
    const melody: Array<{ freq: number; offset: number; dur: number; vol: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.14, vol: 0.14 },
      { freq: 659.25, offset: 0.13, dur: 0.14, vol: 0.14 },
      { freq: 783.99, offset: 0.26, dur: 0.14, vol: 0.15 },
      { freq: 1046.5, offset: 0.39, dur: 0.32, vol: 0.17 },

      { freq: 880.0, offset: 0.74, dur: 0.15, vol: 0.15 },
      { freq: 987.77, offset: 0.89, dur: 0.15, vol: 0.15 },
      { freq: 1046.5, offset: 1.04, dur: 0.22, vol: 0.16 },
      { freq: 1174.66, offset: 1.26, dur: 0.16, vol: 0.16 },
      { freq: 1318.51, offset: 1.42, dur: 0.28, vol: 0.17 },
      { freq: 1046.5, offset: 1.72, dur: 0.16, vol: 0.15 },
      { freq: 1567.98, offset: 1.88, dur: 0.95, vol: 0.19 },
    ];

    for (const n of melody) {
      this.tone(ctx, now + n.offset, n.freq, n.freq * 1.001, n.dur, 'square', n.vol * 0.52);
      this.tone(ctx, now + n.offset, n.freq * 0.5, n.freq * 0.5, n.dur, 'triangle', n.vol * 0.62);
    }

    // Acorde celestial sustentado no clímax (C4 + G4 + C5 + E5 + G5 + C6)
    const climax = now + 1.88;
    const chord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < chord.length; i++) {
      this.tone(ctx, climax + i * 0.025, chord[i], chord[i], 1.15, 'triangle', 0.085);
    }

    // Brilhos cintilantes finais
    const sparkles = [1567.98, 2093.0, 2637.02];
    for (let i = 0; i < sparkles.length; i++) {
      this.tone(ctx, climax + 0.18 + i * 0.09, sparkles[i], sparkles[i] * 1.01, 0.35, 'sine', 0.065);
    }
  }

  /** Melodia/fanfarra sintetizada estilo arcade 16-bit para a Tela de Vitória / Derrota (SF2). */
  public playVictoryTheme(isDraw = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isDraw) {
      // Tema curto de empate (tenso/equilibrado)
      const notes = [
        { freq: 392.0, offset: 0.0, dur: 0.14 },
        { freq: 440.0, offset: 0.15, dur: 0.14 },
        { freq: 392.0, offset: 0.3, dur: 0.16 },
        { freq: 349.23, offset: 0.48, dur: 0.36 },
      ];
      for (const n of notes) {
        this.tone(ctx, now + n.offset, n.freq, n.freq * 0.996, n.dur, 'triangle', 0.12);
        this.tone(ctx, now + n.offset, n.freq * 0.5, n.freq * 0.5, n.dur, 'sine', 0.09);
      }
      return;
    }

    // Fanfarra 16-bit energética (lead square + baixo triangle + harmonia)
    const lead: Array<{ freq: number; offset: number; dur: number; vol: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.11, vol: 0.11 }, // C5
      { freq: 587.33, offset: 0.11, dur: 0.11, vol: 0.11 }, // D5
      { freq: 659.25, offset: 0.22, dur: 0.12, vol: 0.12 }, // E5
      { freq: 783.99, offset: 0.34, dur: 0.22, vol: 0.14 }, // G5
      { freq: 659.25, offset: 0.56, dur: 0.11, vol: 0.11 }, // E5
      { freq: 783.99, offset: 0.67, dur: 0.11, vol: 0.12 }, // G5
      { freq: 1046.5, offset: 0.78, dur: 0.55, vol: 0.15 }, // C6
    ];

    for (const n of lead) {
      this.tone(ctx, now + n.offset, n.freq, n.freq * 0.999, n.dur, 'square', n.vol * 0.55);
      this.tone(ctx, now + n.offset, n.freq, n.freq, n.dur, 'triangle', n.vol * 0.45);
    }

    // Linha de baixo sintetizada (C3 -> G2 -> A2 -> C3)
    const bass: Array<{ freq: number; offset: number; dur: number }> = [
      { freq: 130.81, offset: 0.0, dur: 0.32 },
      { freq: 196.0, offset: 0.34, dur: 0.22 },
      { freq: 164.81, offset: 0.56, dur: 0.22 },
      { freq: 130.81, offset: 0.78, dur: 0.55 },
    ];
    for (const b of bass) {
      this.tone(ctx, now + b.offset, b.freq, b.freq, b.dur, 'sawtooth', 0.06);
    }

    // Acorde brilhante final (E5 + G5)
    this.tone(ctx, now + 0.78, 659.25, 659.25, 0.52, 'triangle', 0.07);
    this.tone(ctx, now + 0.78, 783.99, 783.99, 0.52, 'triangle', 0.07);
  }

  /** Jingle retro 8-bit triunfante + bolhas ao desbloquear personagem secreto via Konami Code. */
  public playSecretUnlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const arpeggio: Array<{ freq: number; offset: number; dur: number; vol: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.09, vol: 0.14 },  // C5
      { freq: 659.25, offset: 0.08, dur: 0.09, vol: 0.14 }, // E5
      { freq: 783.99, offset: 0.16, dur: 0.09, vol: 0.15 }, // G5
      { freq: 987.77, offset: 0.24, dur: 0.09, vol: 0.15 }, // B5
      { freq: 1046.5, offset: 0.32, dur: 0.16, vol: 0.17 }, // C6
      { freq: 783.99, offset: 0.48, dur: 0.1, vol: 0.14 },  // G5
      { freq: 1046.5, offset: 0.58, dur: 0.48, vol: 0.19 }, // C6 sustentado
    ];

    for (const n of arpeggio) {
      this.tone(ctx, now + n.offset, n.freq, n.freq, n.dur, 'square', n.vol * 0.6);
      this.tone(ctx, now + n.offset, n.freq * 0.5, n.freq * 0.5, n.dur, 'triangle', n.vol * 0.45);
    }

    // Efeito sutil de bolhas marítimas ascendentes
    for (let i = 0; i < 5; i++) {
      const t = now + 0.12 + i * 0.1;
      this.tone(ctx, t, 360 + i * 110, 780 + i * 140, 0.075, 'sine', 0.08);
    }
  }

  public playEvents(events: CombatEvent[]): void {
    if (this.muted || events.length === 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (const ev of events) {
      switch (ev.type) {
        case 'punch_swing':
          this.playSwing(ctx, ev.kind === 'short');
          break;
        case 'nose_hit':
          if (ev.points === 2) {
            this.playHeavyHit(ctx);
          } else {
            this.playLightHit(ctx);
          }
          break;
        case 'counter_hit':
          this.playCounterHit(ctx);
          break;
        case 'blocked':
          this.playBlockThud(ctx);
          break;
        case 'special_ready':
          this.playSpecialReady(ctx);
          break;
        case 'special_start':
          this.playSpecialStart(ctx, ev.effectType);
          break;
        case 'special_hit':
          this.playSpecialHit(ctx);
          break;
        case 'ping_pong_hit':
          this.playPingPongHit(ctx, ev.comboCount);
          break;
        case 'ko':
          this.playKoBellSequence();
          break;
        case 'timeup':
          this.playBell();
          break;
      }
    }
  }

  /** Som clássico e seco de beep-boop do Atari 2600 ficando mais agudo a cada acerto consecutivo do Ping Pong. */
  private playPingPongHit(ctx: AudioContext, comboCount: number): void {
    const now = ctx.currentTime;
    const scaleFreqs = [440, 523.25, 622.25, 739.99, 880];
    const idx = Math.max(0, Math.min(scaleFreqs.length - 1, comboCount - 1));
    const baseFreq = scaleFreqs[idx];
    // Impacto 8-bit seco (onda quadrada pura)
    this.tone(ctx, now, baseFreq, baseFreq, 0.075, 'square', 0.16);
    this.tone(ctx, now + 0.065, baseFreq * (comboCount % 2 === 1 ? 1.25 : 0.8), baseFreq * (comboCount % 2 === 1 ? 1.25 : 0.8), 0.065, 'square', 0.11);
    this.filteredNoise(ctx, now, 0.035, 'highpass', 2200, 1.8, 0.14);
    if (comboCount >= 5) {
      // Estouro retrô no 5º golpe finalizador
      this.tone(ctx, now + 0.05, 1174.66, 220, 0.22, 'square', 0.14);
    }
  }

  /** Chime brilhante indicando barra de especial em 100%. */
  private playSpecialReady(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.tone(ctx, now, 660, 880, 0.08, 'triangle', 0.12);
    this.tone(ctx, now + 0.07, 880, 1320, 0.12, 'sine', 0.14);
  }

  /** Efeito dramático único por personagem ao disparar Golpe Especial. */
  private playSpecialStart(ctx: AudioContext, effectType: string): void {
    const now = ctx.currentTime;
    switch (effectType) {
      case 'trickster': {
        // Apito malandro + efeito de mola ("boing!")
        this.tone(ctx, now, 880, 1420, 0.14, 'sine', 0.14);
        this.tone(ctx, now + 0.15, 220, 620, 0.14, 'triangle', 0.16);
        this.tone(ctx, now + 0.28, 560, 260, 0.14, 'triangle', 0.14);
        this.tone(ctx, now + 0.4, 300, 740, 0.15, 'triangle', 0.15);
        break;
      }
      case 'roar_heavy': {
        // Rugido grave poderoso
        this.tone(ctx, now, 110, 62, 0.36, 'sawtooth', 0.18);
        this.tone(ctx, now + 0.05, 165, 88, 0.32, 'square', 0.11);
        this.filteredNoise(ctx, now, 0.32, 'lowpass', 480, 1.2, 0.22);
        break;
      }
      case 'fireball': {
        // Whoosh flamejante ascendente
        this.filteredNoise(ctx, now, 0.38, 'bandpass', 620, 0.9, 0.24);
        this.tone(ctx, now, 180, 520, 0.28, 'sawtooth', 0.12);
        this.filteredNoise(ctx, now + 0.18, 0.25, 'bandpass', 1400, 1.4, 0.18);
        break;
      }
      case 'dash_retreat': {
        // Zoom de alta velocidade
        this.tone(ctx, now, 320, 1280, 0.18, 'triangle', 0.14);
        this.filteredNoise(ctx, now + 0.04, 0.22, 'highpass', 1100, 1.0, 0.16);
        break;
      }
      case 'atari_glitch': {
        // Ruído digital cortado / som de travamento de cartucho 8-bit ("bzzzt-blip-krrt")
        const steps = [190, 1480, 95, 2240, 140, 1760, 82];
        for (let i = 0; i < steps.length; i++) {
          const t = now + i * 0.045;
          this.tone(ctx, t, steps[i], steps[i] * (i % 2 === 0 ? 0.55 : 1.35), 0.038, 'square', 0.13);
        }
        this.filteredNoise(ctx, now, 0.12, 'bandpass', 1800, 3.0, 0.2);
        this.filteredNoise(ctx, now + 0.16, 0.16, 'highpass', 2200, 2.2, 0.18);
        break;
      }
      case 'atari_ping_pong': {
        // Beep-boop seco clássico do Atari 2600 ao iniciar o Ping Pong
        this.tone(ctx, now, 440, 440, 0.06, 'square', 0.14);
        this.tone(ctx, now + 0.08, 660, 660, 0.07, 'square', 0.14);
        break;
      }
      case 'tidal_wave': {
        // Som de onda do mar quebrando + splash impactante (Crab - Soco Chama Maré)
        this.filteredNoise(ctx, now, 0.58, 'bandpass', 520, 0.7, 0.26);
        this.filteredNoise(ctx, now + 0.14, 0.45, 'highpass', 1450, 0.8, 0.2);
        this.tone(ctx, now, 130, 58, 0.42, 'sine', 0.22);
        this.tone(ctx, now + 0.18, 420, 960, 0.18, 'sine', 0.1);
        break;
      }
      case 'crab_stealth': {
        // Passinhos rápidos de caranguejo ("click-clack-click-clack") + estalo grave de pinça
        for (let i = 0; i < 6; i++) {
          const t = now + i * 0.055;
          const freq = i % 2 === 0 ? 1180 : 1520;
          this.tone(ctx, t, freq, freq * 0.72, 0.032, 'square', 0.09);
        }
        // Estalo pesado da pinça na reaparição
        this.filteredNoise(ctx, now + 0.38, 0.075, 'bandpass', 1100, 1.4, 0.26);
        this.tone(ctx, now + 0.38, 220, 68, 0.16, 'triangle', 0.24);
        break;
      }
      case 'aura_67_chaos': {
        // Cadu ("Soco 67"): buzina de palhaço (honk-honk!) + whoosh ascendente de aura + estalo de confete
        // 1. Honk-honk cômico de palhaço (0.00s e 0.11s)
        this.tone(ctx, now, 370, 345, 0.085, 'sawtooth', 0.14);
        this.tone(ctx, now, 555, 515, 0.085, 'square', 0.08);
        this.tone(ctx, now + 0.11, 440, 410, 0.095, 'sawtooth', 0.15);
        this.tone(ctx, now + 0.11, 660, 615, 0.095, 'square', 0.085);
        // 2. Whoosh brilhante ascendente ("farmando aura")
        this.tone(ctx, now + 0.18, 480, 1520, 0.2, 'triangle', 0.13);
        this.filteredNoise(ctx, now + 0.18, 0.18, 'bandpass', 1350, 1.1, 0.14);
        // 3. Estalo colorido de confete no acerto
        this.filteredNoise(ctx, now + 0.32, 0.08, 'highpass', 1800, 1.0, 0.24);
        this.tone(ctx, now + 0.32, 260, 78, 0.12, 'triangle', 0.2);
        break;
      }
      case 'camera_flash_punch': {
        // All-Z ("Soco Fotográfico"): bipe rápido de foco automático (bip-bip) + clique de obturador (tchik!) + flash
        // 1. Autofoco (bip-bip agudo)
        this.tone(ctx, now, 1760, 1760, 0.045, 'sine', 0.11);
        this.tone(ctx, now + 0.065, 2093, 2093, 0.055, 'sine', 0.12);
        // 2. Clique seco mecânico do obturador (tchik!) em 0.15s
        this.filteredNoise(ctx, now + 0.15, 0.035, 'highpass', 2400, 1.5, 0.28);
        this.tone(ctx, now + 0.15, 920, 260, 0.04, 'square', 0.14);
        // 3. Whoosh brilhante do flash + impacto firme
        this.filteredNoise(ctx, now + 0.17, 0.22, 'bandpass', 1650, 0.9, 0.17);
        this.tone(ctx, now + 0.17, 680, 1420, 0.16, 'triangle', 0.1);
        this.tone(ctx, now + 0.24, 180, 52, 0.18, 'sine', 0.24);
        break;
      }
      case 'ritalina_focus_rush': {
        // Gabiru ("Soco Ritalina"): som cômico de dúvida ("?") seguido de whoosh agudo de hiperfoco + impacto seco
        // 1. Nota de dúvida/curiosidade subindo levemente (0.00s..0.13s)
        this.tone(ctx, now, 340, 540, 0.12, 'triangle', 0.13);
        this.tone(ctx, now + 0.05, 420, 660, 0.08, 'sine', 0.09);
        // 2. Whoosh agudo e acelerado de hiperfoco (0.15s)
        this.tone(ctx, now + 0.15, 520, 1860, 0.2, 'sawtooth', 0.13);
        this.tone(ctx, now + 0.15, 780, 2240, 0.18, 'triangle', 0.11);
        this.filteredNoise(ctx, now + 0.15, 0.22, 'highpass', 1400, 1.2, 0.18);
        // 3. Impacto seco no acerto
        this.tone(ctx, now + 0.31, 210, 62, 0.14, 'square', 0.16);
        this.filteredNoise(ctx, now + 0.31, 0.09, 'bandpass', 1150, 1.0, 0.22);
        break;
      }
      case 'grau_blood_strike': {
        // Xiney ("Soco do Grau"): acelerada curta de moto no "grau" + estalo seco e grave de impacto
        // 1. Giro rápido de motor (vruuum!)
        this.tone(ctx, now, 72, 240, 0.22, 'sawtooth', 0.16);
        this.tone(ctx, now + 0.02, 108, 360, 0.2, 'square', 0.08);
        this.filteredNoise(ctx, now, 0.22, 'bandpass', 520, 1.4, 0.16);
        // 2. Estalo seco + grave agressivo no golpe
        this.tone(ctx, now + 0.21, 160, 44, 0.22, 'sine', 0.3);
        this.filteredNoise(ctx, now + 0.21, 0.12, 'bandpass', 980, 1.1, 0.26);
        this.tone(ctx, now + 0.21, 260, 72, 0.14, 'sawtooth', 0.14);
        break;
      }
      case 'drumstick_melody': {
        // Virada rápida de bateria (tum-tá-tum-tá-tssss!) + acorde musical ascendente
        // Tum 1 (tom médio)
        this.tone(ctx, now, 185, 92, 0.085, 'triangle', 0.22);
        // Tá 1 (caixa)
        this.filteredNoise(ctx, now + 0.075, 0.07, 'bandpass', 1650, 1.1, 0.22);
        this.tone(ctx, now + 0.075, 240, 130, 0.055, 'triangle', 0.14);
        // Tum 2 (tom grave)
        this.tone(ctx, now + 0.15, 145, 68, 0.09, 'triangle', 0.24);
        // Tá 2 (caixa forte)
        this.filteredNoise(ctx, now + 0.225, 0.08, 'bandpass', 1900, 1.0, 0.25);
        // Prato (crash "tssss!")
        this.filteredNoise(ctx, now + 0.29, 0.32, 'highpass', 3400, 0.7, 0.18);
        // Acorde musical ascendente acompanhando as notas (C5 -> E5 -> G5 -> C6)
        const melody = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < melody.length; i++) {
          const t = now + 0.3 + i * 0.055;
          this.tone(ctx, t, melody[i], melody[i] * 1.01, 0.22, 'triangle', 0.12);
          this.tone(ctx, t, melody[i] * 0.5, melody[i] * 0.5, 0.2, 'sine', 0.07);
        }
        break;
      }
      case 'coin_shower': {
        // Cascata brilhante de moedas douradas ("bling-bling-bling!")
        const chimes = [987.77, 1318.51, 1567.98, 2093.0, 2637.02];
        for (let i = 0; i < chimes.length; i++) {
          const t = now + i * 0.055;
          this.tone(ctx, t, chimes[i], chimes[i] * 1.03, 0.14, 'sine', 0.12);
          this.tone(ctx, t + 0.015, chimes[i] * 1.5, chimes[i] * 1.52, 0.09, 'triangle', 0.06);
        }
        break;
      }
      case 'holy_beam': {
        // Acorde angelical celestial (C5 + E5 + G5 + B5 + C6)
        const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
        for (let i = 0; i < chord.length; i++) {
          this.tone(ctx, now + i * 0.04, chord[i], chord[i] * 1.004, 0.58, 'sine', 0.09);
          this.tone(ctx, now + i * 0.04, chord[i] * 0.5, chord[i] * 0.5, 0.52, 'triangle', 0.05);
        }
        break;
      }
      case 'comeback_uppercut': {
        // El Primo ("Golpe da Virada"): espiral ascendente + gancho explosivo
        this.tone(ctx, now, 240, 1180, 0.28, 'sawtooth', 0.14);
        this.tone(ctx, now + 0.08, 440, 1480, 0.22, 'triangle', 0.13);
        this.filteredNoise(ctx, now, 0.3, 'bandpass', 960, 1.1, 0.2);
        break;
      }
      case 'gavel_slam': {
        // Imoraes ("Soco Monocrático"): martelada grave de sentença + eco metálico
        this.tone(ctx, now, 130, 38, 0.42, 'sawtooth', 0.22);
        this.tone(ctx, now, 220, 55, 0.28, 'square', 0.15);
        this.filteredNoise(ctx, now, 0.24, 'lowpass', 420, 1.0, 0.28);
        this.tone(ctx, now + 0.12, 92, 42, 0.32, 'sine', 0.24);
        break;
      }
      case 'crimson_vortex': {
        // Jararaca ("Soco Bolivariano"): vórtice rubro veloz + brilhos de estrelas douradas
        this.filteredNoise(ctx, now, 0.38, 'bandpass', 780, 1.3, 0.24);
        this.tone(ctx, now, 170, 680, 0.3, 'sawtooth', 0.15);
        const stars = [783.99, 1046.5, 1318.51, 1567.98];
        for (let i = 0; i < stars.length; i++) {
          this.tone(ctx, now + 0.06 + i * 0.045, stars[i], stars[i] * 1.02, 0.16, 'triangle', 0.09);
        }
        break;
      }
      default: {
        this.tone(ctx, now, 220, 740, 0.24, 'sawtooth', 0.13);
        this.filteredNoise(ctx, now + 0.06, 0.18, 'bandpass', 1200, 1.5, 0.15);
        break;
      }
    }
  }

  /** Impacto explosivo multi-camada ao acertar Golpe Especial. */
  private playSpecialHit(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.tone(ctx, now, 150, 32, 0.28, 'sine', 0.35);
    this.tone(ctx, now, 260, 58, 0.22, 'square', 0.16);
    this.filteredNoise(ctx, now, 0.16, 'bandpass', 580, 0.8, 0.32);
    this.tone(ctx, now + 0.05, 580, 920, 0.14, 'triangle', 0.12);
  }

  private playSwing(ctx: AudioContext, isShort: boolean): void {
    const now = ctx.currentTime;
    this.filteredNoise(ctx, now, isShort ? 0.045 : 0.06, 'bandpass', isShort ? 520 : 680, 1.4, 0.055);
  }

  /** Som seco e estalado para soco de 1 ponto. */
  private playLightHit(ctx: AudioContext): void {
    const now = ctx.currentTime;
    // Transiente seco de impacto
    this.filteredNoise(ctx, now, 0.055, 'bandpass', 1050, 1.2, 0.22);
    // Corpo médio-curto
    this.tone(ctx, now, 280, 105, 0.075, 'triangle', 0.18);
  }

  /** Impacto mais grave, encorpado e forte para soco de 2 pontos. */
  private playHeavyHit(ctx: AudioContext): void {
    const now = ctx.currentTime;
    // Sub-grave de impacto pesado
    this.tone(ctx, now, 175, 42, 0.17, 'sine', 0.3);
    // Estalo encorpado
    this.filteredNoise(ctx, now, 0.095, 'bandpass', 640, 0.9, 0.28);
    // Acento arcade marcante
    this.tone(ctx, now, 220, 72, 0.12, 'square', 0.11);
  }

  /** Efeito sonoro de Counter Hit: estalo metálico/grave + queda descendente de "quebra" do especial. */
  private playCounterHit(ctx: AudioContext): void {
    const now = ctx.currentTime;
    // Estalo metálico agudo + impacto sub-grave
    this.tone(ctx, now, 1320, 660, 0.09, 'square', 0.16);
    this.tone(ctx, now, 160, 38, 0.2, 'sine', 0.32);
    this.filteredNoise(ctx, now, 0.08, 'bandpass', 1450, 1.3, 0.28);
    // Som descendente de "quebra / falha" do golpe especial interrompido
    this.tone(ctx, now + 0.07, 680, 110, 0.34, 'sawtooth', 0.14);
    this.tone(ctx, now + 0.11, 520, 82, 0.32, 'triangle', 0.14);
  }

  /** Som abafado de bloqueio ao bater nas luvas/braços. */
  private playBlockThud(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.filteredNoise(ctx, now, 0.06, 'lowpass', 320, 0.7, 0.18);
    this.tone(ctx, now, 125, 62, 0.065, 'sine', 0.15);
  }

  /** Gongo metálico sintetizado com parciais inarmônicos + ataque percussivo. */
  private metallicGongAt(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    masterVol: number
  ): void {
    // Ataque metálico do martelo
    this.filteredNoise(ctx, startTime, 0.025, 'highpass', 1800, 1.0, masterVol * 0.55);

    const partials: Array<{ freq: number; gain: number; decay: number; type: OscillatorType }> = [
      { freq: 622, gain: 0.45, decay: duration, type: 'sine' },
      { freq: 948, gain: 0.3, decay: duration * 0.85, type: 'triangle' },
      { freq: 1412, gain: 0.2, decay: duration * 0.7, type: 'sine' },
      { freq: 2088, gain: 0.12, decay: duration * 0.5, type: 'sine' },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, startTime);
      // Ligeira desafinação natural do metal
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.992, startTime + p.decay);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(masterVol * p.gain, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0006, startTime + p.decay);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + p.decay + 0.02);
    }
  }

  private tone(
    ctx: AudioContext,
    startTime: number,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  private filteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    volume: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }
}
