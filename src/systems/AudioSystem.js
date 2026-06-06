// ─── AudioSystem ─────────────────────────────────────────────────────────────
// Procedural WebAudio SFX + music for Baseball Warriors. No sample assets — every
// sound is synthesized from oscillators and noise so it works with zero binary
// files. It subscribes to GameScene's event bus and cleans up on scene shutdown.
//
// Events consumed: playerAttack, hitLanded, enemyThrow, enemyDied, playerHealed,
// playerDamaged, grandSlam, waveLocked.
// Press M in-game to mute/unmute.

export default class AudioSystem {
  constructor(scene) {
    this.scene   = scene;
    this.ctx     = null;     // created lazily on first sound (needs a user gesture)
    this.master  = null;
    this.muted   = false;
    this.sfxGain = 0.32;
    this.musicGain = 0.10;
    this._musicEvent = null;
    this._musicStep  = 0;

    this._bind();
  }

  // ── Lifecycle / context ────────────────────────────────────────────────────
  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this._startMusic();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  _bind() {
    const e = this.scene.events;
    this._handlers = {
      playerAttack:  d => this._swing(d?.kind),
      hitLanded:     d => this._impact(d),
      enemyThrow:    () => this._throw(),
      enemyDied:     () => this._death(),
      playerHealed:  () => this._heal(),
      playerDamaged: () => this._playerHurt(),
      grandSlam:     () => this._grandSlam(),
      waveLocked:    () => this._alarm(),
      perfectBlock:  () => this._perfectBlock(),
      blocked:       () => this._blocked(),
      playerSpecial: () => this._special(),
      bossSpawned:   () => this._bossRoar(),
      bossTelegraph: () => this._bossTelegraph(),
      bossDefeated:  () => this._bossDown(),
    };
    for (const [evt, fn] of Object.entries(this._handlers)) e.on(evt, fn);

    this._onMute = () => this.toggleMute();
    this.scene.input.keyboard.on('keydown-M', this._onMute);

    this.scene.events.once('shutdown', () => this.destroy());
    this.scene.events.once('destroy',  () => this.destroy());
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
  }

  // ── Low-level synth helpers ─────────────────────────────────────────────────
  _now() { return this.ctx.currentTime; }

  // A single oscillator note with an attack/release envelope and optional pitch glide.
  _tone({ freq, dur = 0.15, type = 'sine', gain = 0.3, attack = 0.005, glideTo = null, dest = null }) {
    if (!this._ensure()) return;
    const t = this._now();
    const osc = this.ctx.createOscillator();
    const g   = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, glideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest || this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // A burst of filtered white noise — the basis for impacts and swings.
  _noise({ dur = 0.12, gain = 0.3, type = 'lowpass', freq = 2000, q = 1, sweepTo = null }) {
    if (!this._ensure()) return;
    const t = this._now();
    const frames = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, t);
    filt.Q.value = q;
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // ── SFX ─────────────────────────────────────────────────────────────────────
  _swing(kind = 'light') {
    const heavy = kind === 'heavy';
    this._noise({
      dur: heavy ? 0.18 : 0.11, gain: this.sfxGain * (heavy ? 0.5 : 0.35),
      type: 'bandpass', freq: heavy ? 1100 : 1700, q: 1.5, sweepTo: heavy ? 500 : 800,
    });
  }

  _impact({ type = 'light', air = false } = {}) {
    const heavy = type === 'heavy';
    // Low thump
    this._tone({ freq: heavy ? 90 : 130, glideTo: heavy ? 45 : 70,
      dur: heavy ? 0.18 : 0.11, type: 'sine', gain: this.sfxGain * (heavy ? 0.85 : 0.55) });
    // Crack / click transient
    this._noise({ dur: heavy ? 0.10 : 0.06, gain: this.sfxGain * (heavy ? 0.6 : 0.4),
      type: 'lowpass', freq: heavy ? 3200 : 4200 });
    if (air) this._tone({ freq: 520, glideTo: 880, dur: 0.08, type: 'square', gain: this.sfxGain * 0.25 });
  }

  _throw() {
    this._noise({ dur: 0.16, gain: this.sfxGain * 0.3, type: 'bandpass', freq: 600, q: 2, sweepTo: 2400 });
  }

  _death() {
    this._tone({ freq: 320, glideTo: 70, dur: 0.35, type: 'square', gain: this.sfxGain * 0.4 });
    this._noise({ dur: 0.25, gain: this.sfxGain * 0.35, type: 'lowpass', freq: 1800, sweepTo: 200 });
  }

  _heal() {
    this._tone({ freq: 660, dur: 0.12, type: 'sine', gain: this.sfxGain * 0.4 });
    this._tone({ freq: 990, dur: 0.18, type: 'sine', gain: this.sfxGain * 0.4 });
  }

  _playerHurt() {
    this._tone({ freq: 200, glideTo: 110, dur: 0.18, type: 'sawtooth', gain: this.sfxGain * 0.5 });
    this._noise({ dur: 0.10, gain: this.sfxGain * 0.4, type: 'lowpass', freq: 2600 });
  }

  _grandSlam() {
    // Rising noise sweep + a fat power chord + sub boom
    this._noise({ dur: 0.5, gain: this.sfxGain * 0.5, type: 'bandpass', freq: 300, q: 0.7, sweepTo: 5000 });
    [110, 165, 220].forEach((f, i) =>
      this._tone({ freq: f, dur: 0.7, type: 'sawtooth', gain: this.sfxGain * 0.3, attack: 0.02 }));
    this._tone({ freq: 70, glideTo: 40, dur: 0.8, type: 'sine', gain: this.sfxGain * 0.8 });
  }

  _alarm() {
    this._tone({ freq: 740, dur: 0.12, type: 'square', gain: this.sfxGain * 0.3 });
    setTimeout(() => this._tone({ freq: 560, dur: 0.16, type: 'square', gain: this.sfxGain * 0.3 }), 150);
  }

  _perfectBlock() {
    // Bright ascending "ting" — the parry reward
    this._tone({ freq: 880,  dur: 0.10, type: 'triangle', gain: this.sfxGain * 0.5 });
    this._tone({ freq: 1320, dur: 0.18, type: 'triangle', gain: this.sfxGain * 0.45 });
    this._noise({ dur: 0.06, gain: this.sfxGain * 0.25, type: 'highpass', freq: 4000 });
  }

  _blocked() {
    // Dull guard clank
    this._noise({ dur: 0.08, gain: this.sfxGain * 0.4, type: 'bandpass', freq: 900, q: 3 });
    this._tone({ freq: 160, glideTo: 120, dur: 0.08, type: 'square', gain: this.sfxGain * 0.3 });
  }

  _special() {
    this._noise({ dur: 0.3, gain: this.sfxGain * 0.4, type: 'bandpass', freq: 500, q: 0.8, sweepTo: 3500 });
    [146.8, 220, 293.6].forEach(f =>
      this._tone({ freq: f, dur: 0.4, type: 'sawtooth', gain: this.sfxGain * 0.25, attack: 0.01 }));
  }

  _bossRoar() {
    this._tone({ freq: 90, glideTo: 55, dur: 0.7, type: 'sawtooth', gain: this.sfxGain * 0.6, attack: 0.04 });
    this._noise({ dur: 0.6, gain: this.sfxGain * 0.4, type: 'lowpass', freq: 700, sweepTo: 200 });
  }

  _bossTelegraph() {
    // Rising warning whine before the charge
    this._tone({ freq: 300, glideTo: 900, dur: 0.5, type: 'square', gain: this.sfxGain * 0.3 });
  }

  _bossDown() {
    this._noise({ dur: 0.7, gain: this.sfxGain * 0.5, type: 'lowpass', freq: 2000, sweepTo: 120 });
    this._tone({ freq: 220, glideTo: 50, dur: 0.9, type: 'sawtooth', gain: this.sfxGain * 0.6, attack: 0.02 });
    this._tone({ freq: 55, dur: 1.0, type: 'sine', gain: this.sfxGain * 0.7 });
  }

  // ── Music: a slow looping minor bass + pluck arpeggio bed ────────────────────
  _startMusic() {
    if (this._musicEvent) return;
    // A natural-minor flavoured 16-step loop. Bass notes (Hz) and arp notes (Hz).
    // Root ~ A. 0 = rest.
    this._bass = [55, 0, 0, 0, 73.42, 0, 0, 0, 65.41, 0, 0, 0, 49, 0, 0, 0];
    this._arp  = [220, 261.6, 329.6, 261.6, 293.6, 349.2, 440, 349.2,
                  261.6, 329.6, 392, 329.6, 196, 246.9, 293.6, 246.9];
    const stepMs = 200; // 75 BPM sixteenths-ish
    this._musicEvent = this.scene.time.addEvent({
      delay: stepMs, loop: true, callback: () => this._musicTick(),
    });
  }

  _musicTick() {
    if (!this.ctx || this.muted) { this._musicStep = (this._musicStep + 1) % 16; return; }
    const i = this._musicStep;
    const bus = this._musicBus();
    const b = this._bass[i];
    if (b) this._tone({ freq: b, dur: 0.42, type: 'triangle', gain: 0.9, attack: 0.01, dest: bus });
    const a = this._arp[i];
    if (a && i % 2 === 0) this._tone({ freq: a, dur: 0.18, type: 'square', gain: 0.28, attack: 0.005, dest: bus });
    this._musicStep = (this._musicStep + 1) % 16;
  }

  _musicBus() {
    if (!this._mBus) {
      this._mBus = this.ctx.createGain();
      this._mBus.gain.value = this.musicGain;
      this._mBus.connect(this.master);
    }
    return this._mBus;
  }

  // ── Teardown ─────────────────────────────────────────────────────────────────
  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    const e = this.scene.events;
    if (this._handlers) for (const [evt, fn] of Object.entries(this._handlers)) e.off(evt, fn);
    if (this._onMute) this.scene.input.keyboard.off('keydown-M', this._onMute);
    if (this._musicEvent) { this._musicEvent.remove(false); this._musicEvent = null; }
    if (this.ctx) { try { this.ctx.close(); } catch (_) {} this.ctx = null; }
  }
}
