import { explainError } from '../engine/explain-error.ts';
import type { PyError } from '../python/protocol.ts';
import { Rich } from './Rich.tsx';
import { Cross, Tick } from './icons.tsx';

export interface Outcome {
  output: string;
  error: PyError | null;
  stopped?: boolean;
  tests?: { name: string; passed: boolean; detail?: string }[];
}

export function Output({ outcome, code }: { outcome: Outcome; code: string }) {
  const { output, error, stopped, tests } = outcome;
  return (
    <section className="output" aria-label="What happened">
      <h2>On screen</h2>
      <pre className="screen">
        {output || (!error && <span className="screen-empty">{stopped ? 'Nothing yet when time ran out.' : 'Nothing was printed.'}</span>)}
        {error && <span className="screen-error">{error.traceback}</span>}
      </pre>
      {error && (
        <div className="plain-english">
          <h2>In plain English</h2>
          <p><Rich>{explainError(error, code)}</Rich></p>
        </div>
      )}
      {stopped && <p className="plain-english">Stopped after 5 seconds. Python has been restarted, so you can carry on.</p>}
      {tests && !error && !stopped && (
        <ul className="tests">
          {tests.map((test) => (
            <li key={test.name} className={test.passed ? 'test-pass' : 'test-fail'}>
              {test.passed ? <Tick /> : <Cross />}
              <div>
                <span className="visually-hidden">{test.passed ? 'Passed: ' : 'Not yet: '}</span>
                {test.name}
                {test.detail && <p><Rich>{test.detail}</Rich></p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
