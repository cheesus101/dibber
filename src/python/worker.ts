/// <reference lib="webworker" />
import runner from './runner.py?raw';
import type { FromWorker } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;
const send = (message: FromWorker) => self.postMessage(message);

/** Counts bytes as Python downloads, so the learner sees real progress. */
function reportProgress() {
  const realFetch = self.fetch.bind(self);
  let loaded = 0;
  self.fetch = async (...args) => {
    const response = await realFetch(...args);
    if (!response.ok || !response.body) return response;
    const counter = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength;
        send({ type: 'progress', loaded });
        controller.enqueue(chunk);
      },
    });
    return new Response(response.body.pipeThrough(counter), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('Content-Type') ?? '' },
    });
  };
}

let handle: ((request: string) => string) | undefined;

async function boot(pythonUrl: string) {
  reportProgress();
  const { loadPyodide } = await import(/* @vite-ignore */ `${pythonUrl}pyodide.mjs`);
  const pyodide = await loadPyodide({ indexURL: pythonUrl });
  pyodide.runPython(runner);
  pyodide.globals.set('emit', (text: string | undefined) => send({ type: 'output', text: text ?? null }));
  handle = pyodide.globals.get('handle');
}

self.onmessage = async ({ data }: MessageEvent<{ boot: string } | { request: string }>) => {
  try {
    if ('boot' in data) {
      await boot(data.boot);
      send({ type: 'ready' });
    } else {
      send({ type: 'reply', json: handle!(data.request) });
    }
  } catch (error) {
    send({ type: 'failed', message: String(error) });
  }
};
