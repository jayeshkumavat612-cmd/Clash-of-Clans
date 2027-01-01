// Procedural Web Audio API Sound & Medieval Fantasy Music Engine
// Zero external audio files required — works offline, instant load, crisp SFX.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
    this.musicEnabled = true;
    this.musicTimer = null;
    this.musicStep = 0;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.isBattleMusic = false;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.8;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundEnabled ? 0.65 : 0;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.16 : 0;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSettings({ soundEnabled, musicEnabled }) {
    if (typeof soundEnabled === 'boolean') {
      this.soundEnabled = soundEnabled;
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(soundEnabled ? 0.65 : 0, this.ctx.currentTime, 0.03);
      }
    }
    if (typeof musicEnabled === 'boolean') {
      this.musicEnabled = musicEnabled;
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(musicEnabled ? 0.16 : 0, this.ctx.currentTime, 0.05);
      }
      if (musicEnabled) this.startMusic();
      else this.stopMusic();
    }
  }

  setBattleMode(isBattle) {
    this.isBattleMusic = Boolean(isBattle);
  }

  unlock() {
    this.ensureContext();
    if (this.musicEnabled && !this.musicTimer) this.startMusic();
  }

  startMusic() {
    if (this.musicTimer) return;
    const villageNotes = [261.6, 329.6, 392.0, 440.0, 392.0, 329.6, 293.7, 392.0, 261.6, 329.6, 523.3, 440.0, 392.0, 349.2, 329.6, 293.7];
    const villageBass = [130.8, 130.8, 174.6, 174.6, 196.0, 196.0, 130.8, 146.8];
    const battleNotes = [220.0, 261.6, 329.6, 293.7, 220.0, 329.6, 349.2, 329.6, 196.0, 246.9, 293.7, 261.6, 220.0, 261.6, 329.6, 440.0];
    const battleBass = [110.0, 110.0, 87.3, 87.3, 98.0, 98.0, 110.0, 110.0];

    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const notes = this.isBattleMusic ? battleNotes : villageNotes;
      const bass = this.isBattleMusic ? battleBass : villageBass;
      const n = notes[this.musicStep % notes.length];

      // Plucked lute melody
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.isBattleMusic ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(n, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.isBattleMusic ? 900 : 1200, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.isBattleMusic ? 0.14 : 0.18, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.45);

      // Soft bass drone every 2 beats
      if (this.musicStep % 2 === 0) {
        const bFreq = bass[Math.floor(this.musicStep / 2) % bass.length];
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.22, now + 0.06);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        bOsc.connect(bGain);
        bGain.connect(this.musicGain);
        bOsc.start(now);
        bOsc.stop(now + 0.9);
      }

      this.musicStep += 1;
    }, 460);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playTone(freq, endFreq, duration, type = 'triangle', volume = 0.25, delay = 0) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playNoise(duration, filterFreq = 800, volume = 0.2, delay = 0) {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const bufSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  click() {
    this.playTone(540, 380, 0.06, 'triangle', 0.2);
  }

  coin() {
    this.playTone(987, 1318, 0.09, 'sine', 0.22, 0);
    this.playTone(1318, 1760, 0.14, 'sine', 0.2, 0.06);
  }

  elixir() {
    this.playTone(580, 880, 0.11, 'sine', 0.2, 0);
    this.playTone(880, 1180, 0.15, 'triangle', 0.18, 0.07);
  }

  build() {
    this.playTone(160, 90, 0.09, 'square', 0.12, 0);
    this.playNoise(0.08, 900, 0.15, 0.01);
    this.playTone(220, 140, 0.09, 'square', 0.1, 0.11);
  }

  upgradeDone() {
    this.playTone(523.3, 523.3, 0.12, 'triangle', 0.22, 0);
    this.playTone(659.3, 659.3, 0.12, 'triangle', 0.22, 0.09);
    this.playTone(784.0, 784.0, 0.14, 'triangle', 0.22, 0.18);
    this.playTone(1046.5, 1046.5, 0.28, 'sine', 0.24, 0.27);
  }

  deploy() {
    this.playTone(300, 440, 0.07, 'triangle', 0.16);
  }

  sword() {
    this.playNoise(0.07, 2200, 0.12);
    this.playTone(420, 180, 0.06, 'sawtooth', 0.06);
  }

  arrow() {
    this.playTone(900, 320, 0.07, 'sine', 0.09);
  }

  cannon() {
    this.playNoise(0.2, 420, 0.22);
    this.playTone(130, 42, 0.2, 'triangle', 0.22);
  }

  magic() {
    this.playTone(620, 1240, 0.12, 'sine', 0.11);
    this.playTone(920, 480, 0.1, 'triangle', 0.08, 0.04);
  }

  fire() {
    this.playNoise(0.18, 650, 0.16);
    this.playTone(180, 90, 0.14, 'sawtooth', 0.08);
  }

  heal() {
    this.playTone(523, 784, 0.2, 'sine', 0.12);
    this.playTone(659, 987, 0.22, 'sine', 0.1, 0.05);
  }

  explosion() {
    this.playNoise(0.32, 340, 0.3);
    this.playTone(110, 32, 0.28, 'sawtooth', 0.2);
  }

  spell() {
    this.playTone(440, 880, 0.25, 'sine', 0.22);
    this.playTone(660, 1320, 0.25, 'triangle', 0.16, 0.06);
  }

  lightning() {
    this.playNoise(0.38, 1800, 0.26);
    this.playTone(260, 60, 0.25, 'sawtooth', 0.18);
  }

  victory() {
    const seq = [523.3, 659.3, 784.0, 1046.5, 987.8, 1046.5];
    seq.forEach((f, idx) => {
      this.playTone(f, f, idx === seq.length - 1 ? 0.55 : 0.16, 'triangle', 0.24, idx * 0.13);
    });
  }

  defeat() {
    const seq = [392.0, 349.2, 311.1, 261.6];
    seq.forEach((f, idx) => {
      this.playTone(f, f * 0.94, idx === seq.length - 1 ? 0.55 : 0.2, 'sawtooth', 0.14, idx * 0.18);
    });
  }

  error() {
    this.playTone(220, 160, 0.14, 'square', 0.14);
  }
}

export const soundEngine = new SoundEngine();
