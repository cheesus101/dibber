/**
 * Everything the learner does, as a list of events kept in the browser.
 *
 * A list can be merged with one from another device without losing anything,
 * and spaced repetition can be worked out from it later.
 */
export type LogEvent = { id: string; at: string; lesson: string } & (
  | { kind: 'start' | 'finish' }
  | { kind: 'attempt'; step: string; concept: string; correct: boolean; say?: string }
  | { kind: 'hint'; step: string; concept: string; level: number }
  | { kind: 'done'; step: string }
);
type WithoutMeta<T> = T extends unknown ? Omit<T, 'id' | 'at'> : never;

const KEY = 'dibber.log.v1';

function read(): LogEvent[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? (saved as LogEvent[]) : [];
  } catch {
    return [];
  }
}

let events = read();

export function record(event: WithoutMeta<LogEvent>) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  events = [...events, { id, at: new Date().toISOString(), ...event } as LogEvent];
  try {
    localStorage.setItem(KEY, JSON.stringify(events));
  } catch {
    // Storage is full or blocked. The lesson still works, it just isn't remembered.
  }
}

/** Events from the latest time this lesson was started. */
export function latestVisit(lesson: string): LogEvent[] {
  const own = events.filter((event) => event.lesson === lesson);
  return own.slice(own.findLastIndex((event) => event.kind === 'start') + 1);
}

export const hasFinished = (lesson: string) => events.some((event) => event.lesson === lesson && event.kind === 'finish');

/** How many steps are done in a visit that hasn't been finished, or 0. */
export function stepsDone(lesson: string): number {
  const visit = latestVisit(lesson);
  if (visit.some((event) => event.kind === 'finish')) return 0;
  return visit.filter((event) => event.kind === 'done').length;
}
