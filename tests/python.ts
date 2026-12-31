import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadPyodide } from 'pyodide';
import type { Reply, RunPython, Kind } from '../src/python/protocol.ts';

/** The app's own Python runner, running in the same Pyodide build, without a browser. */
export async function createRunner(): Promise<RunPython> {
  const pyodide = await loadPyodide({ indexURL: resolve(import.meta.dirname, '../node_modules/pyodide') });
  pyodide.runPython(readFileSync(resolve(import.meta.dirname, '../src/python/runner.py'), 'utf8'));
  const handle = pyodide.globals.get('handle') as (request: string) => string;
  return async <K extends Kind>(kind: K, request: object) =>
    JSON.parse(handle(JSON.stringify({ kind, ...request }))) as Reply<K>;
}
