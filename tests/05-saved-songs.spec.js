const { test, expect } = require('@playwright/test');
const { openApp, reopen, button, section, names } = require('./helpers');

const song = (page, name) => page.getByRole('dialog').getByRole('listitem').filter({ hasText: name });

test('songs are kept side by side, and can be copied and deleted', async ({ page }) => {
  await openApp(page);
  await page.getByLabel('Song name').fill('Harbor lights');
  await section(page, 'Bridge').click();
  await button(page, 'Delete').click();
  await button(page, 'Your songs').click();
  await page.getByRole('button', { name: /^12-bar blues/ }).click();
  await expect(page.getByText('New song: 12-bar blues')).toBeVisible();
  await expect(page.getByLabel('Song name')).toHaveValue('Untitled song');
  await expect.poll(() => names(page)).toBe('Intro Verse 1 Verse 2 Solo Solo Verse 3 Outro');

  await reopen(page);
  await expect(page.getByLabel('Song name')).toHaveValue('Untitled song'); // the one open last
  await button(page, 'Your songs').click();
  await expect(song(page, 'Untitled song')).toContainText('open now');
  await song(page, 'Harbor lights').getByRole('button').first().click();
  await expect(page.getByLabel('Song name')).toHaveValue('Harbor lights');
  await expect.poll(() => names(page)).toBe('Intro Verse Chorus Verse Chorus Chorus Outro');

  await button(page, 'Your songs').click();
  await song(page, 'Harbor lights').getByRole('button', { name: 'Copy' }).click();
  await expect(song(page, 'Harbor lights (copy)')).toBeVisible();
  page.once('dialog', (dialog) => dialog.dismiss());
  await button(page, 'Delete Untitled song').click();
  await expect(song(page, 'Untitled song')).toBeVisible(); // said no
  page.once('dialog', (dialog) => dialog.accept());
  await button(page, 'Delete Untitled song').click();
  await expect(song(page, 'Untitled song')).toHaveCount(0);
  await reopen(page);
  await button(page, 'Your songs').click();
  await expect(song(page, 'Harbor lights')).toHaveCount(2);
  await expect(song(page, 'Untitled song')).toHaveCount(0);
});
