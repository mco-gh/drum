// Drum instruments, musical styles, and the groove + fill generator.
// A pattern is { spb, bars, rows: { [inst]: number[] } } where each value is
// 0 (off), 1 (ghost), 2 (normal) or 3 (accent), one per step.

export const INSTRUMENTS = [
  { id: 'crash',   name: 'Crash',         color: '#ff8a00', midi: 49, group: 'cymbals', pan: -0.35 },
  { id: 'ride',    name: 'Ride',          color: '#9b5de5', midi: 51, group: 'cymbals', pan: 0.35 },
  { id: 'bell',    name: 'Ride bell',     color: '#c77dff', midi: 53, group: 'cymbals', pan: 0.35 },
  { id: 'hatOpen', name: 'Open hi-hat',   color: '#00c2a8', midi: 46, group: 'hats',    pan: -0.22 },
  { id: 'hat',     name: 'Hi-hat',        color: '#00a6fb', midi: 42, group: 'hats',    pan: -0.22 },
  { id: 'pedal',   name: 'Pedal hi-hat',  color: '#4f7cff', midi: 44, group: 'hats',    pan: -0.22 },
  { id: 'tamb',    name: 'Tambourine',    color: '#f15bb5', midi: 54, group: 'perc',    pan: 0.28 },
  { id: 'shaker',  name: 'Shaker',        color: '#e36bae', midi: 70, group: 'perc',    pan: -0.28 },
  { id: 'cowbell', name: 'Cowbell',       color: '#c9a227', midi: 56, group: 'perc',    pan: 0.2 },
  { id: 'clap',    name: 'Clap',          color: '#ff006e', midi: 39, group: 'snare',   pan: 0.05 },
  { id: 'tom1',    name: 'High tom',      color: '#52b788', midi: 50, group: 'toms',    pan: -0.18 },
  { id: 'tom2',    name: 'Mid tom',       color: '#2d9d6a', midi: 47, group: 'toms',    pan: 0.08 },
  { id: 'tom3',    name: 'Floor tom',     color: '#1b7a55', midi: 43, group: 'toms',    pan: 0.3 },
  { id: 'snare',   name: 'Snare',         color: '#ffb703', midi: 38, group: 'snare',   pan: 0 },
  { id: 'rim',     name: 'Cross-stick',   color: '#fb5607', midi: 37, group: 'snare',   pan: 0 },
  { id: 'kick',    name: 'Kick',          color: '#ef233c', midi: 36, group: 'kick',    pan: 0 },
];
export const INST = Object.fromEntries(INSTRUMENTS.map((i) => [i.id, i]));
export const IDS = INSTRUMENTS.map((i) => i.id);
export const MIX_GROUPS = [
  { id: 'kick', name: 'Kick' }, { id: 'snare', name: 'Snare & clap' }, { id: 'hats', name: 'Hi-hats' },
  { id: 'cymbals', name: 'Cymbals' }, { id: 'toms', name: 'Toms' }, { id: 'perc', name: 'Percussion' },
];

// Template rows: "." off, "g" ghost, "x" normal, "X" accent; "|" separates bar 1 from bar 2
// (one bar is repeated). A is the main groove, B the bigger chorus groove.
export const STYLES = {
  rock: {
    name: 'Rock', emoji: '🎸', blurb: 'Straight eighths, big backbeat', beats: 4, div: 4, bpm: 112,
    ghosts: 0.5, bridge: 'floor', fill: 'toms', drive: true,
    A: { hat: 'X.x.X.x.X.x.X.x.', snare: '....x.......x...', kick: 'x.......x.x.....|x.......x.x...x.' },
    B: { ride: 'X.x.X.x.X.x.X.x.', snare: '....X.......X...', kick: 'x.....x.x.x.....|x.....x.x.x...x.' },
  },
  pop: {
    name: 'Pop', emoji: '🎤', blurb: 'Bright sixteenths, steady and catchy', beats: 4, div: 4, bpm: 100,
    ghosts: 0.4, bridge: 'ride', fill: 'toms',
    A: { hat: 'XgxgXgxgXgxgXgxg', snare: '....x.......x...', kick: 'x......x..x.....|x......x..x...x.' },
    B: { hat: 'X.x.X.x.X.x.X...', hatOpen: '..............x.', snare: '....X.......X...', clap: '....x.......x...', kick: 'x.....x...x.....|x.....x...x...x.' },
  },
  funk: {
    name: 'Funk', emoji: '🕺', blurb: 'Busy hats, ghost notes, syncopated kick', beats: 4, div: 4, bpm: 98,
    ghosts: 1, bridge: 'ride', fill: 'snare',
    A: { hat: 'xgxgxgxgxgxgxg..', hatOpen: '..............x.', snare: '...gX..g.g..X..g', kick: 'x.x.......x..x..|x.x....x..x.....' },
    B: { hat: 'XgxgXgxgXgxgXg..', hatOpen: '..............x.', snare: '.g.gX..g.g.gX..g', kick: 'x.x...x...x..x..' },
  },
  shuffle: {
    name: 'Blues shuffle', emoji: '🎷', blurb: 'Swung triplet feel for twelve-bar blues', beats: 4, div: 3, bpm: 96,
    ghosts: 0.5, bridge: 'floor', fill: 'toms', sig: '4/4 shuffle',
    A: { hat: 'x.xx.xx.xx.x', snare: '...x.....x..', kick: 'x.....x.....|x.....x....x' },
    B: { ride: 'X.xX.xX.xX.x', snare: '...X.....X..', kick: 'x..x..x..x..' },
  },
  slowblues: {
    name: 'Slow blues', emoji: '🌙', blurb: '12/8 triplets for slow, soulful blues', beats: 4, div: 3, bpm: 56,
    ghosts: 0.4, bridge: 'ride', fill: 'toms', compound: true, sig: '12/8',
    A: { hat: 'xggxggxggxgg', snare: '...X.....X..', kick: 'x.....x.....|x.....x....x' },
    B: { ride: 'xxxxxxxxxxxx', snare: '...X.....X..', kick: 'x....xx.....|x....xx....x' },
  },
  country: {
    name: 'Country', emoji: '🤠', blurb: 'Two-step verse, train-beat chorus', beats: 4, div: 4, bpm: 116,
    ghosts: 0.3, bridge: 'ride', fill: 'snare',
    A: { hat: 'x.x.x.x.x.x.x.x.', rim: '....x.......x...', kick: 'x.......x.......' },
    B: { snare: 'ggggXgggggggXggg', pedal: '....x.......x...', kick: 'x.......x.......' },
  },
  folk: {
    name: 'Folk', emoji: '🪕', blurb: 'Gentle shaker and cross-stick for acoustic songs', beats: 4, div: 4, bpm: 96,
    ghosts: 0.2, bridge: 'floor', fill: 'soft',
    A: { shaker: 'xgxgxgxgxgxgxgxg', rim: '....x.......x...', kick: 'x.......x.......|x.......x.....x.' },
    B: { hat: 'x.x.x.x.x.x.x.x.', tamb: '....x.......x...', snare: '....x.......x...', kick: 'x.....x.x.......' },
  },
  reggae: {
    name: 'Reggae', emoji: '🌴', blurb: 'One drop verse, steppers chorus', beats: 4, div: 4, bpm: 74, swing: 30,
    ghosts: 0.3, bridge: 'bell', fill: 'toms',
    A: { hat: 'x.x.x.x.x.x.x.x.', rim: '........x.......', kick: '........x.......' },
    B: { hat: 'x.x.x.x.x.x.x.x.', snare: '........X.......', kick: 'x...x...x...x...' },
  },
  hiphop: {
    name: 'Boom bap', emoji: '🎧', blurb: 'Laid-back hip-hop with a lazy swing', beats: 4, div: 4, bpm: 88, swing: 55,
    ghosts: 0.4, bridge: 'ride', fill: 'snare',
    A: { hat: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', kick: 'x......x..x.....|x.x....x..x...x.' },
    B: { hat: 'x.x.x...x.x.x...', hatOpen: '......x.......x.', snare: '....X.......X...', clap: '....x.......x...', kick: 'x......xx.x.....|x.x....x..x..x..' },
  },
  bossa: {
    name: 'Bossa nova', emoji: '🍹', blurb: 'Brazilian clave on the rim', beats: 4, div: 2, bpm: 130,
    ghosts: 0, bridge: 'ride', fill: 'soft',
    A: { hat: 'xgxgxgxg', rim: 'x..x..x.|..x..x..', kick: 'x..xx..x' },
    B: { ride: 'xgxgxgxg', rim: 'x..x..x.|..x..x..', kick: 'x..xx..x' },
  },
  jazz: {
    name: 'Jazz swing', emoji: '🎩', blurb: 'Spang-a-lang ride with snare comping', beats: 4, div: 3, bpm: 150,
    ghosts: 1, bridge: 'none', fill: 'snare', comp: true, sig: '4/4 swing',
    A: { ride: 'x..x.xx..x.x', pedal: '...x.....x..', kick: 'g..g..g..g..' },
    B: { ride: 'X..x.xX..x.x', pedal: '...x.....x..', kick: 'g..g..g..g..', snare: '.....g.....g' },
  },
  motown: {
    name: 'Motown', emoji: '🎶', blurb: 'Snare on every beat, tambourine on top', beats: 4, div: 4, bpm: 120,
    ghosts: 0.3, bridge: 'ride', fill: 'snare',
    A: { hat: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', tamb: '....x.......x...', kick: 'x.....x.x.......' },
    B: { hat: 'x.x.x.x.x.x.x.x.', snare: 'x...X...x...X...', tamb: 'x.x.X.x.x.x.X.x.', kick: 'x.x...x.x.x.....' },
  },
  disco: {
    name: 'Disco', emoji: '🪩', blurb: 'Four on the floor with open hats', beats: 4, div: 4, bpm: 118,
    ghosts: 0.2, bridge: 'ride', fill: 'snare',
    A: { hat: 'x...x...x...x...', hatOpen: '..x...x...x...x.', snare: '....x.......x...', kick: 'x...x...x...x...' },
    B: { hat: 'xx..xx..xx..xx.x', hatOpen: '..x...x...x...x.', snare: '....x.......x...', clap: '....x.......x...', kick: 'x...x...x...x...' },
  },
  punk: {
    name: 'Punk', emoji: '⚡', blurb: 'Fast, loud, eighth-note drive', beats: 4, div: 4, bpm: 176,
    ghosts: 0, bridge: 'floor', fill: 'toms',
    A: { hat: 'x.x.x.x.x.x.x.x.', snare: '..x...x...x...x.', kick: 'x...x...x...x...' },
    B: { hatOpen: 'X.x.X.x.X.x.X.x.', snare: '....X.......X...', kick: 'x.x.x.x.x.x.x.x.' },
  },
  metal: {
    name: 'Metal', emoji: '🤘', blurb: 'Driving kick and double bass choruses', beats: 4, div: 4, bpm: 150,
    ghosts: 0, bridge: 'floor', fill: 'toms',
    A: { hat: 'x.x.x.x.x.x.x.x.', snare: '....X.......X...', kick: 'x.x.x.x.x.x.x.x.' },
    B: { ride: 'X.x.X.x.X.x.X.x.', snare: '....X.......X...', kick: 'xxxxxxxxxxxxxxxx' },
  },
  halftime: {
    name: 'Half-time', emoji: '🐢', blurb: 'Big, slow, heavy backbeat on 3', beats: 4, div: 4, bpm: 136,
    ghosts: 0.4, bridge: 'floor', fill: 'toms',
    A: { hat: 'x.x.x.x.x.x.x.x.', snare: '........X.......', kick: 'x......x.x......|x.....x...x.....' },
    B: { ride: 'X.x.X.x.X.x.X.x.', snare: '........X.......', kick: 'x.....x..x......' },
  },
  ballad: {
    name: '6/8 ballad', emoji: '🕯️', blurb: 'Rolling 6/8 for slow songs', beats: 2, div: 6, bpm: 52,
    ghosts: 0.3, bridge: 'floor', fill: 'toms', compound: true, sig: '6/8',
    A: { hat: 'x.x.x.x.x.x.', snare: '......x.....', kick: 'x.........x.|x.......x.x.' },
    B: { ride: 'X.x.x.X.x.x.', snare: '......X.....', kick: 'x...x.....x.' },
  },
  waltz: {
    name: 'Waltz', emoji: '💃', blurb: 'Oom-pah-pah in three', beats: 3, div: 4, bpm: 120,
    ghosts: 0.2, bridge: 'ride', fill: 'snare', sig: '3/4',
    A: { hat: 'x...x...x...', rim: '....x...x...', kick: 'x...........' },
    B: { ride: 'x.x.x.x.x.x.', snare: '....x...x...', kick: 'x...........|x.......x...' },
  },
};
for (const [id, s] of Object.entries(STYLES)) {
  s.id = id;
  s.spb = s.beats * s.div;
  s.swing ??= 0;
  s.sig ??= `${s.beats}/4`;
}

export const PARTS = [
  { id: 'A', name: 'Main groove' },
  { id: 'B', name: 'Big groove' },
  { id: 'C', name: 'Bridge groove' },
  { id: 'D', name: 'Sparse' },
  { id: 'rest', name: 'Silent' },
];

export const KINDS = {
  intro:     { name: 'Intro',      color: '#14b8d4', part: 'A', energy: 35, crash: false },
  verse:     { name: 'Verse',      color: '#4361ee', part: 'A', energy: 45, crash: true },
  pre:       { name: 'Pre-chorus', color: '#7c4dff', part: 'A', energy: 58, crash: false },
  chorus:    { name: 'Chorus',     color: '#f72585', part: 'B', energy: 72, crash: true },
  bridge:    { name: 'Bridge',     color: '#12a87a', part: 'C', energy: 55, crash: true },
  solo:      { name: 'Solo',       color: '#ff7a1a', part: 'B', energy: 80, crash: true },
  breakdown: { name: 'Breakdown',  color: '#7b8aa3', part: 'D', energy: 18, crash: false },
  outro:     { name: 'Outro',      color: '#e0a800', part: 'B', energy: 68, crash: true },
};

// ---------------------------------------------------------------------------
// Small helpers

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// A stable pseudo-random number in [0, 1) for a tuple of integers.
export function hash(...xs) {
  let h = 2166136261;
  for (const x of xs) { h ^= x | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const CH = { '.': 0, '-': 0, g: 1, x: 2, X: 3 };

export function emptyPattern(spb, bars) {
  return { spb, bars, rows: Object.fromEntries(IDS.map((id) => [id, new Array(spb * bars).fill(0)])) };
}
export function clonePattern(p) {
  return { spb: p.spb, bars: p.bars, rows: Object.fromEntries(Object.entries(p.rows).map(([k, v]) => [k, v.slice()])) };
}
// Compact storage: only rows with hits, as digit strings.
export function encodePattern(p) {
  const rows = {};
  for (const [k, v] of Object.entries(p.rows)) if (v.some(Boolean)) rows[k] = v.join('');
  return { spb: p.spb, bars: p.bars, rows };
}
export function decodePattern(o) {
  const p = emptyPattern(o.spb, o.bars);
  for (const [k, v] of Object.entries(o.rows ?? {})) {
    if (!p.rows[k] || typeof v !== 'string') continue;
    for (let i = 0; i < p.rows[k].length && i < v.length; i++) p.rows[k][i] = clamp(+v[i] || 0, 0, 3);
  }
  return p;
}

// Metric level of a step within its beat: 0 on the beat, 1 on the main subdivision
// (the "and", or the swung triplet), 2 on the finest subdivision.
export function level(step, div) {
  const p = step % div;
  if (p === 0) return 0;
  if (div === 2) return 1;
  if (div === 3) return p === 2 ? 1 : 2;
  if (div === 6) return p % 2 === 0 ? 1 : 2;
  return p === div / 2 ? 1 : 2;
}

function parseRow(str, spb) {
  const bars = str.split('|').map((b) => [...b.replace(/\s/g, '')].map((c) => CH[c] ?? 0));
  const one = (b) => Array.from({ length: spb }, (_, i) => b[i] ?? 0);
  return [...one(bars[0]), ...one(bars[1] ?? bars[0])];
}

const TIMEKEEPERS = ['hat', 'hatOpen', 'ride', 'bell', 'shaker', 'tamb', 'pedal'];

// ---------------------------------------------------------------------------
// Grooves: two bars of the style's pattern, shaped by energy and complexity.

export function makeGroove(styleId, part, energy, complexity, seed) {
  const S = STYLES[styleId];
  const { spb, div } = S;
  const p = emptyPattern(spb, 2);
  if (part === 'rest') return p;
  const tpl = part === 'B' || part === 'C' ? (S.B ?? S.A) : S.A;
  for (const [k, v] of Object.entries(tpl)) p.rows[k] = parseRow(v, spb);
  const R = p.rows;
  const r = rng(seed);
  const N = spb * 2;
  const lv = (i) => level(i % spb, div);
  const e = energy, c = complexity;

  // Bridge: move the timekeeping to another voice.
  if (part === 'C' && S.bridge !== 'none') {
    const src = R.hat.some(Boolean) ? 'hat' : R.ride.some(Boolean) ? 'ride' : R.hatOpen.some(Boolean) ? 'hatOpen' : R.shaker.some(Boolean) ? 'shaker' : null;
    const dest = S.bridge === 'floor' ? 'tom3' : S.bridge === 'bell' ? 'bell' : src === 'ride' ? 'tom3' : 'ride';
    if (src) {
      for (let i = 0; i < N; i++) {
        const v = R[src][i];
        if (v && !(dest === 'tom3' && lv(i) === 2) && !(dest === 'bell' && lv(i) > 0)) R[dest][i] = Math.max(R[dest][i], v);
      }
      for (const k of ['hat', 'hatOpen', 'shaker', src]) if (k !== dest) R[k].fill(0);
    }
  }

  // Sparse: kick on one, cross-stick backbeat, quarter-note time.
  if (part === 'D') {
    for (let i = 0; i < N; i++) {
      const beatStart = i % spb === 0;
      if (!beatStart) R.kick[i] = 0;
      const back = R.snare[i] || R.rim[i] || R.clap[i];
      R.rim[i] = back && lv(i) === 0 ? 2 : 0;
      R.snare[i] = 0; R.clap[i] = 0;
      for (const k of TIMEKEEPERS) R[k][i] = R[k][i] && lv(i) === 0 ? 2 : 0;
      R.hatOpen[i] = 0; R.tamb[i] = 0;
    }
    if (!R.rim.some(Boolean)) for (let i = 0; i < N; i++) if (i % spb === spb / 2 && S.beats % 2 === 0) R.rim[i] = 2;
  }

  // Energy: thin out when calm, push accents and drive when intense.
  if (e < 30) {
    for (let i = 0; i < N; i++) {
      for (const k of IDS) if (R[k][i] === 1 && !(S.comp && k === 'kick')) R[k][i] = 0;
      for (const k of TIMEKEEPERS) {
        if (R[k][i] && (lv(i) === 2 || (e < 14 && lv(i) === 1))) R[k][i] = 0;
        if (R[k][i] === 3) R[k][i] = 2;
      }
      if (lv(i) === 2 && S.div !== 3) R.kick[i] = 0;
      if (e < 20) { R.hatOpen[i] = 0; R.tamb[i] = 0; R.clap[i] = 0; }
      if (e < 22 && R.snare[i] && S.fill !== 'toms') { R.rim[i] = 2; R.snare[i] = 0; }
      if (R.snare[i] === 3) R.snare[i] = 2;
    }
    // keep the hat going even after thinning
    for (const k of ['hat', 'ride', 'shaker']) if (tpl[k] && !R[k].some(Boolean)) for (let i = 0; i < N; i += div) R[k][i] = 2;
  } else if (e > 65) {
    for (let i = 0; i < N; i++) {
      for (const k of ['hat', 'ride']) if (R[k][i] === 2 && lv(i) === 0) R[k][i] = 3;
      if (R.snare[i] === 2 && lv(i) === 0) R.snare[i] = 3;
    }
    if (e > 84 && S.drive && div === 4 && R.hat.some(Boolean)) {
      for (let i = 0; i < N; i++) if (!R.hat[i] && !R.hatOpen[i] && lv(i) === 2) R.hat[i] = 1;
    }
    if (e > 78 && S.drive && part !== 'D') {
      // push the kick: add an eighth before beat 3 of bar 2
      const j = spb + (S.beats >= 4 ? 2 * div - div / 2 : spb - div / 2);
      if (Number.isInteger(j) && !R.snare[j]) R.kick[j] = Math.max(R.kick[j], 2);
    }
  }

  if (part !== 'D') {
    // Complexity: ghost notes on the snare
    const ghostP = S.ghosts * (c / 100) * 0.45;
    if (c >= 20 && e >= 25 && ghostP > 0) {
      for (let i = 0; i < N; i++) {
        const l = lv(i);
        if ((l === 2 || (S.comp && l > 0)) && !R.snare[i] && !R.rim[i] && !R.kick[i] && r() < ghostP) {
          const prev = R.snare[(i + N - 1) % N], next = R.snare[(i + 1) % N];
          if (prev < 3 && next < 3 || S.ghosts >= 1) R.snare[i] = S.comp && r() < 0.35 ? 2 : 1;
        }
      }
    }
    if (c < 20) for (let i = 0; i < N; i++) if (R.snare[i] === 1) R.snare[i] = 0;

    // Complexity: kick syncopation, mostly in bar 2
    const kickAdds = (bar, prob) => {
      if (r() >= prob) return;
      const cands = [];
      for (let s = Math.floor(spb / 2); s < spb; s++) {
        const i = bar * spb + s;
        if (!R.kick[i] && !R.snare[i] && lv(i) > 0 && !R.kick[i - 1] && !R.kick[(i + 1) % N]) cands.push(i);
      }
      if (cands.length) R.kick[cands[Math.floor(r() * cands.length)]] = 2;
    };
    if (!S.comp && R.kick.some(Boolean)) {
      if (c > 30) kickAdds(1, (c - 30) / 70 * 0.9);
      if (c > 70) kickAdds(0, (c - 70) / 30 * 0.6);
    }

    // Complexity: an open-hat "bark" at the end of bar 2
    const j = 2 * spb - div / 2;
    if (c > 45 && e > 35 && Number.isInteger(j) && R.hat[j] && !R.hatOpen.some(Boolean) && r() < c / 100) {
      R.hat[j] = 0; R.hatOpen[j] = 2;
    }
  }
  return p;
}

// ---------------------------------------------------------------------------
// Fills: one bar that starts like the groove and ends with a fill.

export function makeFill(styleId, groove, barIndex, energy, complexity, seed, maxBeats = Infinity) {
  const S = STYLES[styleId];
  const { spb, div, beats } = S;
  const p = emptyPattern(spb, 1);
  for (const id of IDS) p.rows[id] = groove.rows[id].slice(barIndex * spb, barIndex * spb + spb);
  const R = p.rows;
  if (!Object.values(R).some((row) => row.some(Boolean))) return p; // silent part
  const r = rng(seed ^ 0x5bd1e995);
  const e = energy, c = complexity;

  // How many beats does the fill take?
  let len = e < 25 ? 0.5 : e < 50 ? 1 : e < 75 ? 2 : beats >= 4 ? 3 : 2;
  if (r() < c / 120) len += len < 1 ? 0.5 : 1;
  if (S.fill === 'soft') len = Math.min(len, 1);
  len = Math.min(len, beats >= 4 ? 4 : beats, maxBeats);
  if (div === 3 && len === 0.5) len = 1;
  const steps = Math.round(len * div);
  const start = spb - steps;

  for (let i = start; i < spb; i++) {
    for (const k of ['hat', 'hatOpen', 'ride', 'bell', 'snare', 'rim', 'clap', 'tom1', 'tom2', 'tom3', 'crash', 'shaker', 'tamb', 'pedal']) R[k][i] = 0;
    if (level(i, div) > 0 || e < 55) R.kick[i] = 0;
  }

  // Which notes get hit: straight eighths when calm, every step when busy.
  const dense = div === 3 || div === 2 || e > 62 || (e > 45 && c > 60);
  const notes = [];
  for (let i = start; i < spb; i++) if (dense || level(i, div) < 2) notes.push(i);

  let voices;
  if (S.fill === 'soft') voices = ['rim'];
  else if (S.fill === 'snare') voices = e > 60 && r() < 0.6 ? ['snare', 'snare', 'tom1', 'tom3'] : ['snare'];
  else {
    const shapes = [['snare', 'tom1', 'tom2', 'tom3'], ['snare', 'snare', 'tom2', 'tom3'], ['tom1', 'tom2', 'tom3', 'tom3'], ['snare', 'tom1', 'tom3']];
    voices = len < 1 ? ['snare'] : shapes[Math.floor(r() * shapes.length)];
  }
  if (S.fill === 'soft' && e > 40) voices = ['snare'];

  notes.forEach((i, n) => {
    const seg = Math.min(voices.length - 1, Math.floor((n / notes.length) * voices.length));
    const v = voices[seg];
    const t = n / Math.max(1, notes.length - 1);
    let vel = level(i, div) === 0 ? 3 : t > 0.6 ? 3 : 2;
    if (len < 1 && n === 0 && notes.length > 1) vel = 1;
    if (S.fill === 'soft') vel = level(i, div) === 0 ? 2 : 1;
    R[v][i] = vel;
    if (e > 55 && level(i, div) === 0 && S.fill !== 'soft') R.kick[i] = 2;
  });
  // Busy styles: double up the last note with a crash-less flam on the floor tom.
  if (e > 80 && S.fill === 'toms' && c > 50) R.kick[spb - 1] = 2;
  return p;
}

// ---------------------------------------------------------------------------
// Songs

export function sectionDefaults(kind) {
  const k = KINDS[kind] ?? KINDS.verse;
  return { kind, name: k.name, part: k.part, energy: k.energy, crash: k.crash, fill: true };
}

export const TEMPLATES = {
  song:  { name: 'Verse & chorus song', sections: [['intro', 4], ['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['bridge', 8], ['chorus', 8], ['outro', 4]] },
  short: { name: 'Short song',          sections: [['verse', 8], ['chorus', 8], ['verse', 8], ['chorus', 8], ['outro', 4]] },
  blues: { name: '12-bar blues',        sections: [['intro', 4], ['verse', 12, 'Verse 1'], ['verse', 12, 'Verse 2'], ['solo', 12], ['solo', 12], ['verse', 12, 'Verse 3'], ['outro', 2]], style: 'shuffle' },
  aaba:  { name: 'AABA (32 bars)',      sections: [['verse', 8, 'A'], ['verse', 8, 'A'], ['bridge', 8, 'B'], ['verse', 8, 'A']] },
  jam:   { name: 'Jam loop',            sections: [['verse', 4, 'Groove']] },
};

export function newSeed() { return (Math.random() * 2 ** 32) >>> 0; }
export function newId() { return Math.random().toString(36).slice(2, 10); }

export function makeSection(kind, bars = 8, name) {
  return { id: newId(), ...sectionDefaults(kind), ...(name ? { name } : {}), bars, seed: newSeed(), groove: null, fillPat: null };
}

export function newSong(templateId = 'song', base = {}) {
  const T = TEMPLATES[templateId] ?? TEMPLATES.song;
  const style = base.style ?? T.style ?? 'rock';
  const song = {
    v: 1, id: newId(), name: 'Untitled song', created: Date.now(), updated: Date.now(),
    style, bpm: STYLES[style].bpm, bpmSet: false, kit: 'studio',
    energy: 50, complexity: 40, swing: STYLES[style].swing, humanize: 35,
    ending: templateId !== 'jam', room: 0.25,
    mix: { kick: 1, snare: 1, hats: 1, cymbals: 1, toms: 1, perc: 1 },
    sections: T.sections.map(([kind, bars, name]) => makeSection(kind, bars, name)),
    ...base,
  };
  if (song.sections[0]) song.sections[0].crash = false;
  return song;
}

// Make anything loaded from storage or a link safe to use.
export function normalizeSong(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.sections)) return null;
  const d = newSong('song');
  const num = (v, lo, hi, def) => (Number.isFinite(+v) ? clamp(+v, lo, hi) : def);
  const s = {
    ...d,
    id: typeof o.id === 'string' ? o.id.slice(0, 20) : d.id,
    name: typeof o.name === 'string' ? o.name.slice(0, 80) : d.name,
    created: num(o.created, 0, 1e15, Date.now()), updated: num(o.updated, 0, 1e15, Date.now()),
    style: STYLES[o.style] ? o.style : 'rock',
    kit: typeof o.kit === 'string' ? o.kit : 'studio',
    bpm: Math.round(num(o.bpm, 30, 260, 110)), bpmSet: !!o.bpmSet,
    energy: num(o.energy, 0, 100, 50), complexity: num(o.complexity, 0, 100, 40),
    swing: num(o.swing, 0, 100, 0), humanize: num(o.humanize, 0, 100, 35),
    ending: o.ending !== false, room: num(o.room, 0, 1, 0.25),
    mix: Object.fromEntries(MIX_GROUPS.map((g) => [g.id, num(o.mix?.[g.id], 0, 1.5, 1)])),
  };
  s.sections = o.sections.slice(0, 64).map((x) => {
    const kind = KINDS[x?.kind] ? x.kind : 'verse';
    const sec = { ...makeSection(kind, 8), ...(typeof x?.id === 'string' ? { id: x.id.slice(0, 20) } : {}) };
    sec.name = typeof x?.name === 'string' ? x.name.slice(0, 40) : sec.name;
    sec.part = PARTS.some((p) => p.id === x?.part) ? x.part : sec.part;
    sec.bars = Math.round(num(x?.bars, 1, 64, 8));
    sec.energy = num(x?.energy, 0, 100, sec.energy);
    sec.crash = !!x?.crash; sec.fill = x?.fill !== false;
    sec.seed = Number.isInteger(x?.seed) ? x.seed >>> 0 : sec.seed;
    const okPat = (p, bars) => p && Number.isInteger(p.spb) && p.spb > 0 && p.spb <= 32 && p.bars === bars && typeof p.rows === 'object';
    sec.groove = okPat(x?.groove, 2) ? encodePattern(decodePattern(x.groove)) : null;
    sec.fillPat = okPat(x?.fillPat, 1) ? encodePattern(decodePattern(x.fillPat)) : null;
    return sec;
  });
  if (!s.sections.length) s.sections = [makeSection('verse', 8)];
  return s;
}

// ---------------------------------------------------------------------------
// Turning a song into timed hits

const memo = new Map();
function cached(key, make) {
  if (memo.has(key)) return memo.get(key);
  if (memo.size > 400) memo.clear();
  const v = make();
  memo.set(key, v);
  return v;
}

export function sectionEnergy(song, sec) {
  return clamp(sec.energy + (song.energy - 50), 0, 100);
}

// The two-bar groove and one-bar fill a section plays (custom edits win when they fit).
export function sectionPatterns(song, sec) {
  const S = STYLES[song.style];
  const e = Math.round(sectionEnergy(song, sec)), c = Math.round(song.complexity);
  const customGroove = sec.groove?.spb === S.spb;
  const groove = customGroove
    ? cached(`g:${JSON.stringify(sec.groove)}`, () => decodePattern(sec.groove))
    : cached(`G:${song.style}|${sec.part}|${e}|${c}|${sec.seed}`, () => makeGroove(song.style, sec.part, e, c, sec.seed));
  const customFill = sec.fillPat?.spb === S.spb;
  const fill = customFill
    ? cached(`f:${JSON.stringify(sec.fillPat)}`, () => decodePattern(sec.fillPat))
    : cached(`F:${song.style}|${customGroove ? JSON.stringify(sec.groove) : `${sec.part}|${e}`}|${e}|${c}|${sec.seed}|${sec.bars}`,
      () => makeFill(song.style, groove, (sec.bars - 1) % 2, e, c, sec.seed + 1));
  return { groove, fill, customGroove, customFill, energy: e };
}

const VEL = [0, 0.3, 0.72, 1];

// events: [{ t, inst, vel, sec, bar, step }], marks: one per step for the playhead.
export function buildTimeline(song, { only = null, countIn = false } = {}) {
  const S = STYLES[song.style];
  const { spb, div, beats } = S;
  const beatDur = 60 / song.bpm;
  const stepDur = beatDur / div;
  const barDur = stepDur * spb;
  const swingAmt = div === 4 || div === 2 ? (song.swing / 100) * 0.5 * stepDur : 0;
  const hum = song.humanize / 100;
  const events = [];
  const marks = [];
  let t = 0;

  if (countIn) {
    const clicks = beats < 3 ? beats * 3 : beats;
    for (let k = 0; k < clicks; k++) events.push({ t: (k * barDur) / clicks, inst: 'rim', vel: k === 0 ? 1 : 0.7, sec: -1, bar: 0, step: 0 });
    t = barDur;
  }
  const t0 = t;

  const indices = only == null ? song.sections.map((_, i) => i) : [only];
  for (const i of indices) {
    const sec = song.sections[i];
    if (!sec) continue;
    const { groove, fill, energy } = sectionPatterns(song, sec);
    const silent = sec.part === 'rest';
    const velScale = 0.84 + 0.16 * (energy / 100);
    for (let b = 0; b < sec.bars; b++) {
      const isFill = sec.fill && !silent && b === sec.bars - 1;
      let rows;
      let gsBase = 0;
      if (isFill) rows = fill.rows;
      else {
        gsBase = (b % 2) * spb;
        rows = Object.fromEntries(IDS.map((id) => [id, groove.rows[id].slice(gsBase, gsBase + spb)]));
        // a small fill at the end of each four-bar phrase, when the feel is busy
        const mini = !silent && (b + 1) % 4 === 0 && b < sec.bars - 1 && song.complexity > 35
          && hash(sec.seed, b, 77) < ((song.complexity - 35) / 65) * 0.75;
        if (mini) rows = makeFill(song.style, groove, b % 2, energy * 0.55, song.complexity, sec.seed + b * 31, 1).rows;
      }
      if (b === 0 && sec.crash && !silent) {
        rows = { ...rows, crash: rows.crash.slice(), kick: rows.kick.slice(), hat: rows.hat.slice(), hatOpen: rows.hatOpen.slice(), ride: rows.ride.slice() };
        rows.crash[0] = 3; rows.kick[0] = Math.max(rows.kick[0], 2); rows.hat[0] = 0; rows.hatOpen[0] = 0; rows.ride[0] = 0;
      }
      for (let s = 0; s < spb; s++) {
        const st = t + s * stepDur + (s % 2 === 1 ? swingAmt : 0);
        marks.push({ t: t + s * stepDur, sec: i, bar: b, step: s, tab: isFill ? 'fill' : 'groove', gs: isFill ? s : gsBase + s });
        IDS.forEach((id, n) => {
          const v = rows[id][s];
          if (!v) return;
          const h1 = hash(sec.seed, b, s, n), h2 = hash(sec.seed, b, s, n, 9);
          const tight = id === 'kick' || id === 'snare' ? 0.6 : 1;
          const jitter = (h1 - 0.5) * 2 * hum * 0.012 * tight;
          const vel = clamp(VEL[v] * velScale * (1 + (h2 - 0.5) * 2 * 0.16 * hum), 0.05, 1);
          events.push({ t: Math.max(0, st + jitter), inst: id, vel, sec: i, bar: b, step: s });
        });
      }
      t += barDur;
    }
  }
  let dur = t;
  if (only == null && song.ending && t > t0) {
    events.push({ t, inst: 'crash', vel: 1, sec: -2, bar: 0, step: 0 });
    events.push({ t, inst: 'kick', vel: 1, sec: -2, bar: 0, step: 0 });
    marks.push({ t, sec: -2, bar: 0, step: 0, tab: 'end', gs: -1 });
    dur = t + beatDur * 2;
  }
  events.sort((a, b) => a.t - b.t);
  return { events, marks, dur, t0, stepDur, beatDur, barDur, spb, div, beats };
}

export function songBars(song) {
  return song.sections.reduce((n, s) => n + s.bars, 0);
}
