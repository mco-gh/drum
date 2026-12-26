import {
  INSTRUMENTS, INST, IDS, STYLES, KINDS, PARTS, MIX_GROUPS, TEMPLATES,
  newSong, normalizeSong, makeSection, newSeed, newId, sectionPatterns, buildTimeline, songBars,
  decodePattern, encodePattern, clonePattern, emptyPattern, level,
} from './grooves.js';
import { KITS } from './kits.js';
import { Engine, lowerBound } from './engine.js';
import { exportSong } from './export.js';
import { languagePicker, num, startLanguage, t, tn } from './i18n.js';

startLanguage('drum:lang');

const $ = (id) => document.getElementById(id);
const KEYS = { songs: 'drum:songs', current: 'drum:current', prefs: 'drum:prefs', scheme: 'drum:scheme' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};

// Songs and sections keep their ready-made names ("Untitled song", "Chorus 2") in English, so
// they can be shown in whichever language you're using. A name you've typed is left alone.
const sectionName = (name) => {
  const [, start, n = ''] = name.match(/^(.*?)( \d+)?$/);
  const kind = Object.keys(KINDS).find((k) => KINDS[k].name === start);
  return kind ? t(`kind.${kind}`) + n : name === 'Groove' ? t('section.groove') : name;
};
const songName = (name) => (name === 'Untitled song' ? t('song.untitled') : name === 'Jam' ? t('song.jam') : name);

// ---------------------------------------------------------------------------
// State

const prefs = { scope: 'song', loop: true, countIn: false, volume: 0.9, wake: true, ...load(KEYS.prefs, {}) };
let songs = load(KEYS.songs, {});
for (const id of Object.keys(songs)) { const s = normalizeSong(songs[id]); if (s) songs[id] = s; else delete songs[id]; }
let song = songs[load(KEYS.current, '')] ?? Object.values(songs).sort((a, b) => b.updated - a.updated)[0];
if (!song) { song = newSong('song'); songs[song.id] = song; }
let sel = 0;
let tab = 'groove';
let brush = 2;
let showAll = false;
const engine = new Engine();
engine.setVolume(prefs.volume);

let undoStack = [], redoStack = [], lastKey = null, lastT = 0;
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { songs[song.id] = song; store(KEYS.songs, songs); store(KEYS.current, song.id); }, 250);
}
const savePrefs = () => store(KEYS.prefs, prefs);

function change(fn, key = null) {
  const now = performance.now();
  if (!(key && key === lastKey && now - lastT < 1200)) {
    undoStack.push(JSON.stringify(song));
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
  }
  lastKey = key; lastT = now;
  fn(song);
  song.updated = Date.now();
  afterChange();
}
function afterChange() {
  sel = clamp(sel, 0, song.sections.length - 1);
  save();
  render();
  engine.setMix(song);
  if (engine.kitId !== song.kit && engine.ctx) engine.setKit(song.kit);
  syncPlayback();
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(song));
  song = normalizeSong(JSON.parse(undoStack.pop()));
  lastKey = null; afterChange();
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(song));
  song = normalizeSong(JSON.parse(redoStack.pop()));
  lastKey = null; afterChange();
}
function switchSong(s) {
  stop();
  song = s; songs[s.id] = s; sel = 0; undoStack = []; redoStack = []; lastKey = null;
  afterChange();
  if (engine.ctx) engine.setKit(song.kit);
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function paintRange(r) { r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min)) * 100}%`); }

// ---------------------------------------------------------------------------
// Static UI: styles, kits, pads, menus

const styleBtns = {};
function chooseStyle(id) {
  if (id === song.style) return;
  const S = STYLES[id];
  const misfit = song.sections.filter((s) => (s.groove && s.groove.spb !== S.spb) || (s.fillPat && s.fillPat.spb !== S.spb)).length;
  const oldBpm = song.bpm;
  change((s) => { s.style = id; s.swing = S.swing; s.bpm = S.bpm; });
  if (misfit) toast(tn('misfit', misfit, { sig: S.sig }));
  else if (oldBpm !== S.bpm) toast(t('tempo.set', { bpm: S.bpm, style: t(`style.${id}`), old: oldBpm }));
}

const kitBtns = {};

const PADS = [['kick', '🦶'], ['snare', '🥁'], ['hat', '🎩'], ['hatOpen', '✨'], ['tom1', '🟢'], ['tom3', '🛢️'], ['ride', '🔔'], ['crash', '💥']];
const PAD_OF = { rim: 'snare', clap: 'snare', pedal: 'hat', tamb: 'hat', shaker: 'hat', cowbell: 'ride', tom2: 'tom1', bell: 'ride' };
const padEls = {};
async function playPad(id) {
  await ensureAudio();
  engine.trigger(id, 0.9);
  flash(padEls[id]);
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function flash(node, strong = 1) {
  if (!node) return;
  node.animate(reduced.matches
    ? [{ filter: 'brightness(1.5)' }, { filter: 'none' }]
    : [{ transform: `scale(${1 - 0.07 * strong})`, filter: 'brightness(1.35) saturate(1.2)' }, { transform: 'scale(1)', filter: 'none' }],
  { duration: 220, easing: 'ease-out' });
}

function buildMenus() {
  for (const id of ['styles', 'kits', 'pads', 'sec-kind', 'add-list', 'sec-part', 'mixer', 'templates']) $(id).replaceChildren();
  for (const S of Object.values(STYLES)) {
    const hue = ['#ff3d7f', '#ff7a1a', '#ffb020', '#2ec27e', '#00b4d8', '#4361ee', '#7c4dff', '#f15bb5'];
    const i = Object.keys(STYLES).indexOf(S.id);
    const b = el('button', { type: 'button', class: 'style', role: 'radio', 'aria-checked': 'false', title: t(`style.${S.id}.blurb`), style: { '--sc': hue[i % hue.length] },
      onclick: () => chooseStyle(S.id) },
    el('span', { class: 'emo', 'aria-hidden': 'true' }, S.emoji),
    el('span', {}, el('b', {}, t(`style.${S.id}`)), el('small', {}, `${S.sig} · ${S.bpm} BPM`)));
    styleBtns[S.id] = b;
    $('styles').append(b);
  }
  for (const [id, k] of Object.entries(KITS)) {
    const b = el('button', { type: 'button', class: 'kit', role: 'radio', 'aria-checked': 'false',
      onclick: async () => { change((s) => { s.kit = id; }); await ensureAudio(); engine.trigger('snare'); setTimeout(() => engine.trigger('kick'), 0); } },
    `${k.emoji} ${t(`kit.${id}`)}`);
    kitBtns[id] = b;
    $('kits').append(b);
  }
  PADS.forEach(([id, emo], n) => {
    const name = t(`pad.${id}`);
    const b = el('button', { type: 'button', class: 'pad', style: { '--pc': INST[id].color }, 'aria-label': t('pad.play', { name }),
      onpointerdown: (e) => { e.preventDefault(); playPad(id); } },
    el('span', { class: 'emo', 'aria-hidden': 'true' }, emo), name, el('kbd', { 'aria-hidden': 'true', dataset: { key: n + 1 } }));
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playPad(id); } });
    padEls[id] = b;
    $('pads').append(b);
  });
  for (const [id, k] of Object.entries(KINDS)) {
    $('sec-kind').append(el('option', { value: id }, t(`kind.${id}`)));
    $('add-list').append(el('button', { type: 'button', style: { '--kc': k.color }, onclick: () => addSection(id) }, t(`kind.${id}`)));
  }
  for (const p of PARTS) $('sec-part').append(el('option', { value: p.id }, t(`part.${p.id}`)));
  for (const g of MIX_GROUPS) {
    const r = el('input', { type: 'range', id: `mix-${g.id}`, min: '0', max: '1.5', step: '0.01' });
    r.addEventListener('input', () => { paintRange(r); change((s) => { s.mix[g.id] = +r.value; }, `mix-${g.id}`); });
    $('mixer').append(el('div', { class: 'row' }, el('label', { for: r.id }, t(`mix.${g.id}`)), r));
  }
  for (const [id, T] of Object.entries(TEMPLATES)) {
    $('templates').append(el('button', { type: 'button', onclick: () => {
      const s = newSong(id, T.style ? {} : { style: song.style, kit: song.kit, bpm: song.bpm, bpmSet: song.bpmSet, swing: song.swing });
      s.name = T.name === 'Jam loop' ? 'Jam' : 'Untitled song';
      if (id === 'jam') { prefs.scope = 'song'; prefs.loop = true; savePrefs(); }
      switchSong(s);
      $('songs').close();
      toast(t('songs.newDone', { name: t(`template.${id}`) }));
    } }, t(`template.${id}`), el('small', {}, `${tn('bars', T.sections.reduce((n, x) => n + x[1], 0))} · ${tn('sections', T.sections.length)}`)));
  }
}
buildMenus();

// ---------------------------------------------------------------------------
// Rendering

function render() {
  const S = STYLES[song.style];
  const title = songName(song.name) || t('untitled');
  document.title = t('tabTitle', { song: title });
  for (const [id, b] of Object.entries(styleBtns)) b.setAttribute('aria-checked', String(id === song.style));
  for (const [id, b] of Object.entries(kitBtns)) b.setAttribute('aria-checked', String(id === song.kit));
  $('style-blurb').textContent = `${S.emoji} ${t(`style.${song.style}.blurb`)}`;

  // transport
  if (document.activeElement !== $('bpm')) $('bpm').value = song.bpm;
  $('bpm-slider').value = song.bpm; paintRange($('bpm-slider'));
  $('bpm-unit').textContent = S.compound ? 'BPM ♩.' : 'BPM';
  $('bpm-unit').title = S.compound ? t('bpm.compound') : '';
  const beats = $('beats');
  if (beats.childElementCount !== S.beats) beats.replaceChildren(...Array.from({ length: S.beats }, (_, i) => el('i', i === 0 ? { class: 'one' } : {})));
  for (const r of document.querySelectorAll('input[name="scope"]')) r.checked = r.value === prefs.scope;
  $('loop').checked = prefs.loop;
  $('countin').checked = prefs.countIn;

  // feel
  for (const k of ['energy', 'complexity', 'swing', 'humanize']) {
    const r = $(k);
    r.value = song[k]; paintRange(r);
  }
  $('energy-out').textContent = song.energy - 50 === 0 ? '±0' : `${song.energy > 50 ? '+' : ''}${song.energy - 50}`;
  $('complexity-out').textContent = song.complexity;
  const triplet = S.div === 3;
  $('swing').disabled = triplet;
  $('swing-out').textContent = triplet ? t('swing.threes') : `${song.swing}`;
  $('swing').title = triplet ? t('swing.triplets') : '';
  $('humanize-out').textContent = song.humanize;

  // song
  if (document.activeElement !== $('song-name')) $('song-name').value = songName(song.name);
  const bars = songBars(song);
  $('song-len').textContent = `${tn('bars', bars)} · ${fmtTime((bars * S.spb * 60) / song.bpm / S.div)}`;
  $('undo').disabled = !undoStack.length;
  $('redo').disabled = !redoStack.length;
  $('ending').checked = song.ending;
  renderSections();
  renderInspector();
  renderEditor();

  // settings
  for (const g of MIX_GROUPS) { const r = $(`mix-${g.id}`); r.value = song.mix[g.id]; paintRange(r); }
  $('room').value = song.room; paintRange($('room'));
}

let dragFrom = null;
function renderSections() {
  const list = $('sections');
  const items = song.sections.map((s, i) => {
    const K = KINDS[s.kind];
    const meter = Array.from({ length: 5 }, (_, n) => el('i', { class: (s.energy + song.energy - 50) > n * 20 + 5 ? 'on' : '' }));
    const icons = `${s.part === 'rest' ? '🔇' : ''}${s.groove || s.fillPat ? '✏️' : ''}${s.crash ? '💥' : ''}${s.fill ? '🥁' : ''}`;
    const b = el('button', {
      type: 'button', class: 'sec', draggable: 'true', style: { '--kc': K.color }, 'aria-current': String(i === sel), dataset: { i },
      'aria-label': `${sectionName(s.name)}, ${tn('bars', s.bars)}${i === sel ? t('section.selected') : ''}`,
      onclick: () => { sel = i; render(); if (engine.playing && prefs.scope === 'section') syncPlayback(); },
      ondragstart: (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; b.classList.add('dragging'); },
      ondragend: () => { b.classList.remove('dragging'); dragFrom = null; list.querySelectorAll('.drop-before').forEach((x) => x.classList.remove('drop-before')); },
      ondragover: (e) => { if (dragFrom == null) return; e.preventDefault(); list.querySelectorAll('.drop-before').forEach((x) => x.classList.remove('drop-before')); b.classList.add('drop-before'); },
      ondrop: (e) => { e.preventDefault(); if (dragFrom != null && dragFrom !== i) moveSection(dragFrom, i); },
    },
    el('span', { class: 'icons', 'aria-hidden': 'true' }, icons),
    el('b', {}, sectionName(s.name) || t(`kind.${s.kind}`)),
    el('small', {}, `${tn('bars', s.bars)} · ${t(`part.${s.part}.short`)}`),
    el('span', { class: 'meter', 'aria-hidden': 'true' }, meter));
    return el('li', {}, b);
  });
  const add = el('button', { type: 'button', class: 'add-sec', id: 'add-sec', onclick: (e) => openAddMenu(e.currentTarget) }, t('sec.addShort'));
  list.replaceChildren(...items, el('li', {}, add));
  secEls = [...list.querySelectorAll('.sec')];
}
let secEls = [];

function renderInspector() {
  const s = song.sections[sel];
  const K = KINDS[s.kind];
  $('inspector').style.setProperty('--kc', K.color);
  if (document.activeElement !== $('sec-name')) $('sec-name').value = sectionName(s.name);
  $('sec-kind').value = s.kind;
  $('sec-part').value = s.part;
  $('sec-bars').textContent = s.bars;
  $('sec-energy').value = s.energy; paintRange($('sec-energy'));
  const eff = clamp(s.energy + song.energy - 50, 0, 100);
  $('sec-energy-out').textContent = eff;
  $('sec-energy-out').title = song.energy !== 50 ? t('sec.energy.hint', { n: `${song.energy - 50 > 0 ? '+' : ''}${song.energy - 50}` }) : '';
  $('sec-fill').checked = s.fill;
  $('sec-crash').checked = s.crash;
  $('sec-left').disabled = sel === 0;
  $('sec-right').disabled = sel === song.sections.length - 1;
  $('sec-del').disabled = song.sections.length < 2;
}

// ---- Grid editor ----
let gridCells = null; // Map key `${inst}:${i}` -> cell
let gridCols = [];
let focusKey = null;
function renderEditor() {
  const S = STYLES[song.style];
  const sec = song.sections[sel];
  const pats = sectionPatterns(song, sec);
  const pat = tab === 'groove' ? pats.groove : pats.fill;
  const custom = tab === 'groove' ? pats.customGroove : pats.customFill;
  $('edit-what').textContent = `· ${sectionName(sec.name)}`;
  for (const r of document.querySelectorAll('input[name="tab"]')) r.checked = r.value === tab;
  document.querySelector('input[name="tab"][value="fill"]').disabled = !sec.fill;
  $('custom-badge').hidden = !custom;
  $('reset-pat').hidden = !custom;
  $('edit-help').textContent = sec.part === 'rest'
    ? t('edit.help.silent')
    : custom
      ? t('edit.help.custom')
      : tab === 'fill'
        ? t('edit.help.fill', { name: sectionName(sec.name) })
        : t('edit.help');

  const other = tab === 'groove' ? pats.fill : pats.groove;
  const used = (id) => pat.rows[id].some(Boolean) || other.rows[id].some(Boolean) || ['kick', 'snare', 'hat'].includes(id);
  const rows = INSTRUMENTS.filter((i) => showAll || used(i.id));
  const cols = pat.spb * pat.bars;
  const grid = $('grid');
  grid.style.setProperty('--cols', cols);
  const kids = [el('div', { class: 'head lblh', 'aria-hidden': 'true' })];
  for (let i = 0; i < cols; i++) {
    const s = i % pat.spb;
    const lab = level(s, S.div) === 0 ? String(s / S.div + 1) : '';
    kids.push(el('div', { class: `head${i % pat.spb === 0 && i ? ' bar' : ''}`, 'aria-hidden': 'true' }, lab));
  }
  gridCells = new Map();
  gridCols = Array.from({ length: cols }, () => []);
  if (!focusKey || !pat.rows[focusKey.split(':')[0]] || +focusKey.split(':')[1] >= cols || !rows.some((r) => r.id === focusKey.split(':')[0])) focusKey = `${rows.at(-1).id}:0`;
  for (const inst of rows) {
    const name = t(`inst.${inst.id}`);
    kids.push(el('button', { type: 'button', class: 'lbl', style: { '--ic': inst.color }, title: t('hear', { inst: name.toLowerCase() }),
      onclick: async () => { await ensureAudio(); engine.trigger(inst.id, 0.85); } }, el('i'), name));
    for (let i = 0; i < cols; i++) {
      const v = pat.rows[inst.id][i];
      const s = i % pat.spb;
      const key = `${inst.id}:${i}`;
      const c = el('button', {
        type: 'button', class: `cell${level(s, S.div) === 0 ? ' beat' : ''}${s === 0 && i ? ' bar' : ''}`,
        style: { '--ic': inst.color }, dataset: { inst: inst.id, i, v },
        tabindex: key === focusKey ? '0' : '-1',
        'aria-label': t('cell', { inst: name, bar: Math.floor(i / pat.spb) + 1, step: s + 1 }), 'aria-pressed': String(v > 0),
      });
      gridCells.set(key, c);
      gridCols[i].push(c);
      kids.push(c);
    }
  }
  grid.replaceChildren(...kids);
}

let paint = null;
function startPaint(cell) {
  const sec = song.sections[sel];
  const pats = sectionPatterns(song, sec);
  const pat = clonePattern(tab === 'groove' ? pats.groove : pats.fill);
  const cur = pat.rows[cell.dataset.inst][+cell.dataset.i];
  paint = { pat, val: cur === brush ? 0 : brush, tab, sec: sec.id };
  applyPaint(cell);
}
function applyPaint(cell) {
  if (!paint) return;
  const inst = cell.dataset.inst, i = +cell.dataset.i;
  if (paint.pat.rows[inst][i] === paint.val) return;
  paint.pat.rows[inst][i] = paint.val;
  cell.dataset.v = paint.val;
  cell.setAttribute('aria-pressed', String(paint.val > 0));
  if (paint.val && !engine.playing) ensureAudio().then(() => engine.trigger(inst, [0, 0.3, 0.72, 1][paint.val]));
}
function endPaint() {
  if (!paint) return;
  const p = paint;
  paint = null;
  change((s) => {
    const sec = s.sections.find((x) => x.id === p.sec);
    if (!sec) return;
    if (p.tab === 'groove') sec.groove = encodePattern(p.pat); else sec.fillPat = encodePattern(p.pat);
  });
}
$('grid').addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.cell');
  if (!c || e.button > 0) return;
  if (c.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId);
  focusKey = `${c.dataset.inst}:${c.dataset.i}`;
  startPaint(c);
  if (e.pointerType === 'mouse') e.preventDefault();
});
$('grid').addEventListener('pointerover', (e) => { const c = e.target.closest('.cell'); if (c && paint && e.buttons) applyPaint(c); });
addEventListener('pointerup', endPaint);
addEventListener('pointercancel', endPaint);
$('grid').addEventListener('keydown', (e) => {
  const c = e.target.closest('.cell');
  if (!c) return;
  const inst = c.dataset.inst, i = +c.dataset.i;
  const rowIds = [...new Set([...gridCells.keys()].map((k) => k.split(':')[0]))];
  const cols = gridCols.length;
  let next = null;
  if (e.key === 'ArrowRight') next = `${inst}:${Math.min(cols - 1, i + 1)}`;
  else if (e.key === 'ArrowLeft') next = `${inst}:${Math.max(0, i - 1)}`;
  else if (e.key === 'ArrowUp') next = `${rowIds[Math.max(0, rowIds.indexOf(inst) - 1)]}:${i}`;
  else if (e.key === 'ArrowDown') next = `${rowIds[Math.min(rowIds.length - 1, rowIds.indexOf(inst) + 1)]}:${i}`;
  else if (e.key === 'Home') next = `${inst}:0`;
  else if (e.key === 'End') next = `${inst}:${cols - 1}`;
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); focusKey = `${inst}:${i}`; startPaint(c); endPaint(); gridCells.get(focusKey)?.focus(); return; }
  if (next) {
    e.preventDefault(); e.stopPropagation();
    gridCells.get(focusKey)?.setAttribute('tabindex', '-1');
    focusKey = next;
    const n = gridCells.get(next);
    n.setAttribute('tabindex', '0'); n.focus();
  }
});
$('grid').addEventListener('click', (e) => { if (e.detail === 0 && e.target.closest('.cell')) e.preventDefault(); });

// ---------------------------------------------------------------------------
// Section actions

function addSection(kind) {
  $('add-menu').hidePopover();
  const cur = song.sections[sel];
  const n = song.sections.filter((s) => s.kind === kind).length;
  const sec = makeSection(kind, kind === 'intro' || kind === 'outro' ? 4 : cur?.bars === 12 ? 12 : 8);
  if (n) sec.name = `${KINDS[kind].name} ${n + 1}`;
  change((s) => { s.sections.splice(sel + 1, 0, sec); });
  sel = song.sections.findIndex((x) => x.id === sec.id);
  render();
}
function openAddMenu(btn) {
  const m = $('add-menu');
  m.showPopover();
  const r = btn.getBoundingClientRect();
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.position = 'fixed';
  m.style.left = `${clamp(r.left, 8, innerWidth - w - 8)}px`;
  m.style.top = `${r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
  m.querySelector('button')?.focus();
}
function moveSection(from, to) {
  const id = song.sections[from].id;
  change((s) => { const [x] = s.sections.splice(from, 1); s.sections.splice(to, 0, x); });
  sel = song.sections.findIndex((x) => x.id === id);
  render();
}
const editSec = (fn, key) => { const id = song.sections[sel].id; change((s) => fn(s.sections.find((x) => x.id === id)), key && `${key}:${id}`); };

$('sec-name').addEventListener('input', (e) => editSec((s) => { s.name = e.target.value; }, 'name'));
$('sec-kind').addEventListener('change', (e) => editSec((s) => {
  const K = KINDS[e.target.value];
  if (!s.name || Object.values(KINDS).some((k) => s.name.startsWith(k.name))) s.name = K.name;
  Object.assign(s, { kind: e.target.value, part: K.part, energy: K.energy, crash: K.crash });
}));
$('sec-part').addEventListener('change', (e) => editSec((s) => { s.part = e.target.value; }));
$('bars-down').addEventListener('click', () => editSec((s) => { s.bars = clamp(s.bars - 1, 1, 64); }, 'bars'));
$('bars-up').addEventListener('click', () => editSec((s) => { s.bars = clamp(s.bars + 1, 1, 64); }, 'bars'));
$('sec-energy').addEventListener('input', (e) => editSec((s) => { s.energy = +e.target.value; }, 'energy'));
$('sec-fill').addEventListener('change', (e) => { editSec((s) => { s.fill = e.target.checked; }); if (!e.target.checked) { tab = 'groove'; render(); } });
$('sec-crash').addEventListener('change', (e) => editSec((s) => { s.crash = e.target.checked; }));
$('sec-reroll').addEventListener('click', () => {
  const s = song.sections[sel];
  if (s.groove || s.fillPat) toast(t('sec.reroll.edited'));
  editSec((x) => { x.seed = newSeed(); });
});
$('sec-left').addEventListener('click', () => sel > 0 && moveSection(sel, sel - 1));
$('sec-right').addEventListener('click', () => sel < song.sections.length - 1 && moveSection(sel, sel + 1));
$('sec-dup').addEventListener('click', () => {
  const copy = { ...structuredClone(song.sections[sel]), id: newId() };
  change((s) => { s.sections.splice(sel + 1, 0, copy); });
  sel++; render();
});
$('sec-del').addEventListener('click', () => {
  if (song.sections.length < 2) return;
  const name = song.sections[sel].name;
  change((s) => { s.sections.splice(sel, 1); });
  toast(t('sec.deleted', { name: sectionName(name) }));
});
$('reroll-all').addEventListener('click', () => {
  change((s) => { for (const x of s.sections) x.seed = newSeed(); });
  toast(t('remix.done'));
});
$('reset-pat').addEventListener('click', () => editSec((s) => { if (tab === 'groove') s.groove = null; else s.fillPat = null; }));
$('clear-pat').addEventListener('click', () => {
  const S = STYLES[song.style];
  editSec((s) => { if (tab === 'groove') s.groove = encodePattern(emptyPattern(S.spb, 2)); else s.fillPat = encodePattern(emptyPattern(S.spb, 1)); });
});
for (const r of document.querySelectorAll('input[name="tab"]')) r.addEventListener('change', () => { tab = r.value; renderEditor(); });
for (const r of document.querySelectorAll('input[name="brush"]')) r.addEventListener('change', () => { brush = +r.value; });
$('show-all').addEventListener('change', (e) => { showAll = e.target.checked; renderEditor(); });

// Song-level controls
$('song-name').addEventListener('input', (e) => change((s) => { s.name = e.target.value; }, 'songname'));
$('ending').addEventListener('change', (e) => change((s) => { s.ending = e.target.checked; }));
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
for (const k of ['energy', 'complexity', 'swing', 'humanize']) {
  $(k).addEventListener('input', (e) => { paintRange(e.target); change((s) => { s[k] = +e.target.value; }, k); });
}
$('room').addEventListener('input', (e) => { paintRange(e.target); change((s) => { s.room = +e.target.value; }, 'room'); });

// Tempo
function setBpm(v, key = 'bpm') {
  v = clamp(Math.round(v), 30, 260);
  if (v === song.bpm) return;
  change((s) => { s.bpm = v; s.bpmSet = true; }, key);
}
$('bpm').addEventListener('change', (e) => { if (e.target.value !== '') setBpm(+e.target.value); else e.target.value = song.bpm; });
$('bpm').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('bpm-slider').addEventListener('input', (e) => setBpm(+e.target.value, 'bpm-slider'));
$('bpm-down').addEventListener('click', (e) => setBpm(song.bpm - (e.shiftKey ? 5 : 1)));
$('bpm-up').addEventListener('click', (e) => setBpm(song.bpm + (e.shiftKey ? 5 : 1)));
let taps = [];
function tap() {
  const now = performance.now();
  if (taps.length && now - taps.at(-1) > 2000) taps = [];
  taps.push(now);
  taps = taps.slice(-6);
  $('tap').classList.add('tapped'); setTimeout(() => $('tap').classList.remove('tapped'), 90);
  if (taps.length >= 2) {
    const gaps = taps.slice(1).map((t, i) => t - taps[i]);
    setBpm(60000 / (gaps.reduce((a, b) => a + b) / gaps.length), 'tap');
  }
}
$('tap').addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
$('tap').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });

// Playback options
for (const r of document.querySelectorAll('input[name="scope"]')) r.addEventListener('change', () => { prefs.scope = r.value; savePrefs(); syncPlayback(); });
$('loop').addEventListener('change', (e) => { prefs.loop = e.target.checked; savePrefs(); syncPlayback(); });
$('countin').addEventListener('change', (e) => { prefs.countIn = e.target.checked; savePrefs(); });

// ---------------------------------------------------------------------------
// Playback

async function ensureAudio() { await engine.init(song); engine.setMix(song); }

let tl = null;
function makeTimeline() {
  const t = buildTimeline(song, { only: prefs.scope === 'section' ? sel : null });
  t.secIds = song.sections.map((s) => s.id);
  return t;
}
function markAt(t, pos) {
  if (!t || pos == null || pos < 0) return null;
  const i = lowerBound(t.marks, pos + 1e-6) - 1;
  return i >= 0 ? t.marks[i] : null;
}

async function play() {
  await ensureAudio();
  if (!engine.kit) await engine.setKit(song.kit);
  tl = makeTimeline();
  if (!tl.events.length && !tl.marks.length) return;
  engine.play(tl, { loop: prefs.loop, countIn: prefs.countIn });
  document.body.classList.add('playing');
  $('play').setAttribute('aria-label', t('stop'));
  uiIdx = 0; lastPos = -Infinity;
  wake(true);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  requestAnimationFrame(frame);
}
function stop() {
  engine.stop();
  document.body.classList.remove('playing');
  $('play').setAttribute('aria-label', t('play'));
  $('pos').textContent = t('ready');
  for (const b of $('beats').children) b.classList.remove('on');
  for (const s of secEls) { s.classList.remove('playing'); s.style.setProperty('--p', 0); }
  clearPlayhead();
  wake(false);
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
}
engine.onEnd = stop;
const toggle = () => (engine.playing ? stop() : play());
$('play').addEventListener('click', toggle);

function syncPlayback() {
  if (!engine.playing) return;
  const old = tl;
  tl = makeTimeline();
  engine.update(tl, prefs.loop, (t) => {
    const m = markAt(old, t);
    if (!m || m.sec < 0) return 0;
    const ni = song.sections.findIndex((s) => s.id === old.secIds[m.sec]);
    const sec = song.sections[ni];
    if (!sec) return 0;
    const bar = Math.min(m.bar, sec.bars - 1);
    const j = tl.marks.findIndex((x) => x.sec === ni && x.bar === bar && x.step === m.step);
    if (j < 0) return 0;
    return tl.marks[j].t + Math.min(t - m.t, tl.stepDur);
  });
  uiIdx = lowerBound(tl.events, Math.max(0, engine.position() ?? 0));
  lastPos = engine.position() ?? 0;
}

let uiIdx = 0, lastPos = -Infinity, nowCol = null, lastSecEl = null;
function clearPlayhead() {
  if (nowCol) for (const c of nowCol) c.classList.remove('now');
  nowCol = null;
}
function frame() {
  if (!engine.playing) return;
  const pos = engine.position();
  if (pos < 0) {
    $('pos').textContent = t('countingIn');
  } else {
    if (pos < lastPos) uiIdx = lowerBound(tl.events, pos - 0.05);
    const m = markAt(tl, pos);
    // flash pads and grid cells for hits that just sounded
    while (uiIdx < tl.events.length && tl.events[uiIdx].t <= pos) {
      const ev = tl.events[uiIdx++];
      if (pos - ev.t > 0.12) continue;
      flash(padEls[ev.inst] ?? padEls[PAD_OF[ev.inst]], ev.vel);
    }
    lastPos = pos;
    if (m) {
      const S = STYLES[song.style];
      if (m.sec >= 0) {
        const sec = song.sections[m.sec];
        $('pos').textContent = t('pos', { section: sectionName(sec?.name ?? ''), bar: m.bar + 1, bars: sec?.bars ?? '?' });
        const beat = Math.floor(m.step / S.div);
        [...$('beats').children].forEach((b, i) => b.classList.toggle('on', i === beat));
        const se = secEls[m.sec];
        if (se !== lastSecEl) { lastSecEl?.classList.remove('playing'); lastSecEl?.style.setProperty('--p', 0); se?.classList.add('playing'); lastSecEl = se; }
        se?.style.setProperty('--p', sec ? (m.bar + (m.step + 1) / S.spb) / sec.bars : 0);
        const col = m.sec === sel && m.tab === tab ? gridCols[m.gs] : null;
        if (col !== nowCol) { clearPlayhead(); nowCol = col; if (col) for (const c of col) c.classList.add('now'); }
      } else {
        $('pos').textContent = t('theEnd');
        clearPlayhead();
      }
    }
  }
  requestAnimationFrame(frame);
}

let wakeLock = null;
async function wake(on) {
  try {
    if (on && prefs.wake && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && engine.playing) wake(true); });
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => !engine.playing && play());
  navigator.mediaSession.setActionHandler('pause', () => engine.playing && stop());
  navigator.mediaSession.setActionHandler('stop', () => engine.playing && stop());
}

// ---------------------------------------------------------------------------
// Keyboard

addEventListener('keydown', (e) => {
  const t = e.target;
  const typing = t.matches?.('input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
  const onControl = t.matches?.('button, input, select, [role="radio"]');
  if (e.key === ' ' && !onControl) { e.preventDefault(); toggle(); }
  else if (e.key === ' ' && t.id === 'play') { /* the button handles it */ }
  else if (e.key.toLowerCase() === 't') tap();
  else if (/^[1-8]$/.test(e.key)) playPad(PADS[+e.key - 1][0]);
  else if (!onControl && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); setBpm(song.bpm + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1)); }
  else if (!onControl && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    sel = clamp(sel + (e.key === 'ArrowRight' ? 1 : -1), 0, song.sections.length - 1);
    render();
    if (engine.playing && prefs.scope === 'section') syncPlayback();
  }
});

// ---------------------------------------------------------------------------
// Dialogs: export, songs, settings, about

const slug = (s) => (s || 'drums').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'drums';
$('open-export').addEventListener('click', () => {
  const sec = song.sections[sel];
  $('ex-sec-name').textContent = t('scope.sectionNamed', { name: sectionName(sec.name) });
  $('ex-status').textContent = '';
  $('ex-progress').hidden = true;
  updateExInfo();
  $('export').showModal();
});
function updateExInfo() {
  const S = STYLES[song.style];
  const only = document.querySelector('input[name="ex-scope"]:checked').value === 'section';
  const bars = only ? song.sections[sel].bars : songBars(song);
  const fmt = document.querySelector('input[name="format"]:checked').value;
  $('ex-info').textContent = t('export.info', { bars: tn('bars', bars), bpm: song.bpm, time: fmtTime((bars * S.spb * 60) / song.bpm / S.div) }) + (only && fmt !== 'mid' ? t('export.loops') : '');
}
for (const r of document.querySelectorAll('input[name="ex-scope"], input[name="format"]')) r.addEventListener('change', updateExInfo);
$('ex-cancel').addEventListener('click', () => $('export').close());
$('ex-go').addEventListener('click', async () => {
  const format = document.querySelector('input[name="format"]:checked').value;
  const only = document.querySelector('input[name="ex-scope"]:checked').value === 'section' ? sel : null;
  const go = $('ex-go');
  go.disabled = true;
  $('ex-progress').hidden = format === 'mid';
  $('ex-progress').value = 0;
  try {
    const blob = await exportSong(song, { format, only, countIn: $('ex-countin').checked }, (p, msg) => {
      $('ex-status').textContent = msg; $('ex-progress').value = p;
    });
    const name = `${slug(songName(song.name))}${only != null ? `-${slug(sectionName(song.sections[only].name))}` : ''}-${song.style}-${song.bpm}bpm.${format}`;
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    $('ex-status').textContent = t('export.saved', { name, size: num(blob.size / 1024 / 1024, { minimumFractionDigits: blob.size > 1e6 ? 1 : 2, maximumFractionDigits: blob.size > 1e6 ? 1 : 2 }) });
  } catch (err) {
    console.error(err);
    $('ex-status').textContent = t('export.failed', { why: err.message });
  } finally {
    go.disabled = false;
    $('ex-progress').hidden = true;
  }
});

function renderSongList() {
  const all = Object.values(songs).sort((a, b) => b.updated - a.updated);
  $('song-list').replaceChildren(...all.map((s) => {
    const S = STYLES[s.style], name = songName(s.name) || t('song.untitled');
    return el('li', { class: s.id === song.id ? 'current' : '' },
      el('button', { type: 'button', class: 'open', onclick: () => { if (s.id !== song.id) switchSong(s); $('songs').close(); } },
        el('b', {}, name),
        el('small', {}, `${S.emoji} ${t(`style.${s.style}`)} · ${s.bpm} BPM · ${tn('bars', songBars(s))}${s.id === song.id ? t('songs.current') : ''}`)),
      el('button', { type: 'button', class: 'soft-btn tiny', onclick: () => {
        const c = { ...structuredClone(s), id: newId(), name: t('song.copy', { name: songName(s.name) }), created: Date.now(), updated: Date.now() };
        songs[c.id] = c; save(); renderSongList();
      } }, t('copy')),
      el('button', { type: 'button', class: 'soft-btn tiny danger', disabled: all.length < 2, 'aria-label': t('songs.delete', { name }), onclick: () => {
        if (!confirm(t('songs.deleteAsk', { name }))) return;
        delete songs[s.id];
        if (s.id === song.id) switchSong(Object.values(songs).sort((a, b) => b.updated - a.updated)[0]);
        save(); renderSongList();
      } }, t('delete')));
  }));
}
$('open-songs').addEventListener('click', () => { songs[song.id] = song; renderSongList(); $('songs').showModal(); });

async function packSong(s) {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = ''; for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpackSong(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(ds).text());
}
$('share').addEventListener('click', async () => {
  const { id, created, updated, ...rest } = song;
  const url = `${location.origin}${location.pathname}#s=${await packSong(rest)}`;
  try { await navigator.clipboard.writeText(url); toast(t('share.copied')); }
  catch { prompt(t('share.manual'), url); }
});
async function importFromHash() {
  const m = location.hash.match(/^#s=([\w-]+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const s = normalizeSong(await unpackSong(m[1]));
    if (!s) throw new Error('bad song');
    s.id = newId(); s.created = s.updated = Date.now();
    switchSong(s);
    toast(t('share.opened', { name: songName(s.name) }));
  } catch { toast(t('share.broken')); }
}

$('open-settings').addEventListener('click', () => { render(); $('settings').showModal(); });
$('open-about').addEventListener('click', () => $('about').showModal());
$('volume').value = prefs.volume; paintRange($('volume'));
$('volume').addEventListener('input', (e) => { paintRange(e.target); prefs.volume = +e.target.value; engine.setVolume(prefs.volume); savePrefs(); });
$('wake').checked = prefs.wake;
$('wake').addEventListener('change', (e) => { prefs.wake = e.target.checked; savePrefs(); if (!prefs.wake) wake(false); else if (engine.playing) wake(true); });

// Appearance
const schemeMeta = document.querySelector('meta[name="color-scheme"]');
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function syncScheme() {
  const value = ['light', 'dark'].includes(schemeMeta.content) ? schemeMeta.content : 'light dark';
  for (const input of document.querySelectorAll('input[name="scheme"]')) input.checked = input.value === value;
  $('scheme-system').textContent = t(darkQuery.matches ? 'scheme.systemDark' : 'scheme.systemLight');
}
$('scheme').addEventListener('change', (e) => { schemeMeta.content = e.target.value; store(KEYS.scheme, e.target.value); syncScheme(); });
darkQuery.addEventListener('change', syncScheme);
languagePicker($('lang'), () => {
  buildMenus();
  render();
  syncScheme();
  if (engine.playing) $('play').setAttribute('aria-label', t('stop'));
});
addEventListener('storage', (e) => {
  if (e.key === KEYS.scheme) { try { schemeMeta.content = JSON.parse(e.newValue) ?? 'light'; } catch { schemeMeta.content = 'light'; } syncScheme(); }
});
syncScheme();

// iPhone and iPad: Safari has no install API, so the Install button never appears there.
// Show how to install by hand instead (Share, then Add to Home Screen).
{
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches) {
    document.getElementById('install-tip').hidden = false;
    const field = document.getElementById('install-field');
    if (field) { field.hidden = false; document.getElementById('install').parentElement.hidden = true; }
  }
}

let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; $('install').hidden = false; });
$('install').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt(); await installEvent.userChoice; installEvent = null; $('install').hidden = true;
});
if ('serviceWorker' in navigator && location.protocol !== 'file:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Warm up the kit on the first touch anywhere so the first beat is instant.
addEventListener('pointerdown', () => ensureAudio(), { once: true });

render();
save();
importFromHash();
