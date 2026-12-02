// Audio graph, live look-ahead scheduler, and offline rendering for export.

import { INST, IDS } from './grooves.js';
import { loadKit } from './kits.js';

const SEND = { kick: 0.25, snare: 1, rim: 0.8, clap: 1, hat: 0.5, pedal: 0.4, hatOpen: 0.7, ride: 0.6, bell: 0.6, crash: 0.8, tom1: 1, tom2: 1, tom3: 1, cowbell: 0.7, tamb: 0.7, shaker: 0.6 };

function impulse(ctx, secs = 1.8, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * secs);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  const pre = Math.floor(ctx.sampleRate * 0.012);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      lp += ((Math.random() * 2 - 1) - lp) * (0.6 - 0.4 * (i / len));
      d[i] = lp * Math.pow(1 - i / len, decay);
    }
  }
  return b;
}

export function buildGraph(ctx, song, volume = 1) {
  const master = ctx.createGain(); master.gain.value = volume;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
  const reverb = ctx.createConvolver(); reverb.buffer = impulse(ctx);
  const wet = ctx.createGain();
  const dry = ctx.createGain();
  // a fast, hard limiter last, so loud, busy grooves never clip
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.08;
  reverb.connect(wet); wet.connect(comp); dry.connect(comp); comp.connect(master); master.connect(limiter); limiter.connect(ctx.destination);
  const strips = {};
  for (const id of IDS) {
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner(); pan.pan.value = INST[id].pan;
    const send = ctx.createGain(); send.gain.value = SEND[id];
    g.connect(pan); pan.connect(dry); pan.connect(send); send.connect(reverb);
    strips[id] = g;
  }
  const graph = {
    ctx, master, strips, openHat: null,
    setMix(s) {
      for (const id of IDS) strips[id].gain.value = s.mix?.[INST[id].group] ?? 1;
      wet.gain.value = s.room * 0.55;
      dry.gain.value = 1 - s.room * 0.2;
    },
  };
  graph.setMix(song);
  return graph;
}

// Play one sample. Returns the source so it can be cancelled.
export function hit(graph, kit, inst, vel, when) {
  const { ctx } = graph;
  const bufs = kit[inst];
  if (!bufs) return null;
  const src = ctx.createBufferSource();
  src.buffer = bufs[Math.floor(Math.random() * bufs.length)];
  src.playbackRate.value = 0.97 + vel * 0.03;
  const g = ctx.createGain();
  g.gain.value = Math.pow(vel, 1.5);
  src.connect(g); g.connect(graph.strips[inst]);
  src.start(when);
  // a closed or pedal hat (or a new open one) chokes a ringing open hat
  if ((inst === 'hat' || inst === 'pedal' || inst === 'hatOpen') && graph.openHat && when > graph.openHat.when) {
    graph.openHat.g.gain.setTargetAtTime(0, when, 0.018);
    graph.openHat = null;
  }
  if (inst === 'hatOpen') graph.openHat = { g, when };
  return src;
}

export async function renderOffline(song, tl, { sampleRate = 44100, tail = 2.5 } = {}) {
  const kit = await loadKit(song.kit);
  const len = Math.ceil((tl.dur + tail) * sampleRate);
  const ctx = new OfflineAudioContext(2, len, sampleRate);
  const graph = buildGraph(ctx, song, 0.95);
  for (const ev of tl.events) hit(graph, kit, ev.inst, ev.vel, ev.t + 0.01);
  return ctx.startRendering();
}

export class Engine {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.volume = 0.9;
    this.onEnd = null;
  }

  async init(song) {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.graph = buildGraph(this.ctx, song, this.volume);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume().catch(() => {});
    await this.setKit(song.kit);
  }

  async setKit(id) {
    this.kitId = id;
    const kit = await loadKit(id);
    if (this.kitId === id) this.kit = kit;
  }

  setMix(song) { this.graph?.setMix(song); }
  setVolume(v) { this.volume = v; if (this.graph) this.graph.master.gain.value = v; }

  trigger(inst, vel = 0.85) {
    if (!this.ctx || !this.kit) return;
    hit(this.graph, this.kit, inst, vel, this.ctx.currentTime + 0.005);
  }

  latency() { return (this.ctx?.outputLatency || 0) + (this.ctx?.baseLatency || 0); }

  // Local time within the timeline (negative during the count-in), or null when stopped.
  position() {
    if (!this.playing) return null;
    const t = this.ctx.currentTime - this.latency() - this.origin;
    if (this.loop && t >= 0) return t % this.tl.dur;
    return t;
  }

  play(tl, { loop, countIn, from = 0 }) {
    this.stop();
    this.tl = tl; this.loop = loop;
    this.playing = true;
    this.sources = [];
    const now = this.ctx.currentTime + 0.06;
    let lead = 0;
    if (countIn) {
      const clicks = tl.beats < 3 ? tl.beats * 3 : tl.beats;
      for (let k = 0; k < clicks; k++) hit(this.graph, this.kit, 'rim', k === 0 ? 1 : 0.7, now + (k * tl.barDur) / clicks);
      lead = tl.barDur;
    }
    this.origin = now + lead - from;
    this.idx = lowerBound(tl.events, from);
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }

  tick() {
    if (!this.playing) return;
    const { ctx, tl } = this;
    const now = ctx.currentTime;
    const horizon = now + (document.hidden ? 1.6 : 0.15);
    for (;;) {
      if (this.idx >= tl.events.length) {
        if (!this.loop) {
          if (now > this.origin + tl.dur + 0.05) { this.stop(); this.onEnd?.(); }
          return;
        }
        this.origin += tl.dur;
        this.idx = 0;
        if (!tl.events.length) return;
      }
      const ev = tl.events[this.idx];
      const at = this.origin + ev.t;
      if (at > horizon) break;
      if (at >= now - 0.01) {
        const src = hit(this.graph, this.kit, ev.inst, ev.vel, Math.max(at, now));
        if (src) this.sources.push({ src, at });
      }
      this.idx++;
    }
    if (this.sources.length > 200) this.sources = this.sources.filter((s) => s.at > now - 0.5);
  }

  // Swap in an edited timeline without stopping. `map(oldLocalTime) -> newLocalTime`.
  update(tl, loop, map = (t) => t) {
    if (!this.playing) return;
    const now = this.ctx.currentTime;
    const cut = now + 0.03;
    for (const s of this.sources) if (s.at > cut) { try { s.src.stop(); } catch {} }
    this.sources = this.sources.filter((s) => s.at <= cut);
    let local = cut - this.origin;
    if (this.loop && local >= 0 && this.tl.dur > 0) local %= this.tl.dur;
    let next = local < 0 ? local : map(local);
    this.tl = tl; this.loop = loop;
    if (loop && next >= tl.dur) next %= tl.dur || 1;
    this.origin = cut - next;
    this.idx = lowerBound(tl.events, Math.max(0, next));
    this.tick();
  }

  stop() {
    clearInterval(this.timer);
    if (this.playing && this.sources) {
      const now = this.ctx.currentTime;
      for (const s of this.sources) if (s.at > now) { try { s.src.stop(); } catch {} }
    }
    this.playing = false;
    this.sources = [];
  }
}

export function lowerBound(arr, t, key = 'idx') {
  let lo = 0, hi = arr.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].t < t) lo = m + 1; else hi = m; }
  return lo;
}
