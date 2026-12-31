import { useEffect, useRef, useState } from 'react';
import type { StepOf } from '../content/schema.ts';
import { askedValue, markAsk, momentFor } from '../engine/mark.ts';
import { runPython } from '../python/client.ts';
import type { Moment } from '../python/protocol.ts';
import { Code } from '../ui/Code.tsx';
import { PythonStatus } from '../ui/PythonStatus.tsx';
import { Rich } from '../ui/Rich.tsx';
import { closeKeyboard, reveal } from '../ui/screen.ts';
import { AnswerInput } from './AnswerInput.tsx';
import { StepFrame, type StepProps } from './StepFrame.tsx';

export function TraceStep({ step, onAttempt, ...frame }: StepProps<StepOf<'trace'>>) {
  const [moments, setMoments] = useState<Moment[]>();
  const [at, setAt] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [answer, setAnswer] = useState('');
  const [say, setSay] = useState<string>();
  const [attempts, setAttempts] = useState(0);
  const question = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let wanted = true;
    void runPython('trace', { code: step.code }).then((reply) => {
      if (wanted && !('stopped' in reply)) setMoments(reply.moments);
    });
    return () => {
      wanted = false;
    };
  }, [step.code]);

  // Feedback takes up room, so make sure the question it's about still shows.
  useEffect(() => {
    if (attempts) requestAnimationFrame(() => reveal(question.current));
  }, [attempts]);

  const now = moments?.[at];
  const nextAsk = step.asks[answered];
  const ask = moments && nextAsk && momentFor(nextAsk, moments) === at ? nextAsk : undefined;
  const done = now?.line === null;

  const check = () => {
    if (!moments || !ask || !answer.trim()) return;
    closeKeyboard();
    const verdict = markAsk(ask, moments, answer);
    onAttempt(verdict.correct, verdict.say);
    setAttempts(attempts + 1);
    setSay(verdict.say);
    if (verdict.correct) {
      setAnswered(answered + 1);
      setAnswer('');
      setAt(at + 1);
    }
  };

  const target = ask && moments ? askedValue(ask, moments) : undefined;
  return (
    <StepFrame
      {...frame}
      step={step}
      say={ask && say}
      attempts={attempts}
      done={done}
      solution={target ? <p>The answer is <code>{target.text}</code></p> : <p>Keep running lines. The next question is coming up.</p>}
      actions={
        <>
          <button type="button" className="button" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
          {ask ? (
            <button type="submit" form="ask" className="button button-main" disabled={!answer.trim()}>Check</button>
          ) : (
            <button type="button" className="button button-main" disabled={!now} onClick={() => setAt(at + 1)}>
              {now ? `Run line ${now.line}` : 'Run'}
            </button>
          )}
        </>
      }
    >
      <Code code={step.code} current={now?.line} />
      {!moments && <PythonStatus />}
      {now && (
        <>
          {ask && (
            <form
              ref={question}
              id="ask"
              className="ask"
              key={answered}
              onSubmit={(event) => {
                event.preventDefault();
                check();
              }}
            >
              <p><Rich>{ask.question}</Rich></p>
              <AnswerInput label="Your answer" value={answer} onChange={setAnswer} />
            </form>
          )}
          <PlantLabels now={now} before={moments[at - 1]} />
          <section className="output" aria-label="On screen">
            <h2>On screen</h2>
            <pre className="screen">{now.output || <span className="screen-empty">Nothing printed yet.</span>}</pre>
          </section>
        </>
      )}
    </StepFrame>
  );
}

/** Each variable is a plant label: a name stuck in the soil beside a value. */
function PlantLabels({ now, before }: { now: Moment; before?: Moment }) {
  return (
    <section className="labels" aria-label="Variables" aria-live="polite">
      {now.frames.map((frame, index) => {
        const names = Object.entries(frame.vars);
        return (
          <div key={index} className="bed">
            {frame.name && <h2>Inside <code>{frame.name}</code></h2>}
            <ul>
              {names.length === 0 && <li className="bed-empty">No variables yet</li>}
              {names.map(([name, value]) => {
                const old = before?.frames[index]?.vars[name]?.text;
                const changed = before !== undefined && old !== value.text;
                return (
                  <li key={`${name} ${value.text}`} className={changed ? 'label label-new' : 'label'}>
                    <span className="label-name">{name}</span>
                    <span className="label-value">
                      {changed && old !== undefined && <del><span className="visually-hidden">was </span>{old}</del>}
                      {value.text}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
