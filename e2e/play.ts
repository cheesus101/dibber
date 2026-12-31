/** Plays any lesson from its data file, so tests never need answers written into them. */
import { expect, type Page } from '@playwright/test';
import { readLessons } from '../src/content/read.ts';
import type { CodeStep, Lesson, Step, StepOf } from '../src/content/schema.ts';
import { correctAttempts, type Attempt } from '../src/engine/program.ts';

export const lessons: Lesson[] = readLessons().map(({ lesson }) => lesson);
export const lesson = lessons.find(({ id }) => id === 'names-for-values')!;

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
export const feedback = (page: Page) => page.locator('.feedback');
/** Lesson text as it appears on screen, without its formatting marks. */
export const plainText = (text: string) => text.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|\s)\*([^*\s][^*]*)\*/g, '$1$2');

export async function openLesson(page: Page, id = lesson.id) {
  // The first lesson is ready on the map. Others open by their address, as they would from a bookmark.
  await page.goto(id === lesson.id ? './' : `./#${id}`);
  if (id === lesson.id) await button(page, 'Start').click();
}

/** Goes straight to a step, as if the ones before it were done. */
export async function openAt(page: Page, { id, steps }: Lesson, step: Step) {
  const done = steps.slice(0, steps.indexOf(step));
  const event = (kind: string, more = {}) => ({ id: crypto.randomUUID(), at: new Date().toISOString(), lesson: id, kind, ...more });
  const log = [event('start'), ...done.map((before) => event('done', { step: before.id }))];
  await page.goto('./');
  await page.evaluate((events) => localStorage.setItem('dibber.log.v1', events), JSON.stringify(log));
  // Leave first, because changing only the end of an address doesn't load the page again.
  await page.goto('about:blank');
  await page.goto(`./#${id}`);
  await expect(page.locator(`[data-step="${step.id}"]`)).toBeVisible();
}

/** Selects everything the way a phone's "Select All" does. Keyboard shortcuts differ between systems. */
export async function selectAll(page: Page) {
  const editor = page.getByRole('textbox', { name: 'Your program' });
  await editor.click();
  await editor.evaluate((element) => {
    getSelection()!.selectAllChildren(element);
    // Give the editor a moment to notice.
    return new Promise((resolve) => setTimeout(resolve, 100));
  });
}

export async function typeProgram(page: Page, code: string) {
  await selectAll(page);
  // Paste rather than type, so the editor's automatic brackets don't get in the way.
  await page.getByRole('textbox', { name: 'Your program' }).evaluate((element, text) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, code);
  await expect.poll(async () => (await page.locator('.cm-line').allTextContents()).join('\n')).toBe(code);
}

export async function enterAttempt(page: Page, step: CodeStep, attempt: Attempt) {
  if (step.type === 'arrange') {
    const rows = page.locator('.sortable-row');
    for (const [position, line] of (attempt as number[]).entries()) {
      for (;;) {
        const order = await rows.evaluateAll((all) => all.map((row) => Number((row as HTMLElement).dataset.line)));
        const at = order.indexOf(line);
        if (at <= position) break;
        await rows.nth(at).getByRole('button', { name: /Move up/ }).click();
      }
    }
  } else if (step.type === 'fill') {
    for (const [index, text] of Object.values(orderedGaps(step, attempt as Record<string, string>)).entries()) {
      await page.getByLabel(`Gap ${index + 1}`).fill(text);
    }
  } else {
    await typeProgram(page, attempt as string);
  }
}

const orderedGaps = (step: StepOf<'fill'>, values: Record<string, string>) =>
  [...step.template.matchAll(/\[\[(\w+)\]\]/g)].map((match) => values[match[1]!]!);

export type Shot = (name: string) => Promise<void>;
const noShot: Shot = async () => {};

/** Gets one step wrong in a way the lesson knows about, then right. */
export async function playStep(page: Page, step: Step, { mistakes = true, shot = noShot } = {}) {
  await expect(page.locator(`[data-step="${step.id}"]`)).toBeVisible();
  await shot('start');
  const expectSay = async (say: string) => {
    await expect(feedback(page)).toContainText(plainText(say));
    await shot('wrong');
  };

  if (step.type === 'predict') {
    const answer = async (text: string) => {
      if (step.choices) await page.locator('.choice').nth(step.choices.indexOf(text)).click();
      else await page.getByLabel('It prints').fill(text);
      await button(page, 'Check').click();
    };
    if (mistakes) {
      await answer(step.misconceptions[0]!.answer);
      await expectSay(step.misconceptions[0]!.say);
    }
    await answer(step.answer);
  } else if (step.type === 'trace') {
    for (const ask of step.asks) {
      const run = button(page, /^Run line \d+$/);
      for (;;) {
        // The first question may come before any line has run.
        await expect(page.locator('.ask').or(run)).toBeVisible();
        if (await page.locator('.ask').isVisible()) break;
        await expect(run).toBeEnabled();
        const label = await run.textContent();
        await run.click();
        await expect(page.locator('.actions').getByText(label!, { exact: true })).toHaveCount(0);
      }
      if (mistakes) {
        await page.getByLabel('Your answer').fill(ask.misconceptions[0]!.answer);
        await button(page, 'Check').click();
        await expectSay(ask.misconceptions[0]!.say);
      }
      await page.getByLabel('Your answer').fill(await realValue(step, ask));
      await button(page, 'Check').click();
      await expect(page.getByText(plainText(ask.question))).toHaveCount(0);
      await shot('answered');
    }
    while (await button(page, /^Run line/).isVisible()) await button(page, /^Run line/).click();
  } else if (step.type === 'grid') {
    if (mistakes) {
      const mistake = step.misconceptions[0]!;
      await typeProgram(page, mistake.example);
      await button(page, 'Check').click();
      await expectSay(mistake.say);
    }
    await typeProgram(page, step.solutions[0]!);
    await button(page, 'Check').click();
  } else {
    if (mistakes) {
      const mistake = step.misconceptions[0]!;
      await enterAttempt(page, step, mistake.example);
      await button(page, 'Check').click();
      await expectSay(mistake.say);
    }
    await enterAttempt(page, step, correctAttempts(step)[0]!);
    await button(page, 'Check').click();
  }

  await expect(feedback(page)).toContainText('That’s it');
  await expect(feedback(page)).toContainText(plainText(step.explain));
  await shot('right');
}

/** Works out a trace answer the way a learner could: from the values shown so far. */
async function realValue(step: StepOf<'trace'>, ask: StepOf<'trace'>['asks'][number]) {
  const { createRunner } = await import('../tests/python.ts');
  const { askedValue } = await import('../src/engine/mark.ts');
  const reply = await (await (runner ??= createRunner()))('trace', { code: step.code });
  if ('stopped' in reply) throw new Error('The lesson’s own code never finished');
  return askedValue(ask, reply.moments)!.text;
}
let runner: Promise<import('../src/python/protocol.ts').RunPython> | undefined;

export const next = (page: Page) => button(page, /^(Continue|Finish lesson)$/).click();
