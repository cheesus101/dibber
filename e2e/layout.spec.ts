import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { lesson, lessons, next, openAt, openLesson, playStep } from './play.ts';

/** Nothing runs off the side, and everything is big enough to tap. */
async function fits(page: Page, where: string) {
  const spill = await page.evaluate(() => {
    const edge = document.documentElement.clientWidth;
    const scrolls = (element: Element | null): boolean =>
      !!element && (['auto', 'scroll'].includes(getComputedStyle(element).overflowX) || scrolls(element.parentElement));
    return [...document.querySelectorAll('main *, header *, footer *')]
      .filter((e) => !e.closest('svg, .keys, .visually-hidden') && e.getBoundingClientRect().right > edge + 1 && !scrolls(e.parentElement))
      .map((e) => `${e.tagName}.${e.className}`);
  });
  expect(spill, `${where}: nothing runs off the side`).toEqual([]);

  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, input:not([type=radio])')]
      .filter((e) => e.offsetParent && (e.offsetHeight < 40 || e.offsetWidth < 40))
      .map((e) => e.getAttribute('aria-label') ?? e.textContent),
  );
  expect(small, `${where}: everything is big enough to tap`).toEqual([]);
}

async function inspect(page: Page, where: string) {
  await fits(page, where);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `${where}: accessible`).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test(`every screen fits and is accessible in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('./');
    await inspect(page, 'home');
    await openLesson(page);
    for (const step of lesson.steps) {
      await playStep(page, step, { shot: (moment) => inspect(page, `${step.id}, ${moment}`) });
      await next(page);
    }
    await inspect(page, 'finish');
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`puzzles fit and are accessible in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const puzzles = lessons.flatMap((other) => other.steps.flatMap((step) => (step.type === 'grid' ? [{ other, step }] : [])));
    // One with a single plot, and one with several.
    for (const several of [false, true]) {
      const { other, step } = puzzles.findLast(({ step }) => step.plots.length > 1 === several)!;
      await openAt(page, other, step);
      await playStep(page, step, { shot: (moment) => inspect(page, `${step.id}, ${moment}`) });
    }
  });
}

for (const other of lessons) {
  test(`every step of ${other.id} fits the smallest phone`, async ({ page }, info) => {
    test.skip(info.project.name !== 'small-phone', 'the smallest is the hardest');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const step of other.steps) {
      await openAt(page, other, step);
      await fits(page, step.id);
    }
  });
}

test('the buttons stay on screen when a phone keyboard opens', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'phones only');
  await openLesson(page);
  for (const step of lesson.steps.slice(0, -1)) {
    await playStep(page, step, { mistakes: false });
    await next(page);
  }
  const { width, height } = page.viewportSize()!;
  await page.getByRole('textbox', { name: 'Your program' }).click();
  await page.setViewportSize({ width, height: Math.round(height * 0.55) });
  await expect(page.locator('html')).toHaveClass(/keyboard-open/);
  await expect(page.getByRole('button', { name: 'Check' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'equals' })).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.cm-line').last()).toBeInViewport();
  await page.setViewportSize({ width, height });
  await expect(page.locator('html')).not.toHaveClass(/keyboard-open/);
});
