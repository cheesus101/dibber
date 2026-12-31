import { expect, test } from '@playwright/test';
import type { StepOf } from '../src/content/schema.ts';
import { button, lesson, next, openLesson, playStep } from './play.ts';

test('the whole lesson can be played, mistakes and all', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => {
    // Safari points out a viewport setting that is only for Android. It does no harm.
    if (message.type() === 'error' && !message.text().includes('interactive-widget')) problems.push(message.text());
  });

  await openLesson(page);
  for (const [index, step] of lesson.steps.entries()) {
    await expect(page.getByRole('progressbar', { name: 'Lesson progress' })).toHaveAttribute('aria-valuenow', String(index + 1));
    await playStep(page, step);
    await next(page);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lesson 1 is in the ground');
  await expect(page.getByText(`All ${lesson.steps.length} steps done.`)).toBeVisible();
  await button(page, 'Back to the garden').click();
  await expect(button(page, 'Do it again')).toBeVisible();
  expect(problems).toEqual([]);
});

test('a lesson left halfway can be carried on after closing the page', async ({ page }) => {
  await openLesson(page);
  await playStep(page, lesson.steps[0]!, { mistakes: false });
  await next(page);
  await expect(page.locator(`[data-step="${lesson.steps[1]!.id}"]`)).toBeVisible();
  const second = page.locator(`[data-step="${lesson.steps[1]!.id}"]`);
  await page.reload();
  await expect(second).toBeVisible();
  await page.goto('./');
  await expect(page.getByText(`1 of ${lesson.steps.length} steps`)).toBeVisible();
  await button(page, 'Carry on').click();
  await expect(second).toBeVisible();
});

test('a question stays in view after a wrong answer', async ({ page }) => {
  await openLesson(page);
  await playStep(page, lesson.steps[0]!, { mistakes: false });
  await next(page);
  const step = lesson.steps[1] as StepOf<'trace'>;
  await playStep(page, step, {
    shot: async (moment) => {
      if (moment === 'wrong') await expect(page.getByLabel('Your answer')).toBeInViewport({ ratio: 1 });
    },
  });
});

test('hints arrive one level at a time', async ({ page }) => {
  await openLesson(page);
  const { hints } = lesson.steps[0]!;
  await expect(page.locator('.hint')).toHaveCount(0);
  await button(page, 'Hint').click();
  await expect(page.locator('.hint')).toHaveCount(1);
  await button(page, 'Bigger clue').click();
  await button(page, 'Solution').click();
  await expect(page.locator('.hint')).toHaveCount(3);
  await expect(page.locator('.hint').first()).toContainText(hints.nudge.slice(0, 20));
  await expect(page.locator('.solution')).toBeVisible();
});
