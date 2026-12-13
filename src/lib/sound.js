/**
 * Web Audio API sound engine for Pollen (zero external audio files).
 * - Lazily initializes AudioContext on first user interaction.
 * - Keeps master volume low by default (~20%).
 * - Respects mute preference in localStorage and prefers-reduced-motion.
 */

const MUTE_KEY = 'pollen_muted';
const AMBIENT_KEY = 'pollen_ambient';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.ambientNodes = [];
    this.ambientTimer = null;
    this.hasInteracted = false;

    this.muted = this._readBool(MUTE_KEY, false);
    const reduced = this.prefersReducedMotion();
    this.ambientEnabled = this._readBool(AMBIENT_KEY, !reduced);
    this.currentTimeOfDay = 'day';
  }

  _readBool(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      if (val === null) return fallback;
      return val === 'true';
    } catch {
      return fallback;
    }
  }

  prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  isMuted() {
    return this.muted;
  }

  isAmbientEnabled() {
    return this.ambientEnabled;
  }

  unlock() {
    this.hasInteracted = true;
    this._ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._syncAmbient();
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.2;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setMuted(mute) {
    this.muted = Boolean(mute);
    try {
      localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // ignore storage failure
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.2, this.ctx.currentTime, 0.03);
    }
    this._syncAmbient();
    return this.muted;
  }

  toggleMute() {
    this.unlock();
    return this.setMuted(!this.muted);
  }

  setAmbientEnabled(enabled) {
    this.ambientEnabled = Boolean(enabled);
    try {
      localStorage.setItem(AMBIENT_KEY, String(this.ambientEnabled));
    } catch {
      // ignore
    }
    this._syncAmbient();
    return this.ambientEnabled;
  }

  setTimeOfDay(tod) {
    this.currentTimeOfDay = tod || 'day';
  }

  _ready() {
    if (!this.hasInteracted || this.muted) return false;
    const ctx = this._ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  // Soft UI button blip
  playBlip() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // Water-pour trickle
  playWater() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Gentle filtered noise pour
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + 0.45);
    filter.Q.value = 3.2;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.22, now + 0.08);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.master);
    noise.start(now);

    // Droplet plinks
    const drops = [587, 740, 880, 659, 987];
    drops.forEach((freq, idx) => {
      const t = now + 0.05 + idx * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.32, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  // Rising chime when the plant grows a stage
  playGrow() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  // Sparkle chord for "double water bloom"
  playDoubleBloom() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const sparkle = [659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98];
    sparkle.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  // Leaf rustle when a note is added
  playRustle() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  // Gentle bell when partner waters live or sends thinking-of-you
  playPartnerBell() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  // Quiet ambient breeze + birds (day/dawn) or crickets (dusk/night)
  _syncAmbient() {
    const shouldPlay =
      this.hasInteracted && !this.muted && this.ambientEnabled && this.ctx && !this.ambientTimer;

    if (!this.hasInteracted || this.muted || !this.ambientEnabled) {
      this._stopAmbient();
      return;
    }

    if (!shouldPlay) return;
    const ctx = this.ctx;

    // Gentle low breeze buffer looping quietly
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      ch[i] = last * 2.2;
    }

    const breeze = ctx.createBufferSource();
    breeze.buffer = buf;
    breeze.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;

    const aGain = ctx.createGain();
    const level = this.prefersReducedMotion() ? 0.04 : 0.09;
    aGain.gain.value = level;

    breeze.connect(filter);
    filter.connect(aGain);
    aGain.connect(this.master);
    breeze.start();

    this.ambientGain = aGain;
    this.ambientNodes = [breeze];

    // Occasional soft bird chirp by day/dawn, or cricket pulse by dusk/night
    this.ambientTimer = window.setInterval(() => {
      if (!this._ready() || !this.ambientEnabled) return;
      if (this.prefersReducedMotion()) return;
      if (this.currentTimeOfDay === 'day' || this.currentTimeOfDay === 'dawn') {
        if (Math.random() < 0.45) this._playBirdChirp();
      } else {
        if (Math.random() < 0.5) this._playCricketChirp();
      }
    }, 3600);
  }

  _stopAmbient() {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.ambientNodes.forEach((node) => {
      try {
        node.stop();
      } catch {
        // ignore
      }
    });
    this.ambientNodes = [];
    this.ambientGain = null;
  }

  _playBirdChirp() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const base = 1800 + Math.random() * 600;
    [0, 0.14].forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * (idx === 0 ? 1.25 : 1.15), t + 0.06);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  _playCricketChirp() {
    if (!this._ready()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3400, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }
}

export const sound = new SoundEngine();
