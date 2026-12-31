/** Decides whether an attempt is right and, if not, what to say about it. */
import type { Ask, CodeStep, StepOf, TestSpec } from '../content/schema.ts';
import type { Moment, PlotResult, PyError, Problem, RunPython, Shown, TestResult } from '../python/protocol.ts';
import { toProgram, type Attempt } from './program.ts';

export interface Verdict {
  correct: boolean;
  /** What to tell the learner when it is wrong. */
  say?: string;
  /** True when the message came from a misconception written for this step. */
  recognised?: boolean;
}

export interface CodeVerdict extends Verdict {
  output: string;
  error: PyError | null;
  tests: { name: string; passed: boolean; detail?: string }[];
  stopped?: boolean;
}

const tidy = (text: string) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();

/** Same text, or the same number written differently, such as 30 and 30.0. */
function sameAnswer(a: string, b: string) {
  if (a === b) return true;
  const number = /^-?\d+(\.\d+)?$/;
  return number.test(a) && number.test(b) && Number(a) === Number(b);
}

const stripQuotes = (text: string) => /^(['"])(.*)\1$/s.exec(text)?.[2] ?? text;

export function markPredict(step: StepOf<'predict'>, given: string): Verdict {
  const answer = tidy(given);
  const right = tidy(step.answer);
  if (sameAnswer(answer, right)) return { correct: true };
  return wrongAnswer(step.misconceptions, answer, right);
}

function wrongAnswer(list: { answer: string; say: string }[], answer: string, right: string): Verdict {
  const known = list.find((m) => sameAnswer(tidy(m.answer), answer));
  if (known) return { correct: false, say: known.say, recognised: true };
  if (answer.toLowerCase() === right.toLowerCase()) {
    return { correct: false, say: 'So close. Python treats capital and small letters as different, so check yours.' };
  }
  if (stripQuotes(answer) === right) {
    return { correct: false, say: 'Right text, but `print` leaves the quote marks off. They only show Python where text starts and ends.' };
  }
  if (/^print\s*\(/.test(answer)) {
    return { correct: false, say: 'That’s the instruction. Write only what appears on screen when it runs.' };
  }
  return { correct: false, say: 'Not that one. Take the program one line at a time, writing down each name and its value as you go.' };
}

/** What the learner is being asked to predict, read from the real run. */
export function askedValue(ask: Ask, moments: Moment[]): Shown | undefined {
  const at = momentFor(ask, moments);
  if (at < 0) return undefined;
  const before = moments[at]!;
  const after = moments[at + 1];
  if (!after) return undefined;
  if (ask.variable) return after.frames.at(-1)?.vars[ask.variable];
  return { text: after.output.slice(before.output.length).trimEnd(), type: 'output' };
}

export function momentFor(ask: Ask, moments: Moment[]): number {
  let visits = 0;
  return moments.findIndex((moment) => moment.line === ask.line && ++visits === ask.visit);
}

export function markAsk(ask: Ask, moments: Moment[], given: string): Verdict {
  const value = askedValue(ask, moments);
  const answer = tidy(given);
  if (!value) return { correct: false };
  const right = tidy(value.text);
  if (sameAnswer(answer, right)) return { correct: true };
  // For text, accept either kind of quote mark, or none.
  if (value.type === 'str' && stripQuotes(answer) === stripQuotes(right)) return { correct: true };
  return wrongAnswer(ask.misconceptions, answer, right);
}

const withoutComments = (code: string) => code.replace(/#.*$/gm, '');

function meets(when: CodeStep['misconceptions'][number]['when'], result: TestResult, code: string): boolean {
  if (when.stopped) return false;
  const { error, output, values } = result;
  if (when.error !== undefined && error?.type !== when.error) return false;
  if (when.message !== undefined && !new RegExp(when.message).test(error?.message ?? '')) return false;
  if (when.output !== undefined && !sameAnswer(tidy(when.output), tidy(output))) return false;
  if (when.vars && !Object.entries(when.vars).every(([name, value]) => values[name] === value)) return false;
  if (when.code !== undefined && !new RegExp(when.code, 'm').test(withoutComments(code))) return false;
  return true;
}

const list = (names: string[]) => names.map((name) => `\`${name}\``).join(' and ');

function generalMessage(result: TestResult, test: TestSpec, worksElsewhere: boolean): string {
  const { problems, error, output } = result;
  if (error) return `Python stopped with an error${error.line ? ` on line ${error.line}` : ''}. The full message is under your program.`;
  const names = (kind: Problem['kind']) => problems.flatMap((p) => (p.kind === kind && 'name' in p ? [p.name] : []));
  const absent = [...new Set([...names('unassigned'), ...names('missing')])];
  if (absent.length) return `Your program never makes ${absent.length > 1 ? 'variables' : 'a variable'} called ${list(absent)}. Names must match the task exactly.`;
  if (worksElsewhere && test.given) {
    return 'That works for these numbers, but not when the starting values change. Is a result typed in by hand somewhere?';
  }
  if (test.output && !output.trim()) return 'It ran without errors, but nothing appeared on screen. What tells Python to show a value?';
  if (test.output && output.trim().split('\n').length > test.output.trim().split('\n').length) {
    return 'Your program prints more than the task asks for. Which `print` isn’t needed?';
  }
  return 'It ran without errors, but the result isn’t right. Compare what you got with what was expected.';
}

function detail(result: TestResult): string {
  if (result.error) return `Stopped by ${result.error.type}.`;
  return result.problems
    .map((p) => {
      switch (p.kind) {
        case 'error':
          return '';
        case 'unassigned':
        case 'missing':
          return `No variable called \`${p.name}\`.`;
        case 'variable':
          return `\`${p.name}\` should be \`${p.want}\` but was \`${p.got}\`.`;
        case 'returned':
          return `\`${p.call}\` should return \`${p.want}\` but returned \`${p.got}\`.`;
        case 'output':
          return p.got.trim()
            ? `Should print \`${p.want.trim()}\` but printed \`${p.got.trim()}\`.`
            : `Should print \`${p.want.trim()}\` but printed nothing.`;
      }
    })
    .filter((text, index, all) => text && all.indexOf(text) === index)
    .join(' ');
}

export async function markCode(step: CodeStep, attempt: Attempt, run: RunPython): Promise<CodeVerdict> {
  const code = toProgram(step, attempt);
  const reply = await run('test', { code, tests: step.tests });
  if ('stopped' in reply) {
    const known = step.misconceptions.find(({ when }) => when.stopped && new RegExp(when.code ?? '', 'm').test(withoutComments(code)));
    return {
      correct: false,
      stopped: true,
      recognised: !!known,
      say: known?.say ?? 'Your program was still going after 5 seconds, so it was stopped. Something in it probably repeats for ever.',
      output: reply.output,
      error: null,
      tests: step.tests.map((test) => ({ name: test.name, passed: false })),
    };
  }
  const { results } = reply;
  const first = results[0]!;
  const tests = results.map((result, index) => ({
    name: step.tests[index]!.name,
    passed: result.passed,
    detail: result.passed ? undefined : detail(result),
  }));
  const shown = { output: first.output, error: first.error, tests };
  const failing = results.findIndex((result) => !result.passed);
  if (failing < 0) return { correct: true, ...shown };

  const result = results[failing]!;
  const known = step.misconceptions.find((m) => meets(m.when, result, code));
  if (known) return { correct: false, say: known.say, recognised: true, ...shown };
  return { correct: false, say: generalMessage(result, step.tests[failing]!, results.some((r) => r.passed)), ...shown };
}

export interface GridVerdict extends Verdict {
  /** One for each plot. Empty if the program had to be stopped. */
  plots: PlotResult[];
}

const linesOfCode = (code: string) => withoutComments(code).split('\n').filter((line) => line.trim()).length;

export async function markGrid(step: StepOf<'grid'>, code: string, run: RunPython): Promise<GridVerdict> {
  const reply = await run('grid', { code, plots: step.plots });
  if ('stopped' in reply) {
    return { correct: false, plots: [], say: 'Your program was still going after 5 seconds, so it was stopped. A loop in it probably never ends.' };
  }
  const { plots } = reply;
  const failing = plots.findIndex((plot) => !plot.passed);
  if (failing < 0) {
    const lines = linesOfCode(code);
    if (step.room && lines > step.room) {
      return { correct: false, plots, say: `That plants everything, but it takes ${lines} lines and Dibber only has room for ${step.room}. Which lines say the same thing again?` };
    }
    return { correct: true, plots };
  }
  const result = plots[failing]!;
  const known = step.misconceptions.find(({ when }) => {
    if (when.error !== undefined && result.error?.type !== when.error) return false;
    if (when.message !== undefined && !new RegExp(when.message).test(result.error?.message ?? '')) return false;
    if (when.code !== undefined && !new RegExp(when.code, 'm').test(withoutComments(code))) return false;
    if (when.halted !== undefined && result.halted?.by !== when.halted) return false;
    if (when.missed !== undefined && result.missed > 0 !== when.missed) return false;
    if (when.stray !== undefined && result.stray > 0 !== when.stray) return false;
    return true;
  });
  if (known) return { correct: false, plots, say: known.say, recognised: true };
  return { correct: false, plots, say: generalGridMessage(result, code, plots.length > 1 && plots.some((plot) => plot.passed) ? failing + 1 : undefined) };
}

function generalGridMessage(result: PlotResult, code: string, onlyFailsOn?: number): string {
  const { error, halted, missed, stray } = result;
  if (error) return `Python stopped with an error${error.line ? ` on line ${error.line}` : ''}. The full message is under your program.`;
  const bare = /\b(forward|left|right|plant|on_spot|blocked)\b(?!\s*\()/.exec(withoutComments(code))?.[1];
  if (bare) return `\`${bare}\` needs its brackets. Without them Python only looks the name up, and nothing happens.`;
  const where = onlyFailsOn ? `It works on another plot, but not on plot ${onlyFailsOn}. ` : '';
  const line = halted?.line ? ` on line ${halted.line}` : '';
  if (halted?.by === 'battery') return `${where}Dibber’s battery ran flat after 400 moves. A loop in there probably never ends.`;
  if (halted) return `${where}Dibber ${halted.by === 'rock' ? 'bumped into a rock' : 'reached the edge and couldn’t go on'}${line}. Watch where it was facing just before.`;
  if (stray) return `${where}Dibber planted a seed where there’s no mark. Count the squares it moves before each \`plant()\`.`;
  if (missed) return `${where}Dibber left ${missed === 1 ? 'one marked spot' : `${missed} marked spots`} empty. Watch where it goes, then see what’s missing.`;
  return 'Not quite. Watch what Dibber does, one move at a time.';
}
