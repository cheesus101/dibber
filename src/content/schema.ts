/**
 * The lesson format. Every file in content/lessons is checked against this
 * when the app is built and when the tests run, so a bad lesson never ships.
 *
 * Only build scripts and tests import the values here. The app itself imports
 * the types, which keeps the validator out of the browser bundle.
 */
import { z } from 'zod';
import { SKILLS, type Skill } from './skills.ts';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use lower-case words joined by hyphens');
const prose = z.string().trim().min(1);
const code = z.string().min(1).transform((s) => s.replace(/\s+$/, ''));

export type PyValue = string | number | boolean | null | PyValue[] | { [key: string]: PyValue };
const pyValue: z.ZodType<PyValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(pyValue), z.record(z.string(), pyValue)]),
);

const hints = z.strictObject({
  /** Level 1: points at where to look. */
  nudge: prose,
  /** Level 2: says what is going on, but not the answer. */
  clue: prose,
  /** Level 3: talks through the answer. The app shows the answer itself beside it. */
  worked: prose,
});

const base = {
  id,
  /** Which idea this practises. Must be listed in content/course.yaml. */
  concept: id,
  /** What the learner is asked to do, before any teaching. */
  prompt: prose,
  /** Why it works. Shown only once they have got it. */
  explain: prose,
  hints,
};

/** A check on what a program does. Never on how it is written. */
const testSpec = z
  .strictObject({
    /** Shown to the learner beside a tick or a cross. */
    name: prose,
    /** Swaps in different starting values, which catches typed-in answers. */
    given: z.record(z.string(), pyValue).optional(),
    /** What input() returns, in order. */
    inputs: z.array(z.string()).optional(),
    output: z.string().optional(),
    /** Compare output character by character. Otherwise 30 and 30.0 match. */
    exact: z.boolean().optional(),
    vars: z.record(z.string(), pyValue).optional(),
    call: z.string().optional(),
    returns: pyValue.optional(),
  })
  .refine((t) => t.output !== undefined || t.vars !== undefined || t.call !== undefined, 'a test must check something')
  .refine((t) => (t.call === undefined) === (t.returns === undefined), 'call and returns go together');

/** All the conditions given must hold. */
const codeCondition = z
  .strictObject({
    error: z.string().optional(),
    /** Pattern to find in the error message. */
    message: z.string().optional(),
    output: z.string().optional(),
    vars: z.record(z.string(), pyValue).optional(),
    /** Pattern to find in the program, ignoring comments. */
    code: z.string().optional(),
    /** The program never ended. Only `code` can be used beside this. */
    stopped: z.literal(true).optional(),
  })
  .refine((c) => Object.keys(c).length > 0, 'give at least one condition');

const codeMisconception = <T extends z.ZodType>(example: T) =>
  z.strictObject({
    when: codeCondition,
    say: prose,
    /** A wrong attempt that should trigger this message. The tests try it. */
    example,
  });

const answerMisconception = z.strictObject({ answer: z.string(), say: prose });

const predict = z.strictObject({
  type: z.literal('predict'),
  ...base,
  code,
  /** What the program really prints. The tests run it to make sure. */
  answer: z.string(),
  /** Leave out to have the learner type their answer. */
  choices: z.array(z.string()).min(3).max(5).optional(),
  misconceptions: z.array(answerMisconception).min(1),
});

const trace = z.strictObject({
  type: z.literal('trace'),
  ...base,
  code,
  /** Pauses where the learner says what will happen before the line runs. */
  asks: z
    .array(
      z.strictObject({
        line: z.number().int().positive(),
        /** Which time the line is reached, for loops. */
        visit: z.number().int().positive().default(1),
        /** The variable to predict. Leave out to ask what the line prints. */
        variable: z.string().optional(),
        question: prose,
        misconceptions: z.array(answerMisconception).min(1),
      }),
    )
    .min(1),
});

const order = z.array(z.number().int().nonnegative());
const arrange = z.strictObject({
  type: z.literal('arrange'),
  ...base,
  /** The lines in a working order. */
  lines: z.array(z.string()).min(3).max(6),
  /** The shuffled order shown at first, as positions in `lines`. */
  start: order,
  /** Other working orders. Any order that passes the tests is accepted. */
  alsoWorks: z.array(order).default([]),
  tests: z.array(testSpec).min(1),
  misconceptions: z.array(codeMisconception(order)).min(1),
});

const gaps = z.record(z.string(), z.string());
const fill = z.strictObject({
  type: z.literal('fill'),
  ...base,
  /** Code with gaps written as [[name]]. */
  template: code,
  /** Different correct ways to fill the gaps. The first is the worked solution. */
  solutions: z.array(gaps).min(2),
  tests: z.array(testSpec).min(2),
  misconceptions: z.array(codeMisconception(gaps)).min(1),
});

const editorStep = {
  ...base,
  /** Different correct programs. The first is the worked solution. */
  solutions: z.array(code).min(2),
  tests: z.array(testSpec).min(2),
  misconceptions: z.array(codeMisconception(code)).min(1),
};
const fix = z.strictObject({ type: z.literal('fix'), ...editorStep, starter: code });
const write = z.strictObject({
  type: z.literal('write'),
  ...editorStep,
  /** May be empty. Ends with a blank line, ready to type on. */
  starter: z.string().default('').transform((s) => (s.trim() ? s.trimEnd() + '\n' : '')),
  /** Start from the learner's own program from the step before, for building up a project. */
  continues: z.boolean().default(false),
});

const plot = z
  .string()
  .transform((s) => s.trim())
  .refine((s) => /^[.#o<>^v\n]+$/.test(s), 'use only . # o and one of < > ^ v')
  .refine((s) => s.match(/[<>^v]/g)?.length === 1, 'needs exactly one Dibber')
  .refine((s) => s.includes('o'), 'needs at least one spot to plant')
  .refine((s) => new Set(s.split('\n').map((row) => row.length)).size === 1, 'every row must be the same length');

/** Guide Dibber round a plot, planting every marked spot. */
const grid = z.strictObject({
  type: z.literal('grid'),
  ...base,
  /** May be empty, as in `write`. */
  starter: z.string().default('').transform((s) => (s.trim() ? s.trimEnd() + '\n' : '')),
  /** Listed beside the plot. The others still work if the learner tries them. */
  skills: z.array(z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]])).min(1),
  /** The same program has to work on every plot. See `run_plot` in runner.py for the characters. */
  plots: z.array(plot).min(1).max(3),
  /** Most lines of code allowed, to make repeating worthwhile. Say so in the prompt. */
  room: z.number().int().positive().optional(),
  solutions: z.array(code).min(2),
  misconceptions: z
    .array(
      z.strictObject({
        when: z
          .strictObject({
            error: z.string().optional(),
            message: z.string().optional(),
            code: z.string().optional(),
            halted: z.enum(['rock', 'edge', 'battery']).optional(),
            missed: z.boolean().optional(),
            stray: z.boolean().optional(),
          })
          .refine((c) => Object.keys(c).length > 0, 'give at least one condition'),
        say: prose,
        example: code,
      }),
    )
    .min(1),
});

export const stepSchema = z.discriminatedUnion('type', [predict, trace, arrange, fill, fix, write, grid]);

export const lessonSchema = z
  .strictObject({
    id,
    /** A project ends a unit: one program, built up over a few steps. */
    kind: z.enum(['lesson', 'project']).default('lesson'),
    title: prose,
    minutes: z.number().int(),
    /** The single idea the lesson teaches, or what the project makes. */
    idea: prose,
    steps: z.array(stepSchema),
    recap: z.array(prose).min(2).max(4),
  })
  .superRefine((lesson, context) => {
    const [size, time] = lesson.kind === 'project' ? [[3, 8], [10, 20]] : [[6, 10], [5, 10]];
    const within = (value: number, [low, high]: number[]) => value >= low! && value <= high!;
    if (!within(lesson.steps.length, size!)) context.addIssue(`a ${lesson.kind} has ${size!.join(' to ')} steps`);
    if (!within(lesson.minutes, time!)) context.addIssue(`a ${lesson.kind} takes ${time!.join(' to ')} minutes`);
  });

export const courseSchema = z.strictObject({
  units: z
    .array(
      z.strictObject({
        id,
        title: prose,
        /** How many lessons the unit will have, not counting its project. */
        planned: z.number().int().positive(),
        /** Lesson ids in order. The project comes last. */
        lessons: z.array(id),
      }),
    )
    .min(1),
  /** Concept tag to the plain name shown to the learner. */
  concepts: z.record(id, prose),
});

export type Lesson = z.infer<typeof lessonSchema>;
export type Course = z.infer<typeof courseSchema>;
/** What the course map needs to know about a lesson, without loading all of it. */
export type LessonCard = Pick<Lesson, 'id' | 'kind' | 'title' | 'minutes'> & { steps: string[] };
export type CourseMap = Omit<Course, 'units'> & {
  units: (Omit<Course['units'][number], 'lessons'> & { lessons: LessonCard[] })[];
};
export type Step = z.infer<typeof stepSchema>;
export type StepOf<T extends Step['type']> = Extract<Step, { type: T }>;
export type CodeStep = StepOf<'arrange' | 'fill' | 'fix' | 'write'>;
export type TestSpec = z.infer<typeof testSpec>;
export type Ask = StepOf<'trace'>['asks'][number];
