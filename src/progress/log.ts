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
  /** `code` is the program that passed, so a project can build on it. */
  | { kind: 'done'; step: string; code?: string }
);
type WithoutMeta<T> = T extends unknown ? Omit<T, 'id' | 'at'> : never;

const KEY = 'dibber.log.v1';

/** Checks one saved event, because an imported file could hold anything. */
export function isEvent(value: unknown): value is LogEvent {
  if (typeof value !== 'object' || value === null) return false;
  const event = value as Record<string, unknown>;
  const text = (...names: string[]) => names.every((name) => typeof event[name] === 'string');
  if (!text('id', 'at', 'lesson', 'kind') || Number.isNaN(Date.parse(event.at as string))) return false;
  switch (event.kind) {
    case 'start':
    case 'finish':
      return true;
    case 'done':
      return text('step') && (event.code === undefined || text('code'));
    case 'attempt':
      return text('step', 'concept') && typeof event.correct === 'boolean';
    case 'hint':
      return text('step', 'concept') && typeof event.level === 'number';
    default:
      return false;
  }
}

/** Joins two logs. Each event has its own id, so nothing is lost or counted twice. */
export function merge(mine: LogEvent[], theirs: LogEvent[]): LogEvent[] {
  const all = new Map([...theirs, ...mine].map((event) => [event.id, event]));
  return [...all.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

function read(): LogEvent[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isEvent) : [];
  } catch {
    return [];
  }
}

let events = read();
export const allEvents = () => events;

function save(next: LogEvent[]) {
  events = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(events));
  } catch {
    // Storage is full or blocked. The lesson still works, it just isn't remembered.
  }
}

export function record(event: WithoutMeta<LogEvent>) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  // Another tab may have saved something since, so join with that rather than replace it.
  save([...merge(events, read()), { id, at: new Date().toISOString(), ...event } as LogEvent]);
}

export function exportText(): string {
  return JSON.stringify({ app: 'dibber', version: 1, exported: new Date().toISOString(), events }, null, 1);
}

/** Adds a saved copy to what's here. Returns how many events were new. */
export function importText(text: string): number {
  let data: { app?: unknown; version?: unknown; events?: unknown };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new Error('That file isn’t a Dibber progress file.');
  }
  if (data?.app !== 'dibber' || !Array.isArray(data.events)) throw new Error('That file isn’t a Dibber progress file.');
  if (data.version !== 1) throw new Error('That file comes from a newer version of Dibber. Reload this page, then try again.');
  const good = data.events.filter(isEvent);
  if (good.length < data.events.length) throw new Error('That file is damaged, so nothing was changed.');
  const before = events.length;
  save(merge(events, good));
  return events.length - before;
}
