const { test, expect } = require('@playwright/test');
const { openApp, button, expectSound } = require('./helpers');

test.use({ serviceWorkers: 'allow' });

test('after one visit it opens, plays and exports without a network', async ({ page, context }) => {
  // The app has no offline copy at 127.0.0.1, to keep out of the way of development.
  await openApp(page, `http://drum.localhost:${process.env.TEST_PORT}/`);
  await page.evaluate(() => navigator.serviceWorker.ready); // the offline copy is saved
  await context.setOffline(true);
  await page.reload();
  await button(page, 'Play').click();
  await expectSound(page);
  await button(page, 'Stop').click();
  await button(page, 'Export').click();
  await page.locator('label').filter({ hasText: 'This section (Intro)' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Download').click()]);
  expect(file.suggestedFilename()).toBe('untitled-song-intro-rock-112bpm.mp3');
});
