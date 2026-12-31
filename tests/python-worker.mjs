/** Python on its own thread, so a program that never ends can be stopped, as in the app. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parentPort } from 'node:worker_threads';
import { loadPyodide } from 'pyodide';

const here = import.meta.dirname;
const pyodide = await loadPyodide({ indexURL: resolve(here, '../node_modules/pyodide') });
pyodide.runPython(readFileSync(resolve(here, '../src/python/runner.py'), 'utf8'));
const handle = pyodide.globals.get('handle');
parentPort.on('message', (request) => parentPort.postMessage(handle(request)));
parentPort.postMessage('ready');
