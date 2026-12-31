/**
 * Talks to Python, which lives in a worker so the page never freezes.
 *
 * A program that never ends can't be interrupted from inside, and the usual
 * trick (SharedArrayBuffer) needs special server headers. So the whole worker
 * is thrown away and a fresh one started.
 */
import type { FromWorker, Kind, Reply, RunPython } from './protocol.ts';

export const TIME_LIMIT_MS = 5000;

export type PythonStatus =
  | { state: 'loading'; progress: number }
  | { state: 'ready' }
  | { state: 'failed'; message: string };

const pythonUrl = new URL(`pyodide/${__PYODIDE_VERSION__}/`, document.baseURI).href;

let worker: Worker | undefined;
let status: PythonStatus = { state: 'loading', progress: 0 };
let current: { output: string; finish: (json: string | null) => void } | undefined;
let queue: Promise<unknown> = Promise.resolve();
const watchers = new Set<() => void>();

function setStatus(next: PythonStatus) {
  status = next;
  watchers.forEach((watcher) => watcher());
}

export const getPythonStatus = () => status;
export function watchPythonStatus(watcher: () => void) {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

export function startPython() {
  worker?.terminate();
  const mine = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker = mine;
  setStatus({ state: 'loading', progress: 0 });
  mine.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (mine !== worker) return;
    if (data.type === 'progress') {
      setStatus({ state: 'loading', progress: Math.min(1, data.loaded / __PYODIDE_BYTES__) });
    } else if (data.type === 'ready') {
      setStatus({ state: 'ready' });
      void keepPythonOffline();
    } else if (data.type === 'failed') {
      // A crash mid-lesson just needs a fresh worker. A failed download needs the learner.
      if (status.state === 'ready') startPython();
      else setStatus({ state: 'failed', message: data.message });
      current?.finish(null);
    } else if (data.type === 'output') {
      if (current) current.output = data.text === null ? '' : current.output + data.text;
    } else {
      current?.finish(data.json);
    }
  };
  mine.onerror = () => {
    if (mine === worker) setStatus({ state: 'failed', message: 'The Python worker could not start.' });
  };
  mine.postMessage({ boot: pythonUrl });
}

function whenReady(): Promise<void> {
  if (status.state === 'ready') return Promise.resolve();
  return new Promise((resolve) => {
    const stop = watchPythonStatus(() => {
      if (status.state === 'ready') {
        stop();
        resolve();
      }
    });
  });
}

async function runNow<K extends Kind>(kind: K, request: object): Promise<Reply<K>> {
  await whenReady();
  return new Promise((resolve) => {
    const job = {
      output: '',
      finish(json: string | null) {
        clearTimeout(timer);
        current = undefined;
        resolve(json === null ? { stopped: true, output: job.output } : JSON.parse(json));
      },
    };
    const timer = setTimeout(() => {
      startPython();
      job.finish(null);
    }, TIME_LIMIT_MS);
    current = job;
    worker!.postMessage({ request: JSON.stringify({ kind, ...request }) });
  });
}

export const runPython: RunPython = (kind, request) => {
  const job = queue.then(() => runNow(kind, request));
  queue = job.catch(() => undefined);
  return job;
};

/** Keeps a copy of Python on the device so lessons work without a connection. */
async function keepPythonOffline() {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return;
  try {
    const cache = await caches.open(`dibber-python-${__PYODIDE_VERSION__}`);
    for (const file of __PYODIDE_FILES__) {
      const url = pythonUrl + file;
      if (!(await cache.match(url))) await cache.add(url);
    }
  } catch {
    // Storage is full or blocked. Python will simply download again next time.
  }
}
