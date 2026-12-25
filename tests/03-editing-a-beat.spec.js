const { test, expect } = require('@playwright/test');
const { openApp, reopen, button, choose, section, cell, expectSound } = require('./helpers');

const pressed = (locator, yes) => expect(locator).toHaveAttribute('aria-pressed', String(yes));

test('one section gets a beat of its own', async ({ page }) => {
  await openApp(page);
  await section(page, 'Verse').first().click();
  await pressed(cell(page, 'Kick', 1, 1), true);
  await pressed(cell(page, 'Kick', 1, 2), false);
  await cell(page, 'Kick', 1, 2).click();
  await cell(page, 'Kick', 1, 1).click();
  await pressed(cell(page, 'Kick', 1, 2), true);
  await pressed(cell(page, 'Kick', 1, 1), false);
  await expect(page.getByText('✏️ Edited')).toBeVisible();

  // The other verse keeps the style's beat, and the edit is there next time.
  await section(page, 'Verse').nth(1).click();
  await pressed(cell(page, 'Kick', 1, 1), true);
  await reopen(page);
  await section(page, 'Verse').first().click();
  await pressed(cell(page, 'Kick', 1, 1), false);

  await button(page, 'Back to the style\'s beat').click();
  await pressed(cell(page, 'Kick', 1, 1), true);
  await expect(page.getByText('✏️ Edited')).toBeHidden();
});

test('this section can be played alone, over and over', async ({ page }) => {
  await openApp(page);
  await section(page, 'Bridge').click();
  await choose(page, /^This section$/);
  await button(page, 'Play').click();
  await expect(page.getByText('Bridge · bar 1 of 8')).toBeVisible();
  await expectSound(page);
});
