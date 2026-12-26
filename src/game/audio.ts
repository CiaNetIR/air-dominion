/** Procedural Web Audio bus. No samples, so the soundtrack is original and unlocked on gesture. */

export class AudioBus {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private warnGain: GainNode | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private warnOsc: OscillatorNode | null = null;
  volume = 0.8;
  muted = false;

  unlock() {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AC({ latencyHint: "interactive" });
      const master = this.ctx.createGain();
      const engine = this.ctx.createGain();
      const wind = this.ctx.createGain();
      const sfx = this.ctx.createGain();
      const warn = this.ctx.createGain();
      engine.connect(master);
      wind.connect(master);
      sfx.connect(master);
      warn.connect(master);
      master.connect(this.ctx.destination);
      this.master = master;
      this.engineGain = engine;
      this.windGain = wind;
      this.warnGain = warn;
      this.sfx = sfx;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 140;
      filter.Q.value = 0.7;
      filter.connect(engine);
      this.filter = filter;

      const a = this.ctx.createOscillator();
      a.type = "sawtooth";
      a.frequency.value = 55;
      const b = this.ctx.createOscillator();
      b.type = "square";
      b.frequency.value = 82;
      const mix = this.ctx.createGain();
      mix.gain.value = 0.35;
      a.connect(filter);
      b.connect(mix);
      mix.connect(filter);
      a.start();
      b.start();
      this.oscA = a;
      this.oscB = b;

      const noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = "highpass";
      windFilter.frequency.value = 400;
      windSrc.connect(windFilter);
      windFilter.connect(wind);
      windSrc.start();

      const warnOsc = this.ctx.createOscillator();
      warnOsc.type = "square";
      warnOsc.frequency.value = 640;
      warnOsc.connect(warn);
      warnOsc.start();
      this.warnOsc = warnOsc;
      warn.gain.value = 0;
      engine.gain.value = 0;
      wind.gain.value = 0;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.applyVolume();
  }

  private sfx: GainNode | null = null;

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    this.applyVolume();
  }

  private applyVolume() {
    if (!this.master || !this.ctx) return;
    const g = this.muted ? 0 : this.volume * this.volume;
    this.master.gain.setTargetAtTime(g, this.ctx.currentTime, 0.03);
  }

  update(rpm: number, speed: number, ab: number, warn: boolean) {
    if (!this.ctx || !this.oscA || !this.oscB || !this.filter || !this.engineGain || !this.windGain || !this.warnGain) return;
    const t = this.ctx.currentTime;
    const freq = 48 + rpm * 90 + ab * 40;
    this.oscA.frequency.setTargetAtTime(freq, t, 0.05);
    this.oscB.frequency.setTargetAtTime(freq * 1.5, t, 0.05);
    this.filter.frequency.setTargetAtTime(120 + rpm * 380 + ab * 500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.04 + rpm * 0.22 + ab * 0.12, t, 0.05);
    this.windGain.gain.setTargetAtTime(Math.min(0.18, (speed / 280) * 0.18), t, 0.08);
    this.warnGain.gain.setTargetAtTime(warn ? 0.04 : 0, t, 0.03);
    if (this.warnOsc) {
      this.warnOsc.frequency.setTargetAtTime(warn ? 720 : 200, t, 0.05);
    }
  }

  blip(kind: "gun" | "missile" | "explosion" | "click", intensity = 1) {
    if (!this.ctx || !this.sfx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfx);
    const stopAt =
      kind === "gun" ? 0.1 : kind === "missile" ? 0.52 : kind === "explosion" ? 0.72 : 0.07;
    if (kind === "gun") {
      osc.type = "square";
      osc.frequency.setValueAtTime(180 + Math.random() * 40, t);
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.08);
      gain.gain.setValueAtTime(0.18 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    } else if (kind === "missile") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.45);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    } else if (kind === "explosion") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(90, t);
      osc.frequency.exponentialRampToValueAtTime(30, t + 0.6);
      gain.gain.setValueAtTime(0.35 * intensity, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    } else {
      osc.type = "square";
      osc.frequency.setValueAtTime(520, t);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    }
    osc.start(t);
    osc.stop(t + stopAt);
  }
}
