/** Takes a picture of every screen, for looking over by eye. Run with: npm run pictures */
import { test } from '@playwright/test';
import { button, lesson, next, openLesson, playStep, type Shot } from './play.ts';

test.skip(!process.env.PICTURES, 'only when asked for');

for (const theme of ['light', 'dark'] as const) {
  test(`pictures in ${theme} mode`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    let count = 0;
    const shot = (step: string): Shot => async (moment) => {
      const number = String(count++).padStart(2, '0');
      await page.screenshot({ path: `pictures/${info.project.name}-${theme}/${number}-${step}-${moment}.png`, scale: 'css' });
    };
    await page.goto('./');
    await page.waitForLoadState('networkidle');
    await shot('home')('start');
    await openLesson(page);
    for (const step of lesson.steps) {
      await playStep(page, step, { shot: shot(step.id) });
      await next(page);
    }
    await shot('finish')('end');
    await button(page, 'Back to the garden').click();
    await shot('home')('after');
  });
}
