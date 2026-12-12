// Soft procedural WebAudio synthesizer tailored to a calm field-notebook aesthetic

class SoftNotebookAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.28;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(muted ? 0 : 0.28, this.ctx.currentTime);
    }
  }

  playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.08, gain = 0.16, jitter = 0.04 }) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime;
    const pitchScale = 1 + (Math.random() * 2 - 1) * jitter;
    const startF = Math.max(40, freq * pitchScale);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startF, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * pitchScale), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.master);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playPlace() {
    this.playTone({ freq: 310, endFreq: 420, type: 'triangle', duration: 0.055, gain: 0.14 });
  }

  playErase() {
    this.playTone({ freq: 280, endFreq: 170, type: 'sine', duration: 0.06, gain: 0.12 });
  }

  playNoInk() {
    this.playTone({ freq: 145, endFreq: 95, type: 'triangle', duration: 0.12, gain: 0.18, jitter: 0.01 });
  }

  playJump() {
    this.playTone({ freq: 240, endFreq: 460, type: 'sine', duration: 0.09, gain: 0.14 });
  }

  playSeed() {
    this.playTone({ freq: 523.25, endFreq: 659.25, type: 'sine', duration: 0.11, gain: 0.18, jitter: 0.02 });
    setTimeout(() => {
      this.playTone({ freq: 783.99, endFreq: 880, type: 'sine', duration: 0.14, gain: 0.16, jitter: 0.02 });
    }, 55);
  }

  playPlatformDraw() {
    this.playTone({ freq: 380, endFreq: 520, type: 'triangle', duration: 0.08, gain: 0.15 });
  }

  playRuleTrigger() {
    this.playTone({ freq: 440, endFreq: 554.37, type: 'triangle', duration: 0.14, gain: 0.15, jitter: 0.01 });
  }

  playHurt() {
    this.playTone({ freq: 170, endFreq: 75, type: 'sawtooth', duration: 0.18, gain: 0.2, jitter: 0.02 });
  }

  playWin() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => {
        this.playTone({ freq: n, type: 'sine', duration: 0.22, gain: 0.17, jitter: 0 });
      }, idx * 80);
    });
  }

  playLose() {
    const notes = [311.13, 277.18, 233.08];
    notes.forEach((n, idx) => {
      setTimeout(() => {
        this.playTone({ freq: n, type: 'triangle', duration: 0.24, gain: 0.16, jitter: 0 });
      }, idx * 110);
    });
  }
}

export const sound = new SoftNotebookAudio();
