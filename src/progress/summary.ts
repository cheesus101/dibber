/** Works out where the learner has got to from the list of events. */
import type { LessonCard } from '../content/schema.ts';
import type { LogEvent } from './log.ts';

/** Events from the latest time this lesson was started. */
export function latestVisit(events: LogEvent[], lesson: string): LogEvent[] {
  const own = events.filter((event) => event.lesson === lesson);
  return own.slice(own.findLastIndex((event) => event.kind === 'start') + 1);
}

export interface LessonProgress {
  finished: boolean;
  /** Steps done in a visit that was left partway, otherwise 0. */
  done: number;
  /** The step to carry on from. */
  resumeAt: number;
}

export function lessonProgress(events: LogEvent[], card: Pick<LessonCard, 'id' | 'steps'>): LessonProgress {
  const finished = events.some((event) => event.lesson === card.id && event.kind === 'finish');
  const visit = latestVisit(events, card.id);
  const done = new Set(visit.flatMap((event) => (event.kind === 'done' ? [event.step] : [])));
  const next = card.steps.findIndex((step) => !done.has(step));
  if (visit.some((event) => event.kind === 'finish') || next < 0) return { finished, done: 0, resumeAt: 0 };
  return { finished, done: card.steps.length - card.steps.filter((step) => !done.has(step)).length, resumeAt: next };
}

const dayNumber = (date: Date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);

/** Days in a row with at least one step done. If nothing is done yet today, the run up to yesterday still shows. */
export function streak(events: LogEvent[], now = new Date()): number {
  const days = new Set(events.flatMap((event) => (event.kind === 'done' ? [dayNumber(new Date(event.at))] : [])));
  let day = dayNumber(now);
  if (!days.has(day)) day -= 1;
  let count = 0;
  while (days.has(day - count)) count += 1;
  return count;
}

/** The learner's own program from an earlier step, for projects that build on it. */
export function programFrom(events: LogEvent[], lesson: string, step: string): string | undefined {
  return events.reduce<string | undefined>(
    (latest, event) => (event.kind === 'done' && event.lesson === lesson && event.step === step ? (event.code ?? latest) : latest),
    undefined,
  );
}
