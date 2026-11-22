/** Quiet, procedural feedback only. This module never reads or writes game saves. */
export const SOUND_STORAGE_KEY = 'soldiers-world:sound:v1';
export const SOUND_CUES = Object.freeze(['click', 'confirm', 'reward', 'error', 'battleStart', 'win', 'loss', 'heal', 'rally']);
export const COMBAT_SOUND_CUES = Object.freeze(['clash', 'volley', 'block', 'blast', 'charge', 'shatter']);
export const SOUND_LIMITS = Object.freeze({ volume: 0.14, cooldownMs: 60, maxCues: 3, maxVoices: 8 });

// [frequency Hz, delay seconds, duration seconds, oscillator type]. No samples or music.
const cues = {
  click: { cooldown: 100, notes: [[480, 0, 0.065, 'sine']] },
  confirm: { cooldown: 160, notes: [[440, 0, 0.12, 'sine'], [660, 0.07, 0.16, 'sine']] },
  reward: { cooldown: 220, notes: [[523.25, 0, 0.15, 'sine'], [659.25, 0.08, 0.17, 'sine'], [783.99, 0.16, 0.23, 'sine']] },
  error: { cooldown: 300, notes: [[220, 0, 0.1, 'sine'], [196, 0.09, 0.15, 'sine']] },
  battleStart: { cooldown: 700, notes: [[196, 0, 0.14, 'triangle'], [293.66, 0.12, 0.16, 'triangle'], [392, 0.24, 0.22, 'sine']] },
  win: { cooldown: 1000, notes: [[392, 0, 0.18, 'sine'], [523.25, 0.12, 0.2, 'sine'], [659.25, 0.24, 0.22, 'sine'], [783.99, 0.36, 0.34, 'sine']] },
  loss: { cooldown: 1000, notes: [[293.66, 0, 0.23, 'sine'], [246.94, 0.15, 0.26, 'sine'], [196, 0.3, 0.32, 'sine']] },
  heal: { cooldown: 450, notes: [[523.25, 0, 0.18, 'sine'], [783.99, 0.1, 0.25, 'sine']] },
  rally: { cooldown: 450, notes: [[261.63, 0, 0.13, 'triangle'], [392, 0.1, 0.16, 'triangle'], [523.25, 0.2, 0.2, 'sine']] },
};

// [startFreq, endFreq, delay, duration, type, peakGain]. Procedural combat feedback.
const combatCues = {
  clash: { cooldown: 130, notes: [[680, 240, 0, 0.075, 'triangle', 0.17], [1120, 420, 0.01, 0.055, 'sine', 0.12]] },
  volley: { cooldown: 160, notes: [[980, 390, 0, 0.09, 'sine', 0.11]] },
  block: { cooldown: 140, notes: [[210, 115, 0, 0.085, 'triangle', 0.2], [430, 290, 0.008, 0.055, 'sine', 0.11]] },
  blast: { cooldown: 180, notes: [[165, 58, 0, 0.19, 'triangle', 0.24], [310, 92, 0.015, 0.14, 'sine', 0.16]] },
  charge: { cooldown: 420, notes: [[220, 261.63, 0, 0.13, 'triangle', 0.19], [329.63, 392, 0.09, 0.17, 'triangle', 0.18]] },
  shatter: { cooldown: 320, notes: [[290, 120, 0, 0.15, 'triangle', 0.22], [587.33, 440, 0.03, 0.14, 'sine', 0.16], [783.99, 659.25, 0.07, 0.16, 'sine', 0.14]] },
};

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}
function browserContext() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}
function safely(action) {
  try { const result = action(); if (result?.then) Promise.resolve(result).catch(() => {}); } catch { /* Audio must not interrupt play. */ }
}

/**
 * createExpeditionSound() installs a capture-phase pointerdown unlock listener.
 * play(name) is synchronous: true means scheduled, false means safely skipped.
 * setEnabled(false) immediately silences; settings use SOUND_STORAGE_KEY only.
 * Hidden pages are silenced and require another real pointerdown before playback.
 * dispose() removes listeners, stops/disconnects every voice and closes the context.
 * Tests can inject document, eventTarget, lifecycleTarget, storage,
 * audioContextFactory and now (monotonic milliseconds). null disables a dependency.
 */
export class ExpeditionSound {
  constructor(options = {}) {
    this._document = options.document === undefined ? globalThis.document : options.document;
    this._eventTarget = options.eventTarget === undefined ? this._document : options.eventTarget;
    this._lifecycleTarget = options.lifecycleTarget === undefined ? globalThis.window : options.lifecycleTarget;
    this._storage = options.storage === undefined ? browserStorage() : options.storage;
    this._factory = options.audioContextFactory === undefined ? browserContext : options.audioContextFactory;
    this._now = options.now ?? (() => globalThis.performance?.now?.() ?? Date.now());
    this._enabled = true;
    try { this._enabled = this._storage?.getItem(SOUND_STORAGE_KEY) !== 'off'; } catch { /* Keep an in-memory preference if storage is blocked. */ }
    this._context = null;
    this._master = null;
    this._unlocked = false;
    this._unavailable = false;
    this._disposed = false;
    this._epoch = 0;
    this._pendingResume = null;
    this._voices = new Set();
    this._groups = new Set();
    this._lastCue = new Map();
    this._lastCombat = new Map();
    this._combatSeq = 0;
    this._lastPlay = -Infinity;
    this._onPointer = event => { void this.unlock(event); };
    this._onVisibility = () => { if (this._hidden()) this._pause(); };
    this._onPageHide = () => this._pause();
    safely(() => this._eventTarget?.addEventListener('pointerdown', this._onPointer, { capture: true, passive: true }));
    safely(() => this._document?.addEventListener('visibilitychange', this._onVisibility));
    safely(() => this._lifecycleTarget?.addEventListener('pagehide', this._onPageHide));
  }

  get enabled() { return this._enabled; }
  get unlocked() { return this._unlocked && !this._disposed && this._context?.state === 'running'; }

  _hidden() { return this._document?.hidden === true || this._document?.visibilityState === 'hidden'; }

  setEnabled(enabled) {
    if (this._disposed) return this._enabled;
    this._enabled = Boolean(enabled);
    if (!this._enabled) this._pause();
    try { this._storage?.setItem(SOUND_STORAGE_KEY, this._enabled ? 'on' : 'off'); } catch { /* Preference still works for this session. */ }
    return this._enabled;
  }

  /** Only call with a trusted pointerdown event. Programmatic events never unlock. */
  unlock(event) {
    if (event?.isTrusted !== true || event.type !== 'pointerdown' || this._disposed || !this._enabled || this._hidden() || this._unavailable) return Promise.resolve(false);
    if (this._pendingResume) return this._pendingResume;
    let context = this._context;
    if (!context) {
      try {
        context = this._factory?.();
        if (!context) { this._unavailable = true; return Promise.resolve(false); }
        this._context = context;
        this._master = context.createGain();
        this._master.gain.setValueAtTime(SOUND_LIMITS.volume, context.currentTime);
        this._master.connect(context.destination);
      } catch {
        this._unavailable = true;
        safely(() => this._master?.disconnect());
        safely(() => context?.close());
        this._master = this._context = null;
        return Promise.resolve(false);
      }
    }
    if (context.state === 'running') {
      this._unlocked = true;
      return Promise.resolve(true);
    }
    this._unlocked = false;
    const epoch = this._epoch;
    // resume() is invoked synchronously within the original pointer gesture.
    let resumed;
    try { resumed = context.resume(); } catch { return Promise.resolve(false); }
    const pending = Promise.resolve(resumed).then(() => {
      if (this._disposed || !this._enabled || this._hidden() || epoch !== this._epoch) {
        if (!this._disposed) safely(() => context.suspend());
        return false;
      }
      this._unlocked = context.state === 'running';
      return this._unlocked;
    }, () => false).finally(() => {
      if (this._pendingResume === pending) this._pendingResume = null;
    });
    this._pendingResume = pending;
    return pending;
  }

  play(name) {
    const cue = Object.hasOwn(cues, name) ? cues[name] : null;
    const context = this._context;
    if (!cue || !this._enabled || !this.unlocked || this._hidden()) return false;
    let now;
    try { now = this._now(); } catch { return false; }
    if (!Number.isFinite(now) || now - this._lastPlay < SOUND_LIMITS.cooldownMs || now - (this._lastCue.get(name) ?? -Infinity) < cue.cooldown) return false;
    if (this._groups.size >= SOUND_LIMITS.maxCues || this._voices.size + cue.notes.length > SOUND_LIMITS.maxVoices) return false;
    const group = { voices: new Set() };
    this._groups.add(group);
    try {
      const origin = context.currentTime + 0.005;
      for (const [frequency, delay, duration, type] of cue.notes) {
        const voice = { oscillator: context.createOscillator(), gain: null, group };
        this._voices.add(voice);
        group.voices.add(voice);
        voice.gain = context.createGain();
        const start = origin + delay, end = start + duration;
        voice.oscillator.type = type;
        voice.oscillator.frequency.setValueAtTime(frequency, start);
        voice.gain.gain.setValueAtTime(0, start);
        voice.gain.gain.linearRampToValueAtTime(0.24, start + 0.012);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, end - 0.008);
        voice.gain.gain.linearRampToValueAtTime(0, end);
        voice.oscillator.connect(voice.gain);
        voice.gain.connect(this._master);
        voice.oscillator.onended = () => this._release(voice);
        voice.oscillator.start(start);
        voice.oscillator.stop(end);
      }
      this._lastPlay = now;
      this._lastCue.set(name, now);
      return true;
    } catch {
      for (const voice of [...group.voices]) this._release(voice, true);
      this._groups.delete(group);
      return false;
    }
  }

  playCombat(name, intensity = 1) {
    const cue = Object.hasOwn(combatCues, name) ? combatCues[name] : null;
    const context = this._context;
    if (!cue || !this._enabled || !this.unlocked || this._hidden()) return false;
    let now;
    try { now = this._now(); } catch { return false; }
    if (!Number.isFinite(now) || now - (this._lastCombat.get(name) ?? -Infinity) < cue.cooldown) return false;
    if (this._groups.size >= SOUND_LIMITS.maxCues + 2 || this._voices.size + cue.notes.length > SOUND_LIMITS.maxVoices + 4) return false;
    const group = { voices: new Set() };
    this._groups.add(group);
    const scale = Math.max(0.4, Math.min(1, Number(intensity) || 1));
    // Deterministic slight pitch variation keeps dense battle audio natural without randomness.
    const detune = 0.96 + (this._combatSeq++ % 5) * 0.02;
    try {
      const origin = context.currentTime + 0.005;
      for (const [startFreq, endFreq, delay, duration, type, peak] of cue.notes) {
        const voice = { oscillator: context.createOscillator(), gain: null, group };
        this._voices.add(voice);
        group.voices.add(voice);
        voice.gain = context.createGain();
        const start = origin + delay, end = start + duration;
        voice.oscillator.type = type;
        voice.oscillator.frequency.setValueAtTime(startFreq * detune, start);
        voice.oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * detune), end);
        voice.gain.gain.setValueAtTime(0, start);
        voice.gain.gain.linearRampToValueAtTime(peak * scale, start + 0.01);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, end - 0.006);
        voice.gain.gain.linearRampToValueAtTime(0, end);
        voice.oscillator.connect(voice.gain);
        voice.gain.connect(this._master);
        voice.oscillator.onended = () => this._release(voice);
        voice.oscillator.start(start);
        voice.oscillator.stop(end);
      }
      this._lastCombat.set(name, now);
      return true;
    } catch {
      for (const voice of [...group.voices]) this._release(voice, true);
      this._groups.delete(group);
      return false;
    }
  }

  _release(voice, stop = false) {
    if (!this._voices.delete(voice)) return;
    voice.oscillator.onended = null;
    if (stop) safely(() => voice.oscillator.stop());
    safely(() => voice.oscillator.disconnect());
    safely(() => voice.gain?.disconnect());
    voice.group.voices.delete(voice);
    if (!voice.group.voices.size) this._groups.delete(voice.group);
  }

  /** Silence active feedback without changing the preference or unlocking state. */
  stop() {
    for (const voice of [...this._voices]) this._release(voice, true);
    this._groups.clear();
  }

  _pause() {
    this._epoch++;
    this._unlocked = false;
    this.stop();
    if (this._context && this._context.state !== 'closed') safely(() => this._context.suspend());
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._epoch++;
    this._unlocked = false;
    safely(() => this._eventTarget?.removeEventListener('pointerdown', this._onPointer, true));
    safely(() => this._document?.removeEventListener('visibilitychange', this._onVisibility));
    safely(() => this._lifecycleTarget?.removeEventListener('pagehide', this._onPageHide));
    this.stop();
    safely(() => this._master?.disconnect());
    safely(() => this._context?.close());
    this._master = this._context = null;
    this._lastCue.clear();
    this._lastCombat.clear();
    this._storage = this._document = this._eventTarget = this._lifecycleTarget = null;
  }
}

export function createExpeditionSound(options) { return new ExpeditionSound(options); }
