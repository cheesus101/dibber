import { expect, test } from '@playwright/test';
import { button, feedback, lesson, next, openLesson, playStep, selectAll, typeProgram } from './play.ts';
import { correctAttempts } from '../src/engine/program.ts';
import type { StepOf } from '../src/content/schema.ts';

const last = lesson.steps.at(-1) as StepOf<'write'>;

test('a program that never ends is stopped, and Python comes back', async ({ page }) => {
  await openLesson(page);
  for (const step of lesson.steps.slice(0, -1)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  await typeProgram(page, 'print("before")\nwhile True:\n    print("again")');
  await button(page, 'Check').click();

  // The page still responds while the program is stuck.
  await page.waitForTimeout(500);
  await expect(button(page, 'Running…')).toBeVisible();
  const before = await page.locator('html').getAttribute('data-theme');
  await button(page, /Switch to/).click({ timeout: 1000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before!, { timeout: 1000 });

  await expect(feedback(page)).toContainText('still going after 5 seconds');
  await expect(page.locator('.screen')).toContainText('before');

  await typeProgram(page, correctAttempts(last)[0] as string);
  await button(page, 'Check').click();
  await expect(feedback(page)).toContainText('That’s it');
});

test('code can be typed by hand and with the symbol keys', async ({ page, hasTouch }) => {
  await openLesson(page);
  for (const step of lesson.steps.slice(0, -1)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  await selectAll(page);
  // Brackets and quotes close themselves, and typing the closing one steps over it.
  const type = (text: string) => page.keyboard.type(text, { delay: 40 });
  const enter = () => page.keyboard.press('Enter').then(() => page.waitForTimeout(300));
  await type('word = "hello"');
  await enter();
  await type('print(word)');
  if (hasTouch) {
    await enter();
    await type('print');
    await button(page, 'open bracket').tap();
    await type('3');
    await button(page, 'asterisk').tap();
    await type('4');
    await button(page, 'close bracket').tap();
    await expect(page.getByRole('textbox', { name: 'Your program' })).toBeFocused();
  }
  await button(page, 'Run').click();
  await expect(page.locator('.screen')).toHaveText(hasTouch ? /^hello\s+12\s*$/ : /^hello\s*$/);
});

test('the lesson works without a connection after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can go offline with a service worker in tests');
  await page.goto('./');
  await expect
    .poll(() => page.evaluate(async () => {
      const names = await caches.keys();
      const python = names.find((name) => name.startsWith('dibber-python-'));
      return python ? (await (await caches.open(python)).keys()).length : 0;
    }))
    .toBe(5);
  await context.setOffline(true);
  await page.reload();
  await openLesson(page);
  await playStep(page, lesson.steps[0]!);
  await next(page);
  await playStep(page, lesson.steps[1]!);
});

test('the lesson can be played with only a keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'laptops only');
  await page.goto('./');
  const tabTo = async (name: string | RegExp) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      if (await button(page, name).first().evaluate((e) => e === document.activeElement)) return;
    }
    throw new Error(`Couldn’t reach ${name} with Tab`);
  };
  await tabTo('Start lesson 1');
  await page.keyboard.press('Enter');

  // Choices: arrow keys move between them, Enter checks.
  const first = lesson.steps[0] as StepOf<'predict'>;
  await page.locator('.choice input').first().focus();
  for (let i = 0; i < first.choices!.indexOf(first.answer); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(button(page, 'Continue')).toBeFocused();
  await page.keyboard.press('Enter');

  await playStep(page, lesson.steps[1]!, { mistakes: false });
  await expect(button(page, 'Continue')).toBeFocused();
  await page.keyboard.press('Enter');

  // A typed answer is ready to type into straight away.
  await expect(page.getByLabel('It prints')).toBeFocused();
  await page.keyboard.type((lesson.steps[2] as StepOf<'predict'>).answer);
  await page.keyboard.press('Enter');
  await expect(button(page, 'Continue')).toBeFocused();
  await page.keyboard.press('Enter');

  // Lines move with their arrow buttons, and focus follows the line.
  const rows = page.locator('.sortable-row');
  const bottom = await rows.last().getAttribute('data-line');
  await rows.last().getByRole('button', { name: /Move up/ }).focus();
  await page.keyboard.press('Enter');
  await expect(rows.nth(2)).toHaveAttribute('data-line', bottom!);
  await expect(rows.nth(2).getByRole('button', { name: /Move up/ })).toBeFocused();

  // The editor can be left with Esc, then Tab.
  for (const step of lesson.steps.slice(3, 5)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  const editor = page.getByRole('textbox', { name: 'Your program' });
  await editor.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
});

test('lines can be dragged into place', async ({ page }) => {
  await openLesson(page);
  for (const step of lesson.steps.slice(0, 3)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  const rows = page.locator('.sortable-row');
  const moved = await rows.first().getAttribute('data-line');
  const from = (await rows.first().locator('.grip').boundingBox())!;
  const to = (await rows.last().boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + to.height - 5, { steps: 12 });
  await page.mouse.up();
  await expect(rows.last()).toHaveAttribute('data-line', moved!);
});
