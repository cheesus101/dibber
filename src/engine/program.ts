/** Turns whatever the learner did in a step into a Python program to run. */
import type { CodeStep, Lesson, Step, StepOf } from '../content/schema.ts';

export type Attempt = string | number[] | Record<string, string>;

export type TemplatePart = { text: string } | { gap: string };

export function splitTemplate(template: string): TemplatePart[] {
  return template
    .split(/(\[\[\w+\]\])/)
    .filter((part) => part !== '')
    .map((part) => {
      const gap = /^\[\[(\w+)\]\]$/.exec(part)?.[1];
      return gap ? { gap } : { text: part };
    });
}

export const gapNames = (step: StepOf<'fill'>) =>
  splitTemplate(step.template).flatMap((part) => ('gap' in part ? [part.gap] : []));

export function toProgram(step: CodeStep, attempt: Attempt): string {
  switch (step.type) {
    case 'arrange':
      return (attempt as number[]).map((index) => step.lines[index]).join('\n');
    case 'fill':
      return splitTemplate(step.template)
        .map((part) => ('gap' in part ? ((attempt as Record<string, string>)[part.gap] ?? '') : part.text))
        .join('');
    default:
      return attempt as string;
  }
}

export function startingAttempt(step: CodeStep): Attempt {
  switch (step.type) {
    case 'arrange':
      return step.start;
    case 'fill':
      return Object.fromEntries(gapNames(step).map((name) => [name, '']));
    default:
      return step.starter;
  }
}

/** A step as the learner first sees it. Some carry on from the program written in the step before. */
export function startingStep(lesson: Lesson, index: number, own?: string): Step {
  const step = lesson.steps[index]!;
  if (step.type !== 'write' || !step.continues) return step;
  const before = lesson.steps[index - 1];
  const program = own ?? (before?.type === 'write' ? before.solutions[0]! : '');
  return { ...step, starter: `${program.trimEnd()}\n` };
}

export function correctAttempts(step: CodeStep): Attempt[] {
  if (step.type === 'arrange') return [step.lines.map((_, index) => index), ...step.alsoWorks];
  return step.solutions;
}
