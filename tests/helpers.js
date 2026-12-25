const { expect } = require('@playwright/test');
const { listen, loudness } = require('./listen');

async function openApp(page, at = '/') {
  await listen(page);
  await page.goto(at);
}

/** Come back later. Changes are saved a quarter of a second after they are made. */
async function reopen(page) {
  await page.waitForTimeout(400);
  await page.reload();
}

const button = (page, name) => page.getByRole('button', { name, exact: true });

/** Pick an option in a row of choices, or tick a box, by the words on it. */
const choose = (page, name) => page.locator('label').filter({ hasText: name, visible: true }).click();

/** The song, as a list of its sections: ['Intro, 4 bars', 'Verse, 8 bars'...]. */
const sections = (page) => page.getByRole('list', { name: 'Song sections' }).getByRole('button', { name: /, \d+ bars?/ });
const section = (page, name) => page.getByRole('list', { name: 'Song sections' }).getByRole('button', { name: new RegExp(`^${name}, `) });

const names = async (page) => (await sections(page).evaluateAll((list) => list.map((b) => b.getAttribute('aria-label').split(',')[0]))).join(' ');

/** A square of the grid: cell(page, 'Kick', 1, 2) is the second step of bar 1. */
const cell = (page, drum, bar, step) => button(page, `${drum}, bar ${bar}, step ${step}`);

// The app makes its drum sounds before the first one is heard, which takes a busy computer a while.
const expectSound = (page) => expect.poll(() => loudness(page), { message: 'the app should be heard', timeout: 20000 }).toBeGreaterThan(0.02);
const expectSilence = (page) => expect.poll(() => loudness(page), { message: 'the app should be silent' }).toBeLessThan(0.001);

module.exports = { openApp, reopen, button, choose, sections, section, names, cell, expectSound, expectSilence };
