const { test, expect } = require('@playwright/test');
const { openApp, button, section, cell, names } = require('./helpers');

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('a link gives somebody else their own copy of the song', async ({ page, browser }) => {
  await openApp(page);
  await page.getByLabel('Song name').fill('Harbor lights');
  await page.getByRole('radio', { name: /^Funk/ }).click();
  await section(page, 'Intro').click();
  await cell(page, 'Kick', 1, 2).click();
  await expect(cell(page, 'Kick', 1, 2)).toHaveAttribute('aria-pressed', 'true');
  await section(page, 'Bridge').click();
  await button(page, 'Delete').click();
  await button(page, 'Your songs').click();
  await button(page, '🔗 Copy a link to this song').click();
  await expect(page.getByText('🔗 Link copied')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const friend = await (await browser.newContext()).newPage();
  await openApp(friend, link);
  await expect(friend.getByText('🎶 Opened “Harbor lights”, now saved in your songs')).toBeVisible();
  await expect(friend.getByRole('radio', { name: /^Funk/ })).toBeChecked();
  await expect.poll(() => names(friend)).toBe('Intro Verse Chorus Verse Chorus Chorus Outro');
  await section(friend, 'Intro').click();
  await expect(cell(friend, 'Kick', 1, 2)).toHaveAttribute('aria-pressed', 'true');
});

test('a broken link says so', async ({ page }) => {
  await openApp(page, '/#s=nonsense');
  await expect(page.getByText('That song link looks broken')).toBeVisible();
  await expect(page.getByLabel('Song name')).toHaveValue('Untitled song');
});
