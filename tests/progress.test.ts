import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { LogEvent } from '../src/progress/log.ts';
import { lessonProgress, programFrom, streak } from '../src/progress/summary.ts';
import { namePieces, namesFor } from '../src/ui/names.ts';

let count = 0;
const at = (day: number, hour = 12) => new Date(2026, 2, day, hour).toISOString();
const start = (lesson = 'a', day = 1): LogEvent => ({ id: `${count++}`, at: at(day), lesson, kind: 'start' });
const done = (step: string, day = 1, code?: string): LogEvent => ({ id: `${count++}`, at: at(day), lesson: 'a', kind: 'done', step, code });
const finish = (day = 1): LogEvent => ({ id: `${count++}`, at: at(day), lesson: 'a', kind: 'finish' });

describe('where a lesson has got to', () => {
  const card = { id: 'a', steps: ['one', 'two', 'three'] };

  test('starts from nothing', () => {
    expect(lessonProgress([], card)).toEqual({ finished: false, done: 0, resumeAt: 0 });
  });
  test('carries on from the first step not done', () => {
    expect(lessonProgress([start(), done('one')], card)).toEqual({ finished: false, done: 1, resumeAt: 1 });
  });
  test('stays finished while it is being done again', () => {
    const once = [start(), done('one'), done('two'), done('three'), finish()];
    expect(lessonProgress(once, card)).toEqual({ finished: true, done: 0, resumeAt: 0 });
    expect(lessonProgress([...once, start(), done('one')], card)).toEqual({ finished: true, done: 1, resumeAt: 1 });
  });
  test('ignores steps that have since been removed from the lesson', () => {
    expect(lessonProgress([start(), done('gone'), done('one')], card)).toEqual({ finished: false, done: 1, resumeAt: 1 });
  });
  test('a project picks up the latest program written for a step', () => {
    const log = [start(), done('one', 1, 'x = 1'), start(), done('one', 2, 'x = 2'), done('two')];
    expect(programFrom(log, 'a', 'one')).toBe('x = 2');
    expect(programFrom(log, 'a', 'two')).toBeUndefined();
  });
});

describe('the streak', () => {
  const on = (day: number, hour = 12) => new Date(2026, 2, day, hour);
  test('counts days in a row, however many steps each had', () => {
    expect(streak([], on(3))).toBe(0);
    expect(streak([done('one', 1), done('two', 2), done('three', 2), done('one', 3)], on(3))).toBe(3);
  });
  test('is still there the next day, before anything has been done', () => {
    expect(streak([done('one', 1), done('two', 2)], on(3, 9))).toBe(2);
  });
  test('starts again after a missed day, and opening a lesson isn’t enough', () => {
    expect(streak([done('one', 1), start('a', 2)], on(3))).toBe(0);
    expect(streak([done('one', 1), done('two', 3)], on(3))).toBe(1);
  });
  test('survives the clocks changing', () => {
    const days = [27, 28, 29, 30].map((day) => done('one', day));
    expect(streak(days, on(30, 0))).toBe(4);
  });
});

describe('moving progress between devices', () => {
  let log: typeof import('../src/progress/log.ts');
  const store = new Map<string, string>();
  beforeEach(async () => {
    store.clear();
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) });
    vi.resetModules();
    log = await import('../src/progress/log.ts');
  });
  const file = (events: unknown[], extra = {}) => JSON.stringify({ app: 'dibber', version: 1, events, ...extra });

  test('joins both sides, in order, and adding the same file twice changes nothing', () => {
    log.record({ kind: 'start', lesson: 'b' });
    const other = [done('one', 1), done('two', 2)];
    expect(log.importText(file(other))).toBe(2);
    expect(log.importText(file(other))).toBe(0);
    expect(log.allEvents().map((event) => event.lesson)).toEqual(['a', 'a', 'b']);
  });
  test('a saved copy can be read back in full', () => {
    log.record({ kind: 'attempt', lesson: 'a', step: 'one', concept: 'c', correct: false, say: 'Not “that”' });
    const copy = log.exportText();
    const before = log.allEvents();
    store.clear();
    vi.resetModules();
    return import('../src/progress/log.ts').then((fresh) => {
      expect(fresh.importText(copy)).toBe(1);
      expect(fresh.allEvents()).toEqual(before);
    });
  });
  test.each([
    ['not a file of ours', 'hello', 'isn’t a Dibber'],
    ['some other JSON', '{"events": 3}', 'isn’t a Dibber'],
    ['nothing at all', 'null', 'isn’t a Dibber'],
    ['a later version', file([], { version: 2 }), 'newer version'],
    ['broken events', file([{ id: '1', kind: 'done' }]), 'damaged'],
  ])('refuses %s and changes nothing', (_name, text, message) => {
    log.record({ kind: 'start', lesson: 'b' });
    expect(() => log.importText(text)).toThrow(message);
    expect(log.allEvents()).toHaveLength(1);
  });
  test('two open tabs don’t overwrite each other', async () => {
    log.record({ kind: 'start', lesson: 'a' });
    vi.resetModules();
    const tab = await import('../src/progress/log.ts');
    log.record({ kind: 'finish', lesson: 'a' });
    tab.record({ kind: 'start', lesson: 'b' });
    expect(JSON.parse(store.get('dibber.log.v1')!)).toHaveLength(3);
  });
});

describe('names offered as buttons', () => {
  test('come from the question first, then the learner’s own code, then print', () => {
    expect(namesFor('Use `rows` and `"All done"`. In Python, `*` means multiply.', 'rows = 3\na, b = 1, 2\nfor item in rows:\n    total += item  # x = 1')).toEqual([
      'rows', '"All done"', 'a', 'b', 'item', 'total', 'print',
    ]);
  });
  test('leave out comparisons, which don’t make a name', () => {
    expect(namesFor('', 'size == 3')).toEqual(['print']);
  });
  test('go in with a space only where one is needed', () => {
    expect(namePieces('rows', 'n')).toEqual({ text: ' rows', caret: 5 });
    expect(namePieces('rows', '(')).toEqual({ text: 'rows', caret: 4 });
    expect(namePieces('"hi"', 'n')).toEqual({ text: '"hi"', caret: 4 });
    expect(namePieces('print', '')).toEqual({ text: 'print()', caret: 6 });
    expect(namePieces('forward()', '')).toEqual({ text: 'forward()', caret: 8 });
  });
});
