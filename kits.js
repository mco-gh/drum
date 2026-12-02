// Drum kits, synthesized with Web Audio into short sample buffers (no sample files to
// download). Each instrument is rendered in a few slightly different "round robin"
// variants so repeated hits don't sound like a machine gun.

import { IDS } from './grooves.js';

export const KITS = {
  studio:  { name: 'Acoustic', emoji: '🥁' },
  rock:    { name: 'Rock',     emoji: '🔥' },
  brushes: { name: 'Brushes',  emoji: '🧹' },
  tr808:   { name: '808',      emoji: '📟' },
  lofi:    { name: 'Lo-fi',    emoji: '📼' },
};

const SR = 48000;
const VARIANTS = 3;
const LEN = { kick: 1.4, snare: 0.8, rim: 0.3, clap: 0.6, hat: 0.3, pedal: 0.25, hatOpen: 1.1, ride: 2.6, bell: 2.2, crash: 3.2, tom1: 1.2, tom2: 1.3, tom3: 1.5, cowbell: 0.6, tamb: 0.6, shaker: 0.35 };
const PEAK = { kick: 0.95, snare: 0.85, rim: 0.6, clap: 0.72, hat: 0.42, pedal: 0.32, hatOpen: 0.42, ride: 0.36, bell: 0.4, crash: 0.5, tom1: 0.78, tom2: 0.8, tom3: 0.85, cowbell: 0.42, tamb: 0.38, shaker: 0.34 };

const BASE = {
  kick: { f0: 125, f1: 52, sweep: 0.045, decay: 0.38, click: 0.55, drive: 0.25 },
  snare: { t1: 190, t2: 330, td: 0.08, tl: 0.55, nd: 0.22, nl: 0.8, hp: 1400 },
  rim: { f: 1750 },
  clap: { tail: 0.18 },
  hat: { k: 1.4, d: 0.05, noise: 0.8 },
  hatOpen: { k: 1.4, d: 0.5, noise: 0.8 },
  pedal: { k: 1.4, d: 0.035, noise: 0.6 },
  ride: { k: 2.1, d: 1.7, ping: 0.3 },
  bell: { d: 1.4 },
  crash: { k: 1.45, d: 2.3 },
  tom1: { f: 205, d: 0.45 }, tom2: { f: 150, d: 0.5 }, tom3: { f: 102, d: 0.62 },
  cowbell: {}, tamb: {}, shaker: { d: 0.09 },
};
const KIT_PARAMS = {
  studio: {},
  rock: {
    kick: { f0: 135, f1: 48, decay: 0.48, click: 0.85, drive: 0.6 },
    snare: { t1: 175, td: 0.1, nd: 0.3, nl: 0.95, tl: 0.7 },
    tom1: { f: 180, d: 0.65 }, tom2: { f: 132, d: 0.75 }, tom3: { f: 88, d: 0.9 },
    crash: { d: 2.8 },
  },
  brushes: {
    kick: { f0: 92, f1: 55, decay: 0.32, click: 0.12, drive: 0 },
    snare: { brush: true, tl: 0.12, nd: 0.34, nl: 0.7 },
    hat: { noise: 1, d: 0.06, k: 1.2 }, hatOpen: { noise: 1, d: 0.45 }, pedal: { noise: 0.9 },
    ride: { k: 1.9, d: 2.4, ping: 0.45 },
    tom1: { f: 190, d: 0.4 }, tom2: { f: 140, d: 0.45 }, tom3: { f: 98, d: 0.55 },
  },
  tr808: {
    kick: { f0: 210, f1: 50, sweep: 0.035, decay: 0.6, click: 0.18, drive: 0.6, punch: 0.3, body: 0.68 },
    snare: { t1: 238, t2: 476, td: 0.11, tl: 0.6, nd: 0.17, nl: 0.7, hp: 2000 },
    hat: { k: 1, noise: 0.08, d: 0.045 }, hatOpen: { k: 1, noise: 0.08, d: 0.4 }, pedal: { k: 1, noise: 0.05 },
    tom1: { f: 230, d: 0.8, pure: true }, tom2: { f: 165, d: 0.9, pure: true }, tom3: { f: 112, d: 1.0, pure: true },
    crash: { k: 1.2, d: 2 },
    _level: { kick: 1.6 }, // the 808 kick leads the mix
  },
  lofi: {
    kick: { f0: 110, f1: 50, decay: 0.42, click: 0.35, drive: 0.4 },
    snare: { t1: 200, nd: 0.2 },
    _crush: true,
  },
};

// ---- building blocks ----
function makeNoise(ctx) {
  const b = ctx.createBuffer(1, SR * 3, SR);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function noise(ctx, t, dur) {
  const s = ctx.createBufferSource();
  s.buffer = ctx._noise;
  s.start(t, Math.random() * 1.5, dur);
  return s;
}
function osc(ctx, type, f, t, dur) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t);
  o.start(t); o.stop(t + dur);
  return o;
}
function env(ctx, t, a, d, peak = 1) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(0, t + a, d / 5);
  return g;
}
function filt(ctx, type, f, Q = 0.7) {
  const n = ctx.createBiquadFilter();
  n.type = type; n.frequency.value = f; n.Q.value = Q;
  return n;
}
function shaper(ctx, amt) {
  const s = ctx.createWaveShaper();
  const k = 1 + amt * 8, c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) { const x = (i / 511.5) - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
  s.curve = c;
  return s;
}
function chain(...nodes) { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes.at(-1); }

function metallic(ctx, out, t, { k = 1, hp = 7000, bp = 10000, d = 0.05, a = 0.001, noise: nz = 0.3, metal = 1, len = 1 }) {
  const mix = ctx.createGain();
  for (const f of [205.3, 304.4, 369.6, 522.7, 540, 800]) {
    const g = ctx.createGain(); g.gain.value = metal / 6;
    chain(osc(ctx, 'square', f * k, t, len), g, mix);
  }
  const ng = ctx.createGain(); ng.gain.value = nz;
  chain(noise(ctx, t, len), ng, mix);
  chain(mix, filt(ctx, 'bandpass', bp, 0.6), filt(ctx, 'highpass', hp), env(ctx, t, a, d), out);
}

// ---- recipes ----
const R = {
  kick(ctx, out, t, p, j) {
    const o = osc(ctx, 'sine', p.f0 * j, t, p.decay * 2 + 0.1);
    o.frequency.exponentialRampToValueAtTime(p.f1 * j, t + p.sweep);
    if (p.body) {
      // saturate first, then a two-stage envelope: a loud hit that drops to the body
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.0015);
      g.gain.setTargetAtTime(p.body, t + 0.0015, 0.018);
      g.gain.setTargetAtTime(0, t + 0.07, (p.decay * j) / 5);
      chain(o, shaper(ctx, p.drive), g, out);
    } else {
      const nodes = [o, env(ctx, t, 0.0015, p.decay * j)];
      if (p.drive) nodes.push(shaper(ctx, p.drive));
      chain(...nodes, out);
    }
    chain(noise(ctx, t, 0.05), filt(ctx, 'highpass', 1600), env(ctx, t, 0.0005, 0.014, p.click), out);
    if (p.punch) {
      // a short, higher "knock" on the attack so the kick cuts through
      const k = osc(ctx, 'sine', p.f1 * 3.2 * j, t, 0.1);
      k.frequency.exponentialRampToValueAtTime(p.f1 * 1.6 * j, t + 0.03);
      chain(k, env(ctx, t, 0.001, 0.035, p.punch), out);
    }
  },
  snare(ctx, out, t, p, j) {
    const o = osc(ctx, 'triangle', p.t1 * 1.35 * j, t, 0.5);
    o.frequency.exponentialRampToValueAtTime(p.t1 * j, t + 0.025);
    chain(o, env(ctx, t, 0.001, p.td, p.tl), out);
    chain(osc(ctx, 'sine', p.t2 * j, t, 0.4), env(ctx, t, 0.001, p.td * 0.7, p.tl * 0.5), out);
    if (p.brush) {
      chain(noise(ctx, t, 0.8), filt(ctx, 'lowpass', 6500), filt(ctx, 'highpass', 600), env(ctx, t, 0.012, p.nd * j, p.nl), out);
      chain(noise(ctx, t, 0.8), filt(ctx, 'bandpass', 3000, 0.8), env(ctx, t, 0.05, 0.3, p.nl * 0.4), out);
    } else {
      chain(noise(ctx, t, 0.8), filt(ctx, 'highpass', p.hp), filt(ctx, 'peaking', 5000, 1), env(ctx, t, 0.001, p.nd * j, p.nl), out);
    }
  },
  rim(ctx, out, t, p, j) {
    chain(noise(ctx, t, 0.2), filt(ctx, 'bandpass', p.f * j, 6), env(ctx, t, 0.0005, 0.05, 1.4), out);
    chain(osc(ctx, 'triangle', 520 * j, t, 0.2), env(ctx, t, 0.0005, 0.035, 0.7), out);
    chain(osc(ctx, 'sine', 1250 * j, t, 0.1), env(ctx, t, 0.0005, 0.02, 0.4), out);
  },
  clap(ctx, out, t, p) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    for (let k = 0; k < 3; k++) { g.gain.setValueAtTime(1, t + k * 0.011); g.gain.setTargetAtTime(0.05, t + k * 0.011 + 0.0005, 0.003); }
    g.gain.setValueAtTime(1, t + 0.033); g.gain.setTargetAtTime(0, t + 0.033, p.tail / 5);
    chain(noise(ctx, t, 0.6), filt(ctx, 'bandpass', 1150, 1.4), filt(ctx, 'highpass', 700), g, out);
  },
  hat(ctx, out, t, p, j) { metallic(ctx, out, t, { k: p.k * j, d: p.d * j, noise: p.noise, len: 0.3 }); },
  hatOpen(ctx, out, t, p, j) { metallic(ctx, out, t, { k: p.k * j, d: p.d * j, noise: p.noise, a: 0.002, len: 1.1 }); },
  pedal(ctx, out, t, p, j) {
    metallic(ctx, out, t, { k: p.k * j, d: p.d, noise: p.noise, hp: 6000, len: 0.25 });
    chain(noise(ctx, t, 0.1), filt(ctx, 'bandpass', 1200, 1.5), env(ctx, t, 0.001, 0.02, 0.5), out);
  },
  ride(ctx, out, t, p, j) {
    metallic(ctx, out, t, { k: p.k * j, hp: 3000, bp: 6000, d: p.d * j, noise: 0.25, metal: 0.9, len: 2.6 });
    for (const [f, lvl] of [[2950, 1], [4300, 0.6]]) chain(osc(ctx, 'sine', f * j, t, 2), env(ctx, t, 0.001, 0.9, p.ping * lvl * 0.3), out);
  },
  bell(ctx, out, t, p, j) {
    [[785, 1], [1180, 0.7], [1740, 0.6], [2510, 0.4], [3300, 0.25]].forEach(([f, l]) => chain(osc(ctx, 'sine', f * j, t, 2.2), env(ctx, t, 0.001, p.d * (1.2 - l * 0.3), l * 0.3), out));
    metallic(ctx, out, t, { k: 2, hp: 3000, d: 0.3, noise: 0.2, len: 0.5 });
  },
  crash(ctx, out, t, p, j) {
    metallic(ctx, out, t, { k: p.k * j, hp: 4200, bp: 8000, d: p.d * j, a: 0.002, noise: 1, len: 3.2 });
    chain(noise(ctx, t, 3), filt(ctx, 'highpass', 3200), env(ctx, t, 0.001, p.d * 0.6, 0.5), out);
  },
  tom(ctx, out, t, p, j) {
    const o = osc(ctx, 'sine', p.f * 1.55 * j, t, p.d * 2.2);
    o.frequency.exponentialRampToValueAtTime(p.f * j, t + 0.07);
    chain(o, env(ctx, t, 0.001, p.d * j), out);
    if (!p.pure) {
      chain(osc(ctx, 'triangle', p.f * 1.5 * j, t, 0.3), env(ctx, t, 0.001, 0.08, 0.2), out);
      chain(noise(ctx, t, 0.1), filt(ctx, 'lowpass', 1800), env(ctx, t, 0.0005, 0.04, 0.3), out);
    }
  },
  cowbell(ctx, out, t, p, j) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.001);
    g.gain.setTargetAtTime(0.25, t + 0.001, 0.012); g.gain.setTargetAtTime(0, t + 0.05, 0.08);
    const mix = ctx.createGain();
    chain(osc(ctx, 'square', 562 * j, t, 0.6), mix); chain(osc(ctx, 'square', 845 * j, t, 0.6), mix);
    chain(mix, filt(ctx, 'bandpass', 1400, 1.2), g, out);
  },
  tamb(ctx, out, t, p, j) { metallic(ctx, out, t, { k: 2.5 * j, hp: 7000, bp: 11000, d: 0.22, noise: 0.9, a: 0.003, len: 0.6 }); },
  shaker(ctx, out, t, p, j) { chain(noise(ctx, t, 0.35), filt(ctx, 'bandpass', 5500 * j, 1), filt(ctx, 'highpass', 3000), env(ctx, t, 0.014, p.d * j), out); },
};
R.tom1 = R.tom2 = R.tom3 = R.tom;

function crush(data) {
  let hold = 0, lp = 0;
  for (let i = 0; i < data.length; i++) {
    if (i % 3 === 0) hold = Math.round(Math.tanh(data[i] * 1.3) * 64) / 64;
    lp += (hold - lp) * 0.45;
    data[i] = lp;
  }
}

const cache = new Map();
// Returns { [inst]: AudioBuffer[] }.
export function loadKit(id) {
  if (!KITS[id]) id = 'studio';
  if (!cache.has(id)) cache.set(id, render(id));
  return cache.get(id);
}

async function render(id) {
  const kp = KIT_PARAMS[id];
  const slots = [];
  let at = 0;
  for (const inst of IDS) for (let v = 0; v < VARIANTS; v++) { slots.push({ inst, v, at }); at += LEN[inst]; }
  const ctx = new OfflineAudioContext(1, Math.ceil(at * SR), SR);
  ctx._noise = makeNoise(ctx);
  for (const s of slots) {
    const p = { ...BASE[s.inst], ...(kp[s.inst] ?? {}) };
    const j = s.v === 0 ? 1 : 1 + (Math.random() - 0.5) * 0.035;
    R[s.inst](ctx, ctx.destination, s.at + 0.0005, p, j);
  }
  const all = await ctx.startRendering();
  const data = all.getChannelData(0);
  const out = {};
  for (const inst of IDS) {
    const mine = slots.filter((s) => s.inst === inst);
    const bufs = mine.map((s) => {
      const len = Math.ceil(LEN[inst] * SR);
      const b = new AudioBuffer({ length: len, sampleRate: SR, numberOfChannels: 1 });
      const d = data.slice(Math.round(s.at * SR), Math.round(s.at * SR) + len);
      if (kp._crush) crush(d);
      // short fade-out so a slot never ends in a click
      const fade = Math.min(len, 480);
      for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
      b.copyToChannel(d, 0);
      return b;
    });
    let peak = 0;
    for (const v of bufs[0].getChannelData(0)) peak = Math.max(peak, Math.abs(v));
    const gain = (peak > 0 ? PEAK[inst] / peak : 1) * (kp._level?.[inst] ?? 1);
    for (const b of bufs) { const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] *= gain; }
    out[inst] = bufs;
  }
  return out;
}
