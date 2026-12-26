// Smart background cut for the Studio mic (J 8:19pm ET 17 Dec "better on natural but we can hear background").
// The voice passes untouched; between words the sound drops by ~26 dB. It learns the room's noise level by itself:
// the floor = the quietest 15% of the last 4 seconds (the gaps between words), and the gate opens at floor + sens dB.
class AutoGate extends AudioWorkletProcessor {
  constructor() {
    super();
    this.floor = -60; this.sens = 10; this.hold = 0; this.open = false; this.g = 0.05;
    this.hist = new Float32Array(Math.round(4 * sampleRate / 128)); this.n = 0; this.i = 0; this.tick = 0;
    this.port.onmessage = e => { if (e.data && typeof e.data.sens === 'number') this.sens = e.data.sens; };
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp[0]) return true;
    const x = inp[0]; let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    const db = 10 * Math.log10(s / x.length + 1e-12);
    this.hist[this.i] = db; this.i = (this.i + 1) % this.hist.length; if (this.n < this.hist.length) this.n++;
    if (++this.tick >= 40 && this.n >= 20) { this.tick = 0; const a = Array.from(this.hist.subarray(0, this.n)).sort((p, q) => p - q); this.floor = Math.max(-90, Math.min(-28, a[Math.floor(a.length * 0.15)])); }
    if (db > this.floor + this.sens) { this.open = true; this.hold = Math.round(0.28 * sampleRate / x.length); }
    else if (this.hold > 0) this.hold--; else this.open = false;
    const target = this.open ? 1 : 0.05, k = this.open ? 1 - Math.exp(-1 / (0.003 * sampleRate)) : 1 - Math.exp(-1 / (0.09 * sampleRate));
    for (let c = 0; c < out.length; c++) {
      const src = inp[c] || inp[0], dst = out[c]; let g = this.g;
      for (let i = 0; i < dst.length; i++) { g += (target - g) * k; dst[i] = src[i] * g; }
      if (c === out.length - 1) this.g = g;
    }
    return true;
  }
}
registerProcessor('oneind-autogate', AutoGate);
