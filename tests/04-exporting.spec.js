const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { openApp, button, choose } = require('./helpers');

async function download(page, format) {
  await choose(page, format);
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Download').click()]);
  await expect(page.getByText(`✅ Saved ${file.suggestedFilename()}`)).toBeVisible();
  return { name: file.suggestedFilename(), bytes: fs.readFileSync(await file.path()) };
}

test('a section downloads as MP3, WAV and MIDI', async ({ page }) => {
  await openApp(page);
  await button(page, 'Export').click();
  await choose(page, 'This section (Intro)');
  await expect(page.getByText('4 bars at 112 BPM · 0:09')).toBeVisible();
  const seconds = (4 * 4 * 60) / 112;

  const wav = await download(page, 'WAV');
  expect(wav.name).toBe('untitled-song-intro-rock-112bpm.wav');
  expect(wav.bytes.toString('latin1', 0, 4)).toBe('RIFF');
  expect((wav.bytes.length - 44) / (44100 * 4)).toBeCloseTo(seconds, 2); // cut to the bar, so it loops
  let peak = 0;
  for (let i = 44; i < wav.bytes.length; i += 2) peak = Math.max(peak, Math.abs(wav.bytes.readInt16LE(i)));
  expect(peak / 32768).toBeCloseTo(0.89, 1); // as loud as it can be

  const midi = await download(page, 'MIDI');
  expect(midi.name).toBe('untitled-song-intro-rock-112bpm.mid');
  expect(midi.bytes.toString('latin1', 0, 4)).toBe('MThd');
  const hits = [...midi.bytes.keys()].filter((i) => midi.bytes[i] === 0x99); // notes on the drum channel
  expect(hits.length).toBeGreaterThan(20);
  expect(hits.some((i) => midi.bytes[i + 1] === 36)).toBe(true); // a bass drum

  const mp3 = await download(page, 'MP3');
  expect(mp3.name).toBe('untitled-song-intro-rock-112bpm.mp3');
  expect(mp3.bytes.readUInt16BE(0) & 0xffe0).toBe(0xffe0); // an MPEG audio frame
  expect(mp3.bytes.length / (192000 / 8)).toBeCloseTo(seconds, 0);
});

test('the whole song exports from start to finish', async ({ page }) => {
  await openApp(page);
  await button(page, 'Export').click();
  await expect(page.getByText('56 bars at 112 BPM · 2:00')).toBeVisible();
  const midi = await download(page, 'MIDI');
  expect(midi.name).toBe('untitled-song-rock-112bpm.mid');
  expect([...midi.bytes].filter((b) => b === 0x99).length).toBeGreaterThan(400);
});
