import type { MusicTrackId } from '../types/diary';
import {
  DIALOGUE_BLIP_MIN_GAP_MS,
  getDialogueBlipFreqHz,
  shouldPlayDialogueBlip,
} from './dialogueAudio';

type NoteEvent = { freq: number; dur: number; vel?: number };

const SCALES: Record<Exclude<MusicTrackId, 'none'>, { tempoMs: number; notes: NoteEvent[]; bass: number[] }> = {
  musicbox: {
    tempoMs: 560,
    notes: [
      { freq: 523.25, dur: 1.2, vel: 0.08 },
      { freq: 659.25, dur: 1.0, vel: 0.07 },
      { freq: 783.99, dur: 1.4, vel: 0.075 },
      { freq: 659.25, dur: 1.0, vel: 0.06 },
      { freq: 587.33, dur: 1.3, vel: 0.075 },
      { freq: 493.88, dur: 1.0, vel: 0.065 },
      { freq: 659.25, dur: 1.5, vel: 0.07 },
      { freq: 523.25, dur: 1.8, vel: 0.08 },
    ],
    bass: [261.63, 220.0, 174.61, 196.0],
  },
  rainpiano: {
    tempoMs: 920,
    notes: [
      { freq: 349.23, dur: 2.2, vel: 0.075 },
      { freq: 440.0, dur: 2.0, vel: 0.065 },
      { freq: 523.25, dur: 2.3, vel: 0.06 },
      { freq: 493.88, dur: 1.8, vel: 0.055 },
      { freq: 392.0, dur: 2.2, vel: 0.07 },
      { freq: 329.63, dur: 2.4, vel: 0.065 },
    ],
    bass: [174.61, 130.81, 146.83, 196.0],
  },
  kalimba: {
    tempoMs: 440,
    notes: [
      { freq: 392.0, dur: 0.85, vel: 0.09 },
      { freq: 493.88, dur: 0.8, vel: 0.075 },
      { freq: 587.33, dur: 1.0, vel: 0.085 },
      { freq: 659.25, dur: 0.9, vel: 0.07 },
      { freq: 587.33, dur: 0.8, vel: 0.07 },
      { freq: 493.88, dur: 1.1, vel: 0.08 },
      { freq: 440.0, dur: 0.9, vel: 0.075 },
      { freq: 392.0, dur: 1.4, vel: 0.085 },
    ],
    bass: [196.0, 164.81, 130.81, 146.83],
  },
  acoustic: {
    tempoMs: 680,
    notes: [
      { freq: 293.66, dur: 1.5, vel: 0.08 },
      { freq: 440.0, dur: 1.3, vel: 0.07 },
      { freq: 554.37, dur: 1.4, vel: 0.065 },
      { freq: 440.0, dur: 1.1, vel: 0.06 },
      { freq: 329.63, dur: 1.5, vel: 0.075 },
      { freq: 369.99, dur: 1.4, vel: 0.07 },
      { freq: 493.88, dur: 1.6, vel: 0.07 },
      { freq: 392.0, dur: 1.8, vel: 0.075 },
    ],
    bass: [146.83, 196.0, 220.0, 164.81],
  },
};

export interface StartSoundtrackOptions {
  track: MusicTrackId;
  customUrl?: string | null;
  volume?: number;
  loop?: boolean;
  fadeMs?: number;
}

export interface PlayBirthdaySongOptions {
  volume?: number;
  loop?: boolean;
  restart?: boolean;
  onEnded?: () => void;
  onError?: () => void;
}

class DiaryAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private loopTimer: number | null = null;
  private step = 0;
  private currentTrack: MusicTrackId = 'none';
  private isPlaying = false;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private volume = 0.85;

  // Custom uploaded background soundtrack state (single instance)
  private bgEl: HTMLAudioElement | null = null;
  private bgUrl: string | null = null;
  private bgVolume = 0.65;
  private bgLoop = true;
  private bgSavedTime = 0;
  private bgMode: 'none' | 'builtin' | 'custom' = 'none';
  private bgWanted = false;
  private bgFadeRaf = 0;
  private bgCurrentGain = 0;

  // Focus-lock stack: foreground audio (voice note, video, birthday song, preview)
  // pauses & fades out the background soundtrack and resumes it when released.
  private focusOwners = new Set<string>();
  private pausedForFocus = false;

  // Dedicated birthday song element (single instance)
  private bdayEl: HTMLAudioElement | null = null;
  private bdayUrl: string | null = null;
  private bdayVolume = 0.85;
  private bdayFadeRaf = 0;
  private bdayPlaying = false;
  private bdayPlaySeq = 0;

  // Per-effect cooldown to keep sound effects clean and never overlapping harshly
  private sfxCooldowns = new Map<string, number>();

  // Reusable single-voice cartoon dialogue blip synth (no per-char allocation, no overlap)
  private blipOsc: OscillatorNode | null = null;
  private blipFilter: BiquadFilterNode | null = null;
  private blipGain: GainNode | null = null;

  private canPlaySfx(key: string, minGapMs = 110): boolean {
    if (this.muted) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.sfxCooldowns.get(key) ?? -Infinity;
    if (now - prev < minGapMs) return false;
    this.sfxCooldowns.set(key, now);
    return true;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 1;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getEffectiveBgVolume(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume * this.bgVolume));
  }

  private getEffectiveBdayVolume(): number {
    if (this.muted) return 0;
    return Math.max(0, Math.min(1, this.volume * this.bdayVolume));
  }

  private cancelBgFade(): void {
    if (this.bgFadeRaf) {
      window.cancelAnimationFrame(this.bgFadeRaf);
      this.bgFadeRaf = 0;
    }
  }

  private cancelBdayFade(): void {
    if (this.bdayFadeRaf) {
      window.cancelAnimationFrame(this.bdayFadeRaf);
      this.bdayFadeRaf = 0;
    }
  }

  private fadeBgElement(target: number, durationMs: number, onDone?: () => void): void {
    this.cancelBgFade();
    const el = this.bgEl;
    if (!el) {
      onDone?.();
      return;
    }
    const start = el.volume;
    const clampedTarget = Math.max(0, Math.min(1, target));
    if (durationMs <= 16 || Math.abs(start - clampedTarget) < 0.004) {
      el.volume = clampedTarget;
      this.bgCurrentGain = clampedTarget;
      onDone?.();
      return;
    }
    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.max(0, Math.min(1, start + (clampedTarget - start) * eased));
      if (this.bgEl === el) {
        el.volume = next;
        this.bgCurrentGain = next;
      }
      if (t < 1 && this.bgEl === el) {
        this.bgFadeRaf = window.requestAnimationFrame(step);
      } else {
        this.bgFadeRaf = 0;
        onDone?.();
      }
    };
    this.bgFadeRaf = window.requestAnimationFrame(step);
  }

  private ensureBgElement(url: string): HTMLAudioElement {
    if (!this.bgEl) {
      this.bgEl = new Audio();
      this.bgEl.preload = 'auto';
      this.bgEl.crossOrigin = 'anonymous';
    }
    if (this.bgUrl !== url) {
      this.bgEl.pause();
      this.bgEl.src = url;
      this.bgUrl = url;
      this.bgSavedTime = 0;
      try {
        this.bgEl.load();
      } catch {
        // ignore browser load quirks
      }
    }
    this.bgEl.loop = this.bgLoop;
    return this.bgEl;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopDialogueBlip();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
    if (this.bgEl) {
      this.cancelBgFade();
      const target = this.focusOwners.size > 0 ? 0 : this.getEffectiveBgVolume();
      this.bgEl.volume = target;
      this.bgCurrentGain = target;
    }
    if (this.bdayEl) {
      this.cancelBdayFade();
      this.bdayEl.volume = this.getEffectiveBdayVolume();
    }
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(next) ? next : 0.85));
    this.volume = clamped;
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
    if (this.bgEl && !this.muted && this.focusOwners.size === 0 && !this.bgEl.paused) {
      this.cancelBgFade();
      const target = this.getEffectiveBgVolume();
      this.bgEl.volume = target;
      this.bgCurrentGain = target;
    }
    if (this.bdayEl && !this.muted && this.bdayPlaying) {
      this.cancelBdayFade();
      this.bdayEl.volume = this.getEffectiveBdayVolume();
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setSoundtrackVolume(vol: number): void {
    this.bgVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.65));
    if (this.musicGain && this.ctx && this.focusOwners.size === 0) {
      this.musicGain.gain.setTargetAtTime(this.bgVolume, this.ctx.currentTime, 0.08);
    }
    if (this.bgEl && this.focusOwners.size === 0 && !this.bgEl.paused) {
      this.cancelBgFade();
      this.bgEl.volume = this.getEffectiveBgVolume();
    }
  }

  public getSoundtrackMode(): 'none' | 'builtin' | 'custom' {
    return this.bgMode;
  }

  public isSoundtrackPlaying(): boolean {
    if (this.bgMode === 'custom') return Boolean(this.bgEl && !this.bgEl.paused);
    return this.isPlaying;
  }

  public isBirthdaySongPlaying(): boolean {
    return this.bdayPlaying && Boolean(this.bdayEl && !this.bdayEl.paused);
  }

  public playTestMelody(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = [523.25, 523.25, 587.33, 523.25, 698.46, 659.25];
    const times = [0, 0.18, 0.34, 0.62, 0.88, 1.18];
    const durs = [0.16, 0.14, 0.24, 0.24, 0.26, 0.65];
    notes.forEach((freq, i) => {
      const t = now + times[i];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + durs[i]);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + durs[i] + 0.05);
    });
  }

  public playSliceCut(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.42;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const p = i / data.length;
      data[i] = (Math.random() * 2 - 1) * Math.sin(p * Math.PI) * 0.7;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + dur);
    filter.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);

    // Soft celebratory plate tap
    const tap = ctx.createOscillator();
    const tg = ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(380, now + 0.34);
    tap.frequency.exponentialRampToValueAtTime(160, now + 0.44);
    tg.gain.setValueAtTime(0.0001, now + 0.34);
    tg.gain.linearRampToValueAtTime(0.1, now + 0.355);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    tap.connect(tg);
    tg.connect(this.masterGain);
    tap.start(now + 0.34);
    tap.stop(now + 0.5);
  }

  public playFireworkPop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.24;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.1);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(360, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);

    [880, 1174.66, 1567.98].forEach((f, idx) => {
      const s = ctx.createOscillator();
      const sg = ctx.createGain();
      s.type = 'sine';
      s.frequency.setValueAtTime(f, now + 0.04 + idx * 0.04);
      sg.gain.setValueAtTime(0.0001, now + 0.04 + idx * 0.04);
      sg.gain.linearRampToValueAtTime(0.032, now + 0.055 + idx * 0.04);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42 + idx * 0.04);
      s.connect(sg);
      sg.connect(this.masterGain!);
      s.start(now + 0.04 + idx * 0.04);
      s.stop(now + 0.46 + idx * 0.04);
    });
  }

  private startBuiltinSynth(track: Exclude<MusicTrackId, 'none'>): void {
    this.stopBuiltinSynthOnly();
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    if (this.focusOwners.size === 0) {
      this.musicGain.gain.setTargetAtTime(this.bgVolume, ctx.currentTime, 0.16);
    } else {
      this.musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }

    const spec = SCALES[track];
    this.isPlaying = true;

    const playStep = () => {
      if (!this.isPlaying || !this.ctx || !this.musicGain || this.currentTrack === 'none') return;
      if (this.focusOwners.size > 0) return;
      const now = this.ctx.currentTime;
      const note = spec.notes[this.step % spec.notes.length];

      // Melody voice
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = track === 'rainpiano' ? 'triangle' : track === 'musicbox' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(note.freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = track === 'musicbox' ? 2400 : track === 'rainpiano' ? 1100 : 1650;

      const vel = note.vel ?? 0.07;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vel, now + (track === 'rainpiano' ? 0.08 : 0.02));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + note.dur + 0.05);

      // Music box gentle harmonic shimmer
      if (track === 'musicbox') {
        const overtone = this.ctx.createOscillator();
        const overGain = this.ctx.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(note.freq * 2, now);
        overGain.gain.setValueAtTime(0.0001, now);
        overGain.gain.linearRampToValueAtTime(vel * 0.25, now + 0.01);
        overGain.gain.exponentialRampToValueAtTime(0.0001, now + note.dur * 0.5);
        overtone.connect(overGain);
        overGain.connect(this.musicGain);
        overtone.start(now);
        overtone.stop(now + note.dur * 0.55);
      }

      // Warm bass drone every 2 notes
      if (this.step % 2 === 0) {
        const bFreq = spec.bass[Math.floor(this.step / 2) % spec.bass.length];
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(0.036, now + 0.14);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + (spec.tempoMs / 1000) * 2.2);
        bOsc.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + (spec.tempoMs / 1000) * 2.3);
      }

      this.step += 1;
    };

    playStep();
    this.loopTimer = window.setInterval(playStep, spec.tempoMs);
  }

  private stopBuiltinSynthOnly(): void {
    this.isPlaying = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  public startSoundtrack(opts: StartSoundtrackOptions): void {
    const fadeMs = opts.fadeMs ?? 650;
    this.bgLoop = opts.loop !== false;
    this.bgVolume = Math.max(0, Math.min(1, Number.isFinite(opts.volume) ? (opts.volume as number) : this.bgVolume));

    const cleanCustomUrl =
      typeof opts.customUrl === 'string' && opts.customUrl.trim().length > 0
        ? opts.customUrl.trim()
        : null;

    if (cleanCustomUrl) {
      this.stopBuiltinSynthOnly();
      this.currentTrack = opts.track;
      this.bgMode = 'custom';
      this.bgWanted = true;

      const el = this.ensureBgElement(cleanCustomUrl);
      el.loop = this.bgLoop;

      if (this.focusOwners.size > 0) {
        this.pausedForFocus = true;
        return;
      }

      if (this.bgSavedTime > 0 && el.readyState >= 1) {
        try {
          el.currentTime = this.bgSavedTime;
        } catch {
          // ignore seek error before metadata ready
        }
      }
      el.volume = 0;
      this.bgCurrentGain = 0;
      void el.play().then(
        () => {
          if (this.bgMode === 'custom' && this.bgWanted && this.focusOwners.size === 0) {
            this.fadeBgElement(this.getEffectiveBgVolume(), fadeMs);
          }
        },
        () => {
          // Browser autoplay policy rejected play; will retry on next user gesture
        }
      );
      return;
    }

    // Switching to built-in track (or none)
    this.cancelBgFade();
    if (this.bgEl && !this.bgEl.paused) {
      this.bgSavedTime = this.bgEl.currentTime || 0;
      this.bgEl.pause();
    }

    if (opts.track === 'none') {
      this.bgMode = 'none';
      this.bgWanted = false;
      this.currentTrack = 'none';
      this.stopBuiltinSynthOnly();
      return;
    }

    this.bgMode = 'builtin';
    this.bgWanted = true;
    this.currentTrack = opts.track;
    this.step = 0;
    if (this.focusOwners.size > 0) {
      this.pausedForFocus = true;
      return;
    }
    this.startBuiltinSynth(opts.track);
  }

  public startMusic(track: MusicTrackId): void {
    this.startSoundtrack({ track, customUrl: null, fadeMs: 320 });
  }

  /**
   * Softly pauses the background soundtrack while keeping its saved playback position.
   * Safe for tab visibility changes and manual pauses.
   */
  public pauseMusic(fadeMs = 280): void {
    if (this.bgMode === 'custom' && this.bgEl && !this.bgEl.paused) {
      const el = this.bgEl;
      this.fadeBgElement(0, fadeMs, () => {
        if (this.bgEl === el) {
          this.bgSavedTime = el.currentTime || this.bgSavedTime;
          el.pause();
        }
      });
    }
    if (this.bgMode === 'builtin') {
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, Math.max(0.03, fadeMs / 2200));
      }
      this.stopBuiltinSynthOnly();
    }
  }

  /**
   * Resumes the background soundtrack from its saved position if wanted and not blocked by foreground audio.
   */
  public resumeMusicIfAllowed(fadeMs = 650): void {
    if (!this.bgWanted || this.focusOwners.size > 0) return;
    if (this.bgMode === 'custom' && this.bgEl) {
      const el = this.bgEl;
      if (!el.paused) {
        this.fadeBgElement(this.getEffectiveBgVolume(), fadeMs);
        return;
      }
      if (this.bgSavedTime > 0 && Number.isFinite(this.bgSavedTime)) {
        try {
          el.currentTime = this.bgSavedTime;
        } catch {
          // ignore
        }
      }
      el.volume = 0;
      void el.play().then(
        () => {
          if (this.bgMode === 'custom' && this.bgWanted && this.focusOwners.size === 0) {
            this.fadeBgElement(this.getEffectiveBgVolume(), fadeMs);
          }
        },
        () => {
          // autoplay blocked until next gesture
        }
      );
    } else if (this.bgMode === 'builtin' && this.currentTrack !== 'none' && !this.isPlaying) {
      this.startBuiltinSynth(this.currentTrack);
    }
  }

  public stopMusic(): void {
    this.bgWanted = false;
    this.pausedForFocus = false;
    this.bgSavedTime = 0;
    this.cancelBgFade();
    if (this.bgEl) {
      this.bgEl.pause();
      try {
        this.bgEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.stopBuiltinSynthOnly();
    this.bgMode = 'none';
  }

  /**
   * Claim foreground audio focus (voice note, birthday video, birthday song, preview).
   * Smoothly fades out and pauses background soundtrack while preserving its position.
   */
  public acquireFocus(ownerId: string, fadeMs = 340): void {
    const wasIdle = this.focusOwners.size === 0;
    this.focusOwners.add(ownerId);
    if (!wasIdle) return;

    if (this.bgWanted && (this.isPlaying || (this.bgEl && !this.bgEl.paused))) {
      this.pausedForFocus = true;
      this.pauseMusic(fadeMs);
    }
  }

  /**
   * Release foreground audio focus. Once no owners remain, smoothly fades
   * the background soundtrack back in from where it paused.
   */
  public releaseFocus(ownerId: string, fadeMs = 680): void {
    this.focusOwners.delete(ownerId);
    if (this.focusOwners.size > 0) return;

    if (this.pausedForFocus && this.bgWanted) {
      this.pausedForFocus = false;
      this.resumeMusicIfAllowed(fadeMs);
    }
  }

  /**
   * Plays the dedicated birthday song while automatically pausing background music
   * via the focus stack. Resolves true if playback started or was already playing
   * cleanly without interruption.
   */
  public async playBirthdaySong(
    url: string,
    opts: PlayBirthdaySongOptions = {}
  ): Promise<boolean> {
    const clean = url.trim();
    if (!clean) return false;

    if (!opts.restart && this.isBirthdaySongPlaying() && this.bdayUrl === clean) {
      this.bdayVolume = Math.max(0, Math.min(1, Number.isFinite(opts.volume) ? (opts.volume as number) : this.bdayVolume));
      if (this.bdayEl && !this.muted) {
        this.bdayEl.volume = this.getEffectiveBdayVolume();
      }
      return true;
    }

    const seq = ++this.bdayPlaySeq;
    this.acquireFocus('birthday-song', 360);
    this.bdayVolume = Math.max(0, Math.min(1, Number.isFinite(opts.volume) ? (opts.volume as number) : 0.85));

    if (!this.bdayEl) {
      this.bdayEl = new Audio();
      this.bdayEl.preload = 'auto';
      this.bdayEl.crossOrigin = 'anonymous';
    }
    const el = this.bdayEl;
    if (this.bdayUrl !== clean) {
      el.pause();
      el.src = clean;
      this.bdayUrl = clean;
      try {
        el.load();
      } catch {
        // ignore
      }
    } else if (opts.restart) {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // ignore
      }
    }

    el.loop = Boolean(opts.loop);
    el.onended = () => {
      if (this.bdayPlaySeq !== seq) return;
      this.bdayPlaying = false;
      opts.onEnded?.();
      this.releaseFocus('birthday-song', 720);
    };
    el.onerror = () => {
      if (this.bdayPlaySeq !== seq) return;
      this.bdayPlaying = false;
      opts.onError?.();
      this.releaseFocus('birthday-song', 480);
    };

    try {
      if (el.ended) el.currentTime = 0;
    } catch {
      // ignore
    }

    el.volume = 0;
    try {
      await el.play();
      if (this.bdayPlaySeq !== seq || this.bdayEl !== el) {
        el.pause();
        return false;
      }
      this.bdayPlaying = true;
      this.cancelBdayFade();
      const target = this.getEffectiveBdayVolume();
      const startTime = performance.now();
      const ramp = (now: number) => {
        if (this.bdayPlaySeq !== seq || this.bdayEl !== el || !this.bdayPlaying) {
          this.bdayFadeRaf = 0;
          return;
        }
        const t = Math.min(1, (now - startTime) / 420);
        el.volume = Math.max(0, Math.min(1, target * t));
        if (t < 1) {
          this.bdayFadeRaf = window.requestAnimationFrame(ramp);
        } else {
          this.bdayFadeRaf = 0;
        }
      };
      this.bdayFadeRaf = window.requestAnimationFrame(ramp);
      return true;
    } catch {
      if (this.bdayPlaySeq === seq) {
        this.bdayPlaying = false;
        this.releaseFocus('birthday-song', 400);
      }
      return false;
    }
  }

  public stopBirthdaySong(releaseFocus = true): void {
    this.bdayPlaySeq += 1;
    this.cancelBdayFade();
    this.bdayPlaying = false;
    if (this.bdayEl) {
      this.bdayEl.onended = null;
      this.bdayEl.onerror = null;
      this.bdayEl.pause();
      try {
        this.bdayEl.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (releaseFocus) {
      this.releaseFocus('birthday-song', 620);
    } else {
      this.focusOwners.delete('birthday-song');
    }
  }

  public dispose(): void {
    this.stopDialogueBlip();
    if (this.blipOsc) {
      try {
        this.blipOsc.stop();
        this.blipOsc.disconnect();
      } catch {
        // ignore already stopped oscillator
      }
      this.blipOsc = null;
      this.blipFilter = null;
      this.blipGain = null;
    }
    this.stopBirthdaySong(false);
    this.stopMusic();
    this.focusOwners.clear();
    if (this.bgEl) {
      this.bgEl.src = '';
      this.bgEl = null;
      this.bgUrl = null;
    }
    if (this.bdayEl) {
      this.bdayEl.src = '';
      this.bdayEl = null;
      this.bdayUrl = null;
    }
  }

  public playPop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playTick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playChime(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.075);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.075);
      gain.gain.linearRampToValueAtTime(0.085, now + idx * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.075 + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.9);
    });
  }

  public playSnap(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.06);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playRattle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [0, 0.09, 0.17].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 - i * 18, now + offset);
      osc.frequency.exponentialRampToValueAtTime(95, now + offset + 0.06);
      gain.gain.setValueAtTime(0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.07);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });
  }

  public playPaperRustle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const duration = 0.28;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(720, ctx.currentTime + duration);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
    noise.stop(ctx.currentTime + duration + 0.02);
  }

  public playBlow(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const duration = 0.65;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start();
    noise.stop(ctx.currentTime + duration + 0.04);
  }

  public playWingFlutter(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const dur = 0.09;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now + offset);
      filter.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.055, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      src.start(now + offset);
    });
  }

  public playPetalShimmer(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const freqs = [659.25, 783.99, 987.77, 1318.5, 1567.98];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      g.gain.setValueAtTime(0.0001, now + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.032, now + idx * 0.09 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.15);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.2);
    });
  }

  public playWaxCrack(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.14;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const env = Math.pow(1 - i / data.length, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playRoseBloom(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.0001, now + idx * 0.06);
      g.gain.linearRampToValueAtTime(0.042, now + idx * 0.06 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 2.1);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 2.2);
    });
  }

  public playLatchClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Crisp metallic brass click
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.042);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playBrassUnlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Stage 1: bolt slide thud
    const thud = ctx.createOscillator();
    const thudG = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(210, now);
    thud.frequency.exponentialRampToValueAtTime(82, now + 0.09);
    thudG.gain.setValueAtTime(0.16, now);
    thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    thud.connect(thudG);
    thudG.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.12);
    // Stage 2: crisp brass clasp ping
    const ping = ctx.createOscillator();
    const pingG = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(1540, now + 0.08);
    ping.frequency.exponentialRampToValueAtTime(1020, now + 0.24);
    pingG.gain.setValueAtTime(0.0001, now + 0.08);
    pingG.gain.linearRampToValueAtTime(0.095, now + 0.095);
    pingG.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    ping.connect(pingG);
    pingG.connect(this.masterGain);
    ping.start(now + 0.08);
    ping.stop(now + 0.38);
  }

  public playCrackerPop(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    // Punchy popper thump
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.11);
    og.gain.setValueAtTime(0.22, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
    // Confetti burst papery noise
    const dur = 0.28;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const env = Math.pow(1 - i / data.length, 1.9);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(800, now + dur);
    filter.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
    // Little sparkle tail
    [987.77, 1318.5, 1567.98].forEach((f, idx) => {
      const sOsc = ctx.createOscillator();
      const sG = ctx.createGain();
      sOsc.type = 'sine';
      sOsc.frequency.setValueAtTime(f, now + 0.06 + idx * 0.045);
      sG.gain.setValueAtTime(0.0001, now + 0.06 + idx * 0.045);
      sG.gain.linearRampToValueAtTime(0.045, now + 0.075 + idx * 0.045);
      sG.gain.exponentialRampToValueAtTime(0.0001, now + 0.36 + idx * 0.045);
      sOsc.connect(sG);
      sG.connect(this.masterGain!);
      sOsc.start(now + 0.06 + idx * 0.045);
      sOsc.stop(now + 0.4 + idx * 0.045);
    });
  }

  public playChirp(): void {
    if (!this.canPlaySfx('chirp', 140)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(790, now + 0.08);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playGiggle(): void {
    if (!this.canPlaySfx('giggle', 260)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [540, 680, 820].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + idx * 0.07 + 0.05);
      g.gain.setValueAtTime(0.0001, now + idx * 0.07);
      g.gain.linearRampToValueAtTime(0.055, now + idx * 0.07 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.09);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.1);
    });
  }

  public playFootsteps(): void {
    if (!this.canPlaySfx('footsteps', 220)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [0, 0.13].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 185 : 210, now + offset);
      osc.frequency.exponentialRampToValueAtTime(75, now + offset + 0.05);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.055, now + offset + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.065);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });
  }

  public playBoing(): void {
    if (!this.canPlaySfx('boing', 220)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(610, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playWaveGreeting(): void {
    if (!this.canPlaySfx('wave', 240)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [587.33, 783.99].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.085);
      g.gain.setValueAtTime(0.0001, now + idx * 0.085);
      g.gain.linearRampToValueAtTime(0.052, now + idx * 0.085 + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.16);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.18);
    });
  }

  public playSoftSnore(): void {
    if (!this.canPlaySfx('snore', 500)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.24);
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playSurprisePop(): void {
    if (!this.canPlaySfx('surprise', 180)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [493.88, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, now + idx * 0.055 + 0.06);
      g.gain.setValueAtTime(0.0001, now + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.068, now + idx * 0.055 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.12);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.13);
    });
  }

  public playSoftPop(): void {
    if (!this.canPlaySfx('softpop', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playRibbonSlide(): void {
    if (!this.canPlaySfx('ribbonslide', 160)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.34;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const env = Math.sin((i / data.length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(2150, now + dur * 0.72);
    filter.frequency.exponentialRampToValueAtTime(1250, now + dur);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    // Delicate silk shimmer overtone
    const shimmer = ctx.createOscillator();
    const sg = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(660, now + 0.04);
    shimmer.frequency.exponentialRampToValueAtTime(990, now + 0.24);
    sg.gain.setValueAtTime(0.0001, now + 0.04);
    sg.gain.linearRampToValueAtTime(0.032, now + 0.09);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    shimmer.connect(sg);
    sg.connect(this.masterGain);
    shimmer.start(now + 0.04);
    shimmer.stop(now + 0.34);
  }

  public playRibbonSnip(): void {
    if (!this.canPlaySfx('ribbonsnip', 110)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const dur = 0.06;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  }

  private ensureDialogueBlipVoice(ctx: AudioContext): {
    osc: OscillatorNode;
    gain: GainNode;
  } | null {
    if (!this.masterGain) return null;
    if (!this.blipOsc || !this.blipGain || !this.blipFilter) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(500, ctx.currentTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1850, ctx.currentTime);
      filter.Q.value = 1.05;

      gain.gain.setValueAtTime(0, ctx.currentTime);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(ctx.currentTime);

      this.blipOsc = osc;
      this.blipFilter = filter;
      this.blipGain = gain;
    }
    return { osc: this.blipOsc, gain: this.blipGain };
  }

  public playDialogueBlip(char: string, charIndex = 0): void {
    if (this.muted) return;
    if (!shouldPlayDialogueBlip(char)) return;
    if (!this.canPlaySfx('dialogue_blip', DIALOGUE_BLIP_MIN_GAP_MS)) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    // Respect browser autoplay lock: do not queue blips while AudioContext is suspended
    if (ctx.state !== 'running') return;

    const voice = this.ensureDialogueBlipVoice(ctx);
    if (!voice) return;

    const now = ctx.currentTime;
    const baseFreq = getDialogueBlipFreqHz(char, charIndex);

    voice.osc.frequency.cancelScheduledValues(now);
    voice.osc.frequency.setValueAtTime(baseFreq * 0.94, now);
    voice.osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.09, now + 0.028);

    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(0, now);
    voice.gain.gain.linearRampToValueAtTime(0.052, now + 0.006);
    voice.gain.gain.linearRampToValueAtTime(0.018, now + 0.022);
    voice.gain.gain.linearRampToValueAtTime(0, now + 0.038);
  }

  public stopDialogueBlip(): void {
    this.sfxCooldowns.delete('dialogue_blip');
    if (!this.ctx || !this.blipGain) return;
    const now = this.ctx.currentTime;
    this.blipGain.gain.cancelScheduledValues(now);
    this.blipGain.gain.setValueAtTime(Math.max(0, this.blipGain.gain.value), now);
    this.blipGain.gain.linearRampToValueAtTime(0, now + 0.008);
  }
}

export const diaryAudio = new DiaryAudioEngine();
