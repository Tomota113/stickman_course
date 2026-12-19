import type { WorldTheme } from './types';

class SoundFX {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private sfxVolume = 0.85;
  private musicVolume = 0.65;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlocked = true;
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { once: true, passive: true });
      window.addEventListener('keydown', unlock, { once: true, passive: true });
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || !this.unlocked || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolumes(musicVol: number, sfxVol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
  }

  private sfxGain(base: number): number {
    return Math.max(0.0005, base * this.sfxVolume);
  }

  private jitter(base: number): number {
    return base * (0.92 + Math.random() * 0.16);
  }

  public playJump(doubleJump = false): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = this.jitter(doubleJump ? 340 : 210);
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 2.1, now + 0.11);
    gain.gain.setValueAtTime(this.sfxGain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDash(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(this.jitter(1400), now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.16), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playSwing(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(440), now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    gain.gain.setValueAtTime(this.sfxGain(0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playHit(heavy: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punch body thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(this.jitter(heavy ? 165 : 220), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.18 : 0.11));
    gain.gain.setValueAtTime(this.sfxGain(heavy ? 0.24 : 0.15), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.19 : 0.12));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.2 : 0.13));

    // Crisp slap noise
    const bufferSize = Math.floor(ctx.sampleRate * (heavy ? 0.1 : 0.06));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(this.sfxGain(heavy ? 0.22 : 0.12), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.1 : 0.06));
    noise.connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  public playTrapPlace(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(300), now);
    osc.frequency.setValueAtTime(this.jitter(480), now + 0.045);
    gain.gain.setValueAtTime(this.sfxGain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSpring(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.26);
    gain.gain.setValueAtTime(this.sfxGain(0.17), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playSnap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.09);
    gain.gain.setValueAtTime(this.sfxGain(0.18), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playExplosion(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.34);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 0.32);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playPickup(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523, 659, 784];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      gain.gain.setValueAtTime(this.sfxGain(0.09), now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.1);
    });
  }

  public playCountdown(go: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = go ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, now);
    gain.gain.setValueAtTime(this.sfxGain(go ? 0.16 : 0.12), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.28 : 0.14));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (go ? 0.3 : 0.15));
  }

  public playVictory(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(this.sfxGain(0.14), now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.36);
    });
  }
  public playChargeReady(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(this.sfxGain(0.11), now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.15);
    });
  }

  public playShoryuken(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rising dragon-punch power sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.24);
    gain.gain.setValueAtTime(this.sfxGain(0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);

    // Fiery upward whoosh noise
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.22);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(this.sfxGain(0.22), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  public playComboAccent(comboCount: number): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const semitone = Math.min(12, Math.max(0, comboCount - 2) * 2);
    const freq = 440 * Math.pow(2, semitone / 12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.09);
    gain.gain.setValueAtTime(this.sfxGain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playKatana(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic high-pitched blade ring + slicing whoosh
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.jitter(1480), now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.13);
    gain.gain.setValueAtTime(this.sfxGain(0.13), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playHammer(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy sub-bass comic slam
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(140), now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    gain.gain.setValueAtTime(this.sfxGain(0.28), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCannon(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Punchy cannon blast
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
    gain.gain.setValueAtTime(this.sfxGain(0.26), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
    this.playExplosion();
  }

  public playGrapple(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.08);
    gain.gain.setValueAtTime(this.sfxGain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPerfectDodge(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 1760];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.032);
      gain.gain.setValueAtTime(this.sfxGain(0.14), now + idx * 0.032);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.032 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.032);
      osc.stop(now + idx * 0.032 + 0.15);
    });
  }

  public playCannonLaunch(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    gain.gain.setValueAtTime(this.sfxGain(0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
    this.playExplosion();
  }

  public playPlatformBreak(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.16);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.15);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playZipline(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.18);
    gain.gain.setValueAtTime(this.sfxGain(0.075), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playBossRoar(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
    gain.gain.setValueAtTime(this.sfxGain(0.25), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  public playParry(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1640, now + 0.14);
    gain.gain.setValueAtTime(this.sfxGain(0.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playClash(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    [720, 1180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(this.jitter(freq), now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.14 + i * 0.03);
      gain.gain.setValueAtTime(this.sfxGain(0.11), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    });
  }

  public playUltimate(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.42);
    gain.gain.setValueAtTime(this.sfxGain(0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playWallBounce(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
    gain.gain.setValueAtTime(this.sfxGain(0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playVault(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.1);
    gain.gain.setValueAtTime(this.sfxGain(0.11), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playThunder(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(95, now + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.32), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  public playEmote(): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    [520, 780].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(this.sfxGain(0.09), now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.09);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.1);
    });
  }

  // Dynamic Procedural Stick-Fight Music Sequencer (scales up with mode, worldTheme, combo & boss waves)
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity: 0 | 1 | 2 = 0;
  private musicTheme: 'race' | 'arena' | 'boss' | 'vector' = 'race';
  private worldTheme: WorldTheme = 'classic';
  private musicActive = false;

  public setMusicIntensity(level: 0 | 1 | 2): void {
    this.musicIntensity = level;
  }

  public setMusicTheme(theme: 'race' | 'arena' | 'boss' | 'vector'): void {
    this.musicTheme = theme;
  }

  public setWorldTheme(theme: WorldTheme): void {
    this.worldTheme = theme;
  }

  public startMusic(): void {
    if (typeof window === 'undefined' || this.musicActive) return;
    this.musicActive = true;
    this.musicStep = 0;
    const tickStep = () => {
      if (!this.musicActive) return;
      this.playMusicBeat(this.musicStep);
      this.musicStep = (this.musicStep + 1) % 16;
    };
    this.musicTimer = window.setInterval(tickStep, 118); // ~127 BPM 16th notes
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(step: number): void {
    const ctx = this.ensureCtx();
    if (!ctx || this.musicVolume <= 0.01) return;
    const mv = this.musicVolume;
    const now = ctx.currentTime;

    // 1. Kick drum
    const isBoss = this.musicTheme === 'boss';
    if (step % 4 === 0 || (this.musicIntensity >= 1 && step === 10) || (isBoss && step === 14)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isBoss ? 128 : 115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      gain.gain.setValueAtTime((isBoss ? 0.1 : 0.085) * mv, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    // 2. Crisp snare/hat tick on off-beats
    if (step === 4 || step === 12 || (this.musicIntensity >= 1 && step % 2 === 1)) {
      const isSnare = step === 4 || step === 12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isSnare ? 260 : 940, now);
      osc.frequency.exponentialRampToValueAtTime(isSnare ? 90 : 480, now + 0.04);
      gain.gain.setValueAtTime((isSnare ? 0.046 : 0.022) * mv, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    // 3. Mode & WorldTheme-aware driving bassline
    const bassPattern =
      this.musicTheme === 'boss'
        ? [65.41, 65.41, 0, 77.78, 73.42, 0, 65.41, 0, 61.74, 0, 65.41, 77.78, 87.31, 0, 73.42, 0]
        : this.worldTheme === 'neon_night'
          ? [55.0, 55.0, 0, 65.41, 73.42, 0, 82.41, 0, 55.0, 0, 98.0, 0, 82.41, 73.42, 65.41, 0]
          : this.worldTheme === 'storm'
            ? [61.74, 0, 61.74, 0, 69.3, 0, 73.42, 0, 61.74, 0, 82.41, 0, 73.42, 69.3, 55.0, 0]
            : this.worldTheme === 'burnt_notebook'
              ? [82.41, 0, 98.0, 82.41, 110.0, 0, 98.0, 0, 82.41, 0, 123.47, 110.0, 98.0, 0, 73.42, 0]
              : this.musicTheme === 'vector'
                ? [65.41, 0, 0, 65.41, 77.78, 0, 87.31, 0, 65.41, 0, 98.0, 0, 87.31, 0, 77.78, 0]
                : this.musicTheme === 'arena'
                  ? [82.41, 0, 82.41, 98.0, 110.0, 0, 98.0, 0, 82.41, 0, 123.47, 0, 110.0, 98.0, 73.42, 0]
                  : [73.42, 0, 73.42, 0, 87.31, 0, 98.0, 0, 73.42, 0, 110.0, 0, 98.0, 87.31, 65.41, 0];
    const bassFreq = bassPattern[step];
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isBoss || this.worldTheme === 'neon_night' || this.worldTheme === 'burnt_notebook' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime((isBoss ? 0.05 : 0.056) * mv, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    // 4. Energetic arcade lead riff (distinct synthwave/storm/rock/sketchbook voice)
    if (this.musicIntensity >= 1 || isBoss || this.worldTheme === 'neon_night') {
      const leadNotes =
        this.musicTheme === 'boss'
          ? [261.63, 0, 311.13, 293.66, 261.63, 0, 246.94, 0, 349.23, 0, 311.13, 293.66, 261.63, 246.94, 196.0, 0]
          : this.worldTheme === 'neon_night'
            ? [220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 220.0, 0, 246.94, 293.66, 392.0, 440.0, 392.0, 293.66, 246.94, 0]
            : this.worldTheme === 'storm'
              ? [246.94, 0, 293.66, 0, 329.63, 293.66, 246.94, 0, 369.99, 0, 329.63, 293.66, 246.94, 0, 220.0, 0]
              : this.worldTheme === 'burnt_notebook'
                ? [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 587.33, 0, 493.88, 440.0, 392.0, 0, 329.63, 0]
                : this.musicTheme === 'arena'
                  ? [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 587.33, 0, 493.88, 440.0, 392.0, 0, 329.63, 0]
                  : [293.66, 0, 349.23, 392.0, 440.0, 0, 392.0, 349.23, 523.25, 0, 440.0, 392.0, 349.23, 0, 329.63, 0];
      const note = leadNotes[step];
      if (note > 0) {
        const freq = this.musicIntensity === 2 ? note * 1.5 : note;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.worldTheme === 'neon_night' ? 'triangle' : this.worldTheme === 'storm' ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.024 * mv, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      }
    }
  }
}

export const soundFX = new SoundFX();
