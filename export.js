// Export a song as a General MIDI drum file, a WAV, or an MP3.

import { INST, STYLES, buildTimeline } from './grooves.js';
import { t } from './i18n.js';
import { renderOffline } from './engine.js';

// ---- MIDI (format 0, channel 10) ----
function vlq(n) {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
}
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (s) => [...new TextEncoder().encode(s)];

export function toMidi(song, tl) {
  const S = STYLES[song.style];
  const PPQ = 480;
  const tpb = S.compound ? PPQ * 1.5 : PPQ; // ticks per counted beat
  const tick = (sec) => Math.max(0, Math.round((sec * song.bpm / 60) * tpb));
  const usPerQuarter = Math.round(60e6 / song.bpm * (PPQ / tpb));
  const [num, den] = S.compound ? [S.beats * 3, 8] : [S.beats, 4];

  const msgs = [];
  const name = text(song.name || 'Drums');
  msgs.push({ t: 0, o: 0, d: [0xff, 0x03, ...vlq(name.length), ...name] });
  msgs.push({ t: 0, o: 0, d: [0xff, 0x58, 4, num, Math.log2(den), S.compound ? 36 : 24, 8] });
  msgs.push({ t: 0, o: 0, d: [0xff, 0x51, 3, (usPerQuarter >> 16) & 255, (usPerQuarter >> 8) & 255, usPerQuarter & 255] });
  const len = Math.round(PPQ / 4);
  for (const ev of tl.events) {
    const note = INST[ev.inst].midi;
    const t = tick(ev.t);
    const vel = Math.max(1, Math.min(127, Math.round(ev.vel * 127)));
    msgs.push({ t, o: 2, d: [0x99, note, vel] });
    msgs.push({ t: t + len, o: 1, d: [0x89, note, 0] });
  }
  msgs.sort((a, b) => a.t - b.t || a.o - b.o);
  const end = Math.max(tick(tl.dur), msgs.at(-1)?.t ?? 0);
  const track = [];
  let last = 0;
  for (const m of msgs) { track.push(...vlq(m.t - last), ...m.d); last = m.t; }
  track.push(...vlq(end - last), 0xff, 0x2f, 0);
  const bytes = [
    ...text('MThd'), ...u32(6), 0, 0, 0, 1, (PPQ >> 8) & 255, PPQ & 255,
    ...text('MTrk'), ...u32(track.length), ...track,
  ];
  return new Blob([new Uint8Array(bytes)], { type: 'audio/midi' });
}

// ---- WAV (16-bit PCM) ----
function toInt16(buf) {
  const n = buf.length;
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
  const l = new Int16Array(n), r = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    l[i] = Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767)));
    r[i] = Math.max(-32768, Math.min(32767, Math.round(R[i] * 32767)));
  }
  return [l, r];
}

export function toWav(buf) {
  const [l, r] = toInt16(buf);
  const n = l.length, sr = buf.sampleRate;
  const dv = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) { dv.setInt16(o, l[i], true); dv.setInt16(o + 2, r[i], true); }
  return new Blob([dv], { type: 'audio/wav' });
}

// ---- MP3 (LAME, loaded on first use) ----
let lamePromise;
function loadLame() {
  lamePromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('./vendor/lame.min.js', import.meta.url).href;
    s.onload = () => resolve(window.lamejs);
    s.onerror = () => { lamePromise = null; reject(new Error(t('export.noEncoder'))); };
    document.head.append(s);
  });
  return lamePromise;
}

export async function toMp3(buf, onProgress) {
  const lame = await loadLame();
  const [l, r] = toInt16(buf);
  const enc = new lame.Mp3Encoder(2, buf.sampleRate, 192);
  const parts = [];
  const block = 1152 * 20;
  for (let i = 0; i < l.length; i += block) {
    const d = enc.encodeBuffer(l.subarray(i, i + block), r.subarray(i, i + block));
    if (d.length) parts.push(d);
    if ((i / block) % 20 === 0) { onProgress?.(i / l.length); await new Promise((res) => setTimeout(res)); }
  }
  const d = enc.flush();
  if (d.length) parts.push(d);
  return new Blob(parts, { type: 'audio/mpeg' });
}

export async function exportSong(song, { format, only = null, countIn = false }, onProgress) {
  const tl = buildTimeline(song, { only, countIn });
  if (format === 'mid') return toMidi(song, tl);
  onProgress?.(0, t('export.rendering'));
  const buf = await renderOffline(song, tl, { tail: only == null ? 2.5 : 0.001 });
  // normalize to -1 dBFS so exports are as loud as they can be without clipping
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) for (const v of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) {
    const g = 0.89 / peak;
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= g; }
  }
  if (format === 'wav') return toWav(buf);
  onProgress?.(0, t('export.encoding'));
  return toMp3(buf, (p) => onProgress?.(p, t('export.encoding')));
}
