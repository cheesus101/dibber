import { beforeAll, describe, expect, test } from 'vitest';
import { explainError } from '../src/engine/explain-error.ts';
import type { PyValue, TestSpec } from '../src/content/schema.ts';
import type { Requests, RunPython } from '../src/python/protocol.ts';
import { createRunner } from './python.ts';

let run: RunPython;
beforeAll(async () => {
  run = await createRunner();
});

const check = async (code: string, spec: Partial<TestSpec>) => {
  const reply = (await run('test', { code, tests: [{ name: 'test', ...spec } as TestSpec] })) as Requests['test']['reply'];
  return reply.results[0]!;
};
const passes = async (code: string, spec: Partial<TestSpec>) => (await check(code, spec)).passed;

describe('checking what a program does', () => {
  test('compares output by value, unless told to be exact', async () => {
    expect(await passes('print(30.0)', { output: '30' })).toBe(true);
    expect(await passes('print(30.0)', { output: '30', exact: true })).toBe(false);
    expect(await passes('print("a  b")', { output: 'a b', exact: true })).toBe(false);
    expect(await passes('print(1)\nprint(2)', { output: '1' })).toBe(false);
    expect(await passes('print(0.1 + 0.2)', { output: '0.3' })).toBe(true);
  });

  test('does not confuse numbers, text and True', async () => {
    const vars = (value: PyValue) => ({ vars: { x: value } });
    expect(await passes('x = 5.0', vars(5))).toBe(true);
    expect(await passes('x = "5"', vars(5))).toBe(false);
    expect(await passes('x = True', vars(1))).toBe(false);
    expect(await passes('x = [1, 2]', vars([1, 2]))).toBe(true);
    expect(await passes('x = {"a": 1}', vars({ a: 2 }))).toBe(false);
  });

  test('swaps starting values however they are written', async () => {
    const spec = { given: { a: 10, b: 20 }, output: '30' };
    for (const code of ['a = 1\nb = 2\nprint(a + b)', 'a, b = 1, 2\nprint(a + b)', 'a = b = 1\nprint(a + b)', 'a: int = 1; b = 2; print(a + b)']) {
      expect(await passes(code, spec), code).toBe(true);
    }
    expect((await check('print(30)', spec)).problems).toEqual([
      { kind: 'unassigned', name: 'a' },
      { kind: 'unassigned', name: 'b' },
    ]);
  });

  test('only swaps the first value, so later changes still count', async () => {
    expect(await passes('n = 1\nn = n + 1\nprint(n)', { given: { n: 10 }, output: '11' })).toBe(true);
  });

  test('can call functions and answer input()', async () => {
    expect(await passes('def double(n):\n    return n * 2', { call: 'double(4)', returns: 8 })).toBe(true);
    expect(await passes('def double(n):\n    print(n * 2)', { call: 'double(4)', returns: 8 })).toBe(false);
    expect(await passes('print(input())', { inputs: ['hi'], output: 'hi\nhi' })).toBe(true);
    expect((await check('input()', { output: '' })).error?.type).toBe('EOFError');
  });

  test('one run cannot affect the next', async () => {
    await check('leftover = 1', { output: '' });
    expect((await check('print(leftover)', { output: '1' })).error?.type).toBe('NameError');
  });

  test('cuts enormous output short', async () => {
    const { output } = await check('for i in range(100000):\n    print("spam")', { output: '' });
    expect(output.length).toBeLessThan(21_000);
    expect(output).toContain('Output cut short');
  });
});

describe('errors', () => {
  test('show the full Python message without any of our own code in it', async () => {
    const { error } = await check('x = 1\ny = x / 0', { output: '' });
    expect(error).toMatchObject({ type: 'ZeroDivisionError', line: 2 });
    expect(error!.traceback).toMatch(/^Traceback \(most recent call last\):\n {2}File "program.py", line 2, in <module>\n {4}y = x \/ 0/);
    expect(error!.traceback).not.toContain('exec(');
  });

  test('keep their line numbers when starting values are swapped', async () => {
    const { error } = await check('a = 1\nb = 2\nprint(c)', { given: { a: 5, b: 6 }, output: '' });
    expect(error?.line).toBe(3);
  });

  test.each([
    ['print(x)\nx = 1', 'further down'],
    ['print(filled)\nfilled = 1', '`filter`, is only a guess'],
    ['Total = 1\nprint(total)', 'Capital letters matter'],
    ['print(hello)', 'quote marks'],
    ['5 = x', 'left of the `='],
    ['x =', 'nothing to the right'],
    ['print("hi)', 'never ends with a matching'],
    ['print("hi"', 'without a partner to close it'],
    ['x = 1)', 'without a partner that opens it'],
    ['  x = 1', 'extra spaces at the start'],
    ['if True:\nprint(1)', 'four spaces'],
    ['if True\n    print(1)', 'colon'],
    ['print "hi"', 'round brackets'],
    ['x = 3 × 4', 'character here Python doesn’t use'],
    ['x = 3 4', 'can’t read this'],
    ['x = "a" + 1', 'mixes kinds of value'],
    ['x = 1\nx(2)', 'isn’t an instruction to run'],
    ['x = int("a")', 'whole number'],
    ['x = 1\nprint(x = 1)', 'use `==`'],
    ['x = 1 / 0', 'divides by zero'],
    ['x = [1][5]', 'beyond the end'],
    ['x = {}["a"]', 'no entry called'],
  ])('%j is explained in plain English', async (code, expected) => {
    const { error } = await check(code, { output: '' });
    expect(explainError(error!, code)).toContain(expected);
  });
});

test('tracing records every line, and values change as they are replaced', async () => {
  const reply = (await run('trace', { code: 'a = 1\na = a + 1\nprint(a)' })) as Requests['trace']['reply'];
  expect(reply.moments.map((m) => m.line)).toEqual([1, 2, 3, null]);
  expect(reply.moments.map((m) => m.frames[0]?.vars.a?.text)).toEqual([undefined, '1', '2', '2']);
  expect(reply.moments.at(-1)?.output).toBe('2\n');
});
