const { test, expect } = require('@playwright/test');
const { openApp, button } = require('./helpers');

test('ready-made names are translated, your own are left alone', async ({ page }) => {
  await openApp(page);
  await page.getByLabel('Name', { exact: true }).fill('Harbor intro');
  await button(page, 'Settings and mixer').click();
  await page.getByLabel('Language').selectOption('Français');
  await page.getByRole('dialog').getByRole('button', { name: 'Terminé' }).click();
  await expect(page.getByLabel('Nom de la chanson')).toHaveValue('Chanson sans titre');
  await expect(page.getByRole('button', { name: /^Refrain, / }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Harbor intro, / })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Lire', exact: true })).toBeVisible();
});
