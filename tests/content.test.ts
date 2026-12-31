/**
 * Proves every lesson works before it can be published. New lessons are picked
 * up automatically. Failure messages name the step but avoid printing answers.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { readCourse, readLessons } from '../src/content/read.ts';
import type { CodeStep, Lesson, Step, StepOf } from '../src/content/schema.ts';
import { askedValue, markAsk, markCode, markGrid, markPredict, momentFor } from '../src/engine/mark.ts';
import { correctAttempts, gapNames, startingAttempt, startingStep, toProgram } from '../src/engine/program.ts';
import type { Requests, RunPython } from '../src/python/protocol.ts';
import { namesFor } from '../src/ui/names.ts';
import { createRunner } from './python.ts';

const MAX_WORDS_PER_STEP = 60;
const MAX_WORDS_PER_MESSAGE = 40;
const MAX_CODE_WIDTH = 40;

let run: RunPython;
beforeAll(async () => {
  run = await createRunner();
});

const words = (...texts: string[]) => texts.join(' ').split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
const isCodeStep = (step: Step): step is CodeStep => !['predict', 'trace', 'grid'].includes(step.type);

function codeShown(step: Step): string {
  switch (step.type) {
    case 'arrange':
      return step.lines.join('\n');
    case 'fill':
      return step.template;
    case 'fix':
    case 'write':
    case 'grid':
      return step.starter;
    default:
      return step.code;
  }
}

/** The answer shown beside the last hint. */
function workedSolution(step: Step): string {
  if (step.type === 'grid') return step.solutions[0]!;
  return isCodeStep(step) ? toProgram(step, correctAttempts(step)[0]!) : '';
}

function messages(step: Step): string[] {
  const own = step.type === 'trace' ? step.asks.flatMap((ask) => ask.misconceptions) : step.misconceptions;
  return [...own.map((m) => m.say), ...Object.values(step.hints)];
}

const course = readCourse();
const lessons = readLessons();

describe('course', () => {
  test('every lesson file is listed once, and every listed lesson exists', () => {
    const listed = course.units.flatMap((unit) => unit.lessons).sort();
    expect(listed).toEqual(lessons.map(({ lesson }) => lesson.id).sort());
  });

  test('right answers are spread among the choices, so their place gives nothing away', () => {
    const places = lessons.flatMap(({ lesson }) =>
      lesson.steps.flatMap((step) => (step.type === 'predict' && step.choices ? [step.choices.indexOf(step.answer)] : [])),
    );
    for (const place of [0, 1, 2, 3]) {
      const share = places.filter((other) => other === place).length / places.length;
      expect(share, `share of answers in place ${place + 1}`).toBeGreaterThan(0.1);
      expect(share, `share of answers in place ${place + 1}`).toBeLessThan(0.4);
    }
  });

  test('each unit has room for its lessons, and its project comes last', () => {
    const kinds = new Map(lessons.map(({ lesson }) => [lesson.id, lesson.kind]));
    for (const unit of course.units) {
      const order = unit.lessons.map((id) => kinds.get(id));
      expect(order.filter((kind) => kind === 'lesson').length, unit.id).toBeLessThanOrEqual(unit.planned);
      expect(order.slice(0, -1), unit.id).not.toContain('project');
    }
  });

  test('every concept in the list is used by a lesson', () => {
    const used = new Set(lessons.flatMap(({ lesson }) => lesson.steps.map((step) => step.concept)));
    expect(Object.keys(course.concepts).filter((id) => !used.has(id))).toEqual([]);
  });
});

describe('steps that carry on from the last one', () => {
  const carried = lessons.flatMap(({ lesson }) => lesson.steps.flatMap((step, index) => (step.type === 'write' && step.continues ? [[`${lesson.id}: ${step.id}`, lesson, index] as const] : [])));
  test.each(carried)('%s still needs work, whichever way the last step was done', async (_name, lesson, index) => {
    const before = lesson.steps[index - 1];
    if (before?.type !== 'write') throw new Error('it has to follow a write step');
    for (const own of before.solutions) {
      const step = startingStep(lesson, index, own) as StepOf<'write'>;
      expect((await markCode(step, step.starter, run)).correct).toBe(false);
    }
  });
});

describe.each(lessons.map(({ file, lesson }) => [lesson.id, file, lesson] as const))('lesson %s', (id, file, lesson: Lesson) => {
  test('has a file name, step ids and variety that follow the rules', () => {
    expect(file).toBe(`${id}.yaml`);
    const ids = lesson.steps.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
    if (lesson.kind === 'lesson') expect(new Set(lesson.steps.map((step) => step.type)).size).toBeGreaterThanOrEqual(4);
    // Every lesson works up to the learner writing a program.
    expect(['write', 'grid']).toContain(lesson.steps.at(-1)!.type);
  });

  describe.each(lesson.steps.map((step, index) => [step.id, startingStep(lesson, index)] as const))('step %s', (_id, step: Step) => {
    test('keeps to the reading limits', () => {
      const questions = step.type === 'trace' ? step.asks.map((ask) => ask.question) : [];
      expect(words(step.prompt, step.explain, ...questions)).toBeLessThanOrEqual(MAX_WORDS_PER_STEP);
      for (const message of messages(step)) expect(words(message), message).toBeLessThanOrEqual(MAX_WORDS_PER_MESSAGE);
      for (const line of `${codeShown(step)}\n${workedSolution(step)}`.split('\n')) expect(line.length).toBeLessThanOrEqual(MAX_CODE_WIDTH);
    });

    test('uses a concept the course knows', () => {
      expect(Object.keys(course.concepts)).toContain(step.concept);
    });

    if (step.type === 'predict') {
      test('the stated answer is what Python really prints', async () => {
        const reply = (await run('run', { code: step.code })) as Requests['run']['reply'];
        expect(reply.error).toBeNull();
        expect(reply.output.trimEnd() === step.answer).toBe(true);
        expect(markPredict(step, step.answer).correct).toBe(true);
      });

      test('no other answer passes, and each known mistake gets its own feedback', () => {
        expect(markPredict(step, '').correct).toBe(false);
        for (const { answer, say } of step.misconceptions) {
          expect(markPredict(step, answer)).toEqual({ correct: false, say, recognised: true });
        }
        if (step.choices) {
          expect(step.choices).toContain(step.answer);
          const explained = step.misconceptions.map((m) => m.answer);
          expect(step.choices.filter((choice) => choice !== step.answer).sort()).toEqual(explained.sort());
        }
      });
    }

    if (step.type === 'trace') {
      test('runs cleanly, and every question has an answer', async () => {
        const reply = (await run('trace', { code: step.code })) as Requests['trace']['reply'];
        expect(reply.error).toBeNull();
        const positions = step.asks.map((ask) => momentFor(ask, reply.moments));
        expect(positions).toEqual([...positions].sort((a, b) => a - b));
        for (const ask of step.asks) {
          const value = askedValue(ask, reply.moments);
          expect(value?.text).toBeTruthy();
          expect(markAsk(ask, reply.moments, value!.text).correct).toBe(true);
          expect(markAsk(ask, reply.moments, '').correct).toBe(false);
          for (const { answer, say } of ask.misconceptions) {
            expect(markAsk(ask, reply.moments, answer)).toEqual({ correct: false, say, recognised: true });
          }
        }
      });
    }

    if (isCodeStep(step)) {
      test('every reference solution passes', async () => {
        for (const [index, attempt] of correctAttempts(step).entries()) {
          const verdict = await markCode(step, attempt, run);
          expect(verdict.correct, `solution ${index + 1} should pass`).toBe(true);
        }
      });

      test('the unmodified starter fails', async () => {
        expect((await markCode(step, startingAttempt(step), run)).correct).toBe(false);
      });

      test('each known mistake fails and gets its own feedback', async () => {
        for (const [index, { example, say }] of step.misconceptions.entries()) {
          const verdict = await markCode(step, example, run);
          expect(verdict.correct, `mistake ${index + 1} should fail`).toBe(false);
          expect(verdict.say, `mistake ${index + 1} should get its own message`).toBe(say);
        }
      });

      test('results typed in by hand are not accepted', async () => {
        if (step.type === 'arrange') return;
        const { output } = step.tests[0]!;
        if (output === undefined) return;
        const cheat = `print(${JSON.stringify(output.trimEnd())})`;
        const reply = (await run('test', { code: cheat, tests: step.tests })) as Requests['test']['reply'];
        expect(reply.results.every((result) => result.passed)).toBe(false);
      });
    }

    if (step.type === 'grid') gridTests(step);

    if (step.type === 'arrange') {
      test('every order Python accepts is one we know about', async () => {
        const all = permutations(step.lines.map((_, index) => index));
        const working: number[][] = [];
        for (const order of all) if ((await markCode(step, order, run)).correct) working.push(order);
        expect(working.map(String).sort()).toEqual(correctAttempts(step).map(String).sort());
      });
    }

    if (step.type === 'fill') {
      test('gaps and solutions use the same names', () => {
        for (const solution of step.solutions) expect(Object.keys(solution).sort()).toEqual(gapNames(step).sort());
        expect(toProgram(step, step.solutions[0]!)).not.toContain('[[');
      });
      test('the question’s own tap buttons don’t give an answer away', () => {
        const offered = namesFor(step.prompt, '');
        for (const solution of step.solutions) for (const text of Object.values(solution)) expect(offered.includes(text)).toBe(false);
      });
    }
  });
});

function gridTests(step: StepOf<'grid'>) {
  test('every reference solution plants every plot, within the room allowed', async () => {
    for (const [index, solution] of step.solutions.entries()) {
      const { correct, say } = await markGrid(step, solution, run);
      expect(correct, `solution ${index + 1} should pass: ${say}`).toBe(true);
    }
  });
  test('the unmodified starter fails', async () => {
    expect((await markGrid(step, step.starter, run)).correct).toBe(false);
  });
  test('each known mistake fails and gets its own feedback', async () => {
    for (const [index, { example, say }] of step.misconceptions.entries()) {
      const verdict = await markGrid(step, example, run);
      expect(verdict.correct, `mistake ${index + 1} should fail`).toBe(false);
      expect(verdict.say, `mistake ${index + 1} should get its own message`).toBe(say);
    }
  });
  test('the learner is told about any limit on lines', () => {
    if (step.room) expect(step.prompt).toMatch(new RegExp(`\\b(${step.room}|${['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][step.room - 1]})\\b[^.]*lines`));
  });
}

function permutations(items: number[]): number[][] {
  if (items.length < 2) return [items];
  return items.flatMap((item, index) => permutations(items.filter((_, i) => i !== index)).map((rest) => [item, ...rest]));
}
