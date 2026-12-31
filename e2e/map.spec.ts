import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { button, lesson, next, openLesson, playStep, selectAll } from './play.ts';

const spot = (page: import('@playwright/test').Page) => page.getByRole('button', { name: new RegExp(`^${lesson.title}, lesson 1`) });

test('the back button returns to the map, and the map remembers', async ({ page }) => {
  await openLesson(page);
  await playStep(page, lesson.steps[0]!, { mistakes: false });
  await next(page);
  await page.goBack();
  await expect(spot(page)).toHaveAccessibleName(/started$/);
  await expect(page.getByText('1 day', { exact: true })).toBeVisible();
  await button(page, 'Carry on').click();
  await expect(page.locator(`[data-step="${lesson.steps[1]!.id}"]`)).toBeVisible();
  await button(page, 'Leave lesson').click();
  await button(page, 'Start over').click();
  await expect(page.locator(`[data-step="${lesson.steps[0]!.id}"]`)).toBeVisible();
});

test('progress can be saved on one device and added to another', async ({ page, browser, contextOptions, baseURL }, info) => {
  await openLesson(page);
  await playStep(page, lesson.steps[0]!, { mistakes: false });
  await next(page);
  await button(page, 'Leave lesson').click();
  await button(page, 'Your progress').click();
  const saving = page.waitForEvent('download');
  await button(page, 'Save a copy').click();
  const path = info.outputPath('copy.json');
  await (await saving).saveAs(path);
  expect(JSON.parse(await readFile(path, 'utf8')).events.length).toBeGreaterThan(1);

  const other = await (await browser.newContext({ ...contextOptions, baseURL })).newPage();
  await other.goto('./');
  await expect(spot(other)).toHaveAccessibleName(/not started$/);
  await button(other, 'Your progress').click();
  await other.getByLabel('Add a copy').setInputFiles({ name: 'holiday.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(other.getByRole('dialog').getByRole('status')).toContainText('isn’t a Dibber');
  await other.getByLabel('Add a copy').setInputFiles(path);
  await expect(other.getByRole('dialog').getByRole('status')).toContainText('Your map is up to date');
  await other.keyboard.press('Escape');
  await expect(other.getByRole('dialog')).toHaveCount(0);
  await expect(spot(other)).toHaveAccessibleName(/started$/);
  await expect(button(other, 'Carry on')).toBeVisible();
  await other.context().close();
});

test('names from the question can be tapped in rather than typed', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'touch screens only');
  await openLesson(page);
  for (const step of lesson.steps.slice(0, -1)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  await selectAll(page);
  const names = page.getByRole('toolbar', { name: 'Names and text you can use' });
  const asked = [...lesson.steps.at(-1)!.prompt.matchAll(/`(\w+)`/g)].map((match) => match[1]!);
  expect(asked.length).toBeGreaterThan(0);
  for (const name of asked) {
    await names.getByRole('button', { name, exact: true }).tap();
    await button(page, 'equals').tap();
    await page.keyboard.type('7');
    await page.keyboard.press('Enter');
  }
  await names.getByRole('button', { name: 'print', exact: true }).tap();
  await names.getByRole('button', { name: asked[0]!, exact: true }).tap();
  await expect(page.locator('.cm-content')).toContainText(`print(${asked[0]})`);
  await expect(page.getByRole('textbox', { name: 'Your program' })).toBeFocused();
  await button(page, 'Run').click();
  await expect(page.locator('.screen')).toHaveText(/^7\s*$/);
});
