const { test, expect } = require('@playwright/test');
const { openApp, reopen, button, section, names } = require('./helpers');

test('sections can be added, changed, moved, copied and deleted', async ({ page }) => {
  await openApp(page);
  await expect.poll(() => names(page)).toBe('Intro Verse Chorus Verse Chorus Bridge Chorus Outro');
  await expect(page.getByText('56 bars · 2:00')).toBeVisible(); // at 112 BPM

  await section(page, 'Bridge').click();
  await button(page, '+ Add').click();
  await button(page, 'Solo').click();
  await expect.poll(() => names(page)).toBe('Intro Verse Chorus Verse Chorus Bridge Solo Chorus Outro');
  await button(page, 'More bars').click();
  await expect(section(page, 'Solo')).toHaveAccessibleName(/^Solo, 9 bars/);
  await expect(page.getByText(/^65 bars/)).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('Guitar solo');
  await button(page, 'Move section earlier').click();
  await expect.poll(() => names(page)).toBe('Intro Verse Chorus Verse Chorus Guitar solo Bridge Chorus Outro');
  await button(page, 'Duplicate').click();
  await expect(section(page, 'Guitar solo')).toHaveCount(2);
  await button(page, 'Delete').click();
  await expect(page.getByText(/^Deleted Guitar solo\./)).toBeVisible();
  await expect(section(page, 'Guitar solo')).toHaveCount(1);

  await button(page, 'Undo').click();
  await expect(section(page, 'Guitar solo')).toHaveCount(2);
  await button(page, 'Redo').click();
  await expect(section(page, 'Guitar solo')).toHaveCount(1);

  await reopen(page);
  await expect.poll(() => names(page)).toBe('Intro Verse Chorus Verse Chorus Guitar solo Bridge Chorus Outro');
});
