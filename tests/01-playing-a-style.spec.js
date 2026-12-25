const { test, expect } = require('@playwright/test');
const { openApp, button, expectSound, expectSilence } = require('./helpers');

test('pick a style and tempo, and the drummer plays the song', async ({ page }) => {
  await openApp(page);
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: /^Disco/ }).click();
  await expect(page.getByText(/^Tempo set to \d+ BPM for Disco\./)).toBeVisible();
  const tempo = page.getByRole('spinbutton', { name: 'Tempo in beats per minute' });
  await tempo.fill('240');
  await tempo.press('Enter');

  await button(page, 'Play').click();
  await expectSound(page);
  await expect(page.getByText('Intro · bar 2 of 4')).toBeVisible();
  await expect(page.getByText('Verse · bar 1 of 8')).toBeVisible(); // four bars at 240 take 4 seconds
  await button(page, 'Stop').click();
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await expectSilence(page);
});

test('the pads play along', async ({ page }) => {
  await openApp(page);
  await button(page, 'Play Snare').click();
  await expectSound(page);
  await expectSilence(page);
  await page.keyboard.press('8'); // the crash
  await expectSound(page);
});
