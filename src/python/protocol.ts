import type { PyValue, TestSpec } from '../content/schema.ts';

export interface PyError {
  type: string;
  message: string;
  line: number | null;
  traceback: string;
}

export type Problem =
  | { kind: 'error' }
  | { kind: 'unassigned' | 'missing'; name: string }
  | { kind: 'variable'; name: string; got: string; want: string }
  | { kind: 'returned'; call: string; got: string; want: string }
  | { kind: 'output'; got: string; want: string };

export interface TestResult {
  passed: boolean;
  problems: Problem[];
  output: string;
  error: PyError | null;
  values: Record<string, PyValue>;
}

export interface Shown {
  text: string;
  type: string;
}

export interface Moment {
  /** The line about to run, or null once the program has finished. */
  line: number | null;
  frames: { name: string | null; vars: Record<string, Shown> }[];
  output: string;
}

/** One thing Dibber did in a grid puzzle, and where that left it. */
export interface Frame {
  x: number;
  y: number;
  /** 0 is up, then clockwise. */
  facing: number;
  did: 'start' | 'move' | 'turn' | 'plant' | 'bump';
  line: number | null;
}

export interface PlotResult {
  passed: boolean;
  frames: Frame[];
  error: PyError | null;
  /** Why the program was ended early, if it was. */
  halted: { by: 'rock' | 'edge' | 'battery'; line: number | null } | null;
  /** Marked spots left empty. */
  missed: number;
  /** Seeds planted where there was no mark. */
  stray: number;
  output: string;
}

export interface Requests {
  grid: { request: { code: string; plots: string[] }; reply: { plots: PlotResult[] } };
  run: { request: { code: string; inputs?: string[] }; reply: { output: string; error: PyError | null } };
  test: { request: { code: string; tests: TestSpec[] }; reply: { results: TestResult[] } };
  trace: { request: { code: string; inputs?: string[] }; reply: { moments: Moment[]; error: PyError | null; output: string } };
}
export type Kind = keyof Requests;

/** The program was still going when time ran out, so it was stopped. */
export interface Stopped {
  stopped: true;
  output: string;
}
export type Reply<K extends Kind> = Requests[K]['reply'] | Stopped;

/** Anything that can run Python: the worker in the app, Pyodide itself in tests. */
export type RunPython = <K extends Kind>(kind: K, request: Requests[K]['request']) => Promise<Reply<K>>;

export type FromWorker =
  | { type: 'progress'; loaded: number }
  | { type: 'ready' }
  | { type: 'failed'; message: string }
  /** `null` means a new run has started. */
  | { type: 'output'; text: string | null }
  | { type: 'reply'; json: string };
