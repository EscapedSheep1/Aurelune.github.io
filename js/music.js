/**
 * Original whimsical ambient score for Aurelune (Web Audio).
 * Create/resume the AudioContext inside a user gesture for browser autoplay rules.
 */
export class AmbientMusic {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.playing = false;
    this._timers = [];
    this._pad = [];
  }

  /** Call synchronously from a click/pointer handler. */
  unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!this.ctx) this.ctx = new Ctx();
    if (this.ctx.state === "suspended") {
      // Kick resume without awaiting so it stays in the gesture stack
      this.ctx.resume();
    }
    return true;
  }

  async start() {
    if (this.playing) return true;
    if (!this.unlock()) return false;

    // Wait briefly if resume is still pending
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch (err) {
        console.warn("Aurelune music: AudioContext resume failed", err);
        return false;
      }
    }
    if (this.ctx.state !== "running") {
      console.warn("Aurelune music: AudioContext is", this.ctx.state);
      return false;
    }

    this._disposeGraph();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    const now = this.ctx.currentTime;
    this.master.gain.linearRampToValueAtTime(0.55, now + 1.2);

    this._startPad();
    this._startShimmer();
    this._scheduleChimes();
    this.playing = true;
    return true;
  }

  async toggle() {
    if (this.playing) {
      this.stop();
      return false;
    }
    return this.start();
  }

  stop() {
    if (!this.playing && !this.master) return;
    this.playing = false;
    for (const t of this._timers) clearTimeout(t);
    this._timers = [];

    const ctx = this.ctx;
    const master = this.master;
    const pad = this._pad.slice();
    this.master = null;
    this._pad = [];

    if (ctx && master) {
      const now = ctx.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(master.gain.value, 0.001), now);
        master.gain.linearRampToValueAtTime(0, now + 0.4);
      } catch {
        /* ignore */
      }
      setTimeout(() => {
        for (const n of pad) {
          try {
            n.stop?.();
          } catch {
            /* ignore */
          }
          try {
            n.disconnect?.();
          } catch {
            /* ignore */
          }
        }
        try {
          master.disconnect();
        } catch {
          /* ignore */
        }
        try {
          ctx.suspend?.();
        } catch {
          /* ignore */
        }
      }, 450);
    } else if (this.ctx?.state === "running") {
      this.ctx.suspend().catch(() => {});
    }
  }

  _disposeGraph() {
    for (const t of this._timers) clearTimeout(t);
    this._timers = [];
    for (const n of this._pad) {
      try {
        n.stop?.();
      } catch {
        /* ignore */
      }
      try {
        n.disconnect?.();
      } catch {
        /* ignore */
      }
    }
    this._pad = [];
    if (this.master) {
      try {
        this.master.disconnect();
      } catch {
        /* ignore */
      }
      this.master = null;
    }
  }

  _startPad() {
    const ctx = this.ctx;
    // Audible warm drone (A – E – A – C#)
    const voices = [
      { f: 110, g: 0.2 },
      { f: 164.81, g: 0.16 },
      { f: 220, g: 0.14 },
      { f: 277.18, g: 0.08 },
    ];
    for (const v of voices) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sine";
      osc.frequency.value = v.f;
      filter.type = "lowpass";
      filter.frequency.value = 900;
      gain.gain.value = v.g;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start();
      this._pad.push(osc, gain, filter);
    }
  }

  _startShimmer() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = 659.25;
    lfo.type = "sine";
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 22;
    gain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    lfo.start();
    this._pad.push(osc, lfo, lfoGain, gain);
  }

  _scheduleChimes() {
    const scale = [440, 495, 554.37, 659.25, 740.0, 880, 990];
    const loop = () => {
      if (!this.playing || !this.ctx || !this.master) return;
      const count = 2 + Math.floor(Math.random() * 4);
      let t = this.ctx.currentTime + 0.02;
      for (let i = 0; i < count; i++) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        this._chime(f, t, 0.1 + Math.random() * 0.08);
        t += 0.22 + Math.random() * 0.4;
      }
      this._timers.push(setTimeout(loop, 2800 + Math.random() * 2200));
    };
    this._timers.push(setTimeout(loop, 400));
  }

  _chime(freq, when, amp) {
    if (!this.master) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, when);
    filter.type = "lowpass";
    filter.frequency.value = 3200;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(amp, when + 0.03);
    gain.gain.linearRampToValueAtTime(0.0001, when + 1.4);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(when);
    osc.stop(when + 1.6);
  }
}
