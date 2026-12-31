import { once } from 'node:events';
import { resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Reply, RunPython, Kind } from '../src/python/protocol.ts';

/** Shorter than the app's limit, but still far longer than any lesson needs. */
const TIME_LIMIT_MS = 1200;

async function start(): Promise<Worker> {
  const worker = new Worker(resolve(import.meta.dirname, 'python-worker.mjs'));
  worker.unref();
  await once(worker, 'message');
  return worker;
}

/** The app's own Python runner, running in the same Pyodide build, without a browser. */
export async function createRunner(): Promise<RunPython> {
  let worker = await start();
  // Kept ready, because starting Python takes longer than any test.
  let spare: Promise<Worker> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const runNow = async (request: string): Promise<string | null> => {
    const reply = once(worker, 'message').then(([json]) => json as string);
    worker.postMessage(request);
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<null>((done) => (timer = setTimeout(done, TIME_LIMIT_MS, null)));
    const json = await Promise.race([reply, late]);
    clearTimeout(timer);
    if (json === null) {
      void worker.terminate();
      worker = await (spare ?? start());
      spare = start();
    }
    return json;
  };
  return <K extends Kind>(kind: K, request: object) => {
    const job = queue.then(() => runNow(JSON.stringify({ kind, ...request })));
    queue = job.catch(() => undefined);
    return job.then((json) => (json === null ? { stopped: true, output: '' } : JSON.parse(json)) as Reply<K>);
  };
}
