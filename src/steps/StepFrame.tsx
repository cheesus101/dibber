import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Step } from '../content/schema.ts';
import { Dibber } from '../ui/Dibber.tsx';
import { reveal } from '../ui/screen.ts';
import { Rich } from '../ui/Rich.tsx';

export interface StepProps<S extends Step> {
  step: S;
  onAttempt: (correct: boolean, say?: string) => void;
  onHint: (level: number) => void;
  /** Given the finished program, where there is one. */
  onContinue: (code?: string) => void;
  last: boolean;
}

export const STEP_NAMES: Record<Step['type'], string> = {
  predict: 'Predict the output',
  trace: 'Step through it',
  arrange: 'Put it in order',
  fill: 'Fill the gaps',
  fix: 'Find the bug',
  write: 'Write it yourself',
  grid: 'Guide Dibber',
};

const HINT_NAMES = ['Nudge', 'Bigger clue', 'Worked solution'];
const HINT_BUTTONS = ['Hint', 'Bigger clue', 'Solution'];

interface FrameProps extends Omit<StepProps<Step>, 'onAttempt'> {
  children: ReactNode;
  /** What to say when the last attempt was wrong. */
  say?: string;
  /** Counts attempts, so the same message twice is still announced. */
  attempts: number;
  done: boolean;
  solution: ReactNode;
  actions: ReactNode;
}

export function StepFrame({ step, children, say, attempts, done, solution, actions, onHint, onContinue, last }: FrameProps) {
  const [level, setLevel] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const hints = useRef<HTMLDivElement>(null);
  const { nudge, clue, worked } = step.hints;

  useEffect(() => {
    // An answer box may already have taken focus, which is better still.
    if (!document.activeElement?.closest('.step')) heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (done) next.current?.focus();
  }, [done]);
  useEffect(() => {
    if (level) reveal(hints.current?.lastElementChild);
  }, [level]);

  return (
    <>
      <main className="step" data-step={step.id}>
        <div className="step-inner">
          <div className="task">
            <h1 ref={heading} tabIndex={-1}>{STEP_NAMES[step.type]}</h1>
            <p className="prompt"><Rich>{step.prompt}</Rich></p>
            <div ref={hints} className="hints" aria-live="polite">
              {[nudge, clue, worked].slice(0, level).map((hint, index) => (
                <div key={index} className="hint">
                  <h2>{HINT_NAMES[index]}</h2>
                  <p><Rich>{hint}</Rich></p>
                  {index === 2 && <div className="solution">{solution}</div>}
                </div>
              ))}
            </div>
          </div>
          <div className="work">{children}</div>
        </div>
      </main>
      <footer className={`dock ${done ? 'dock-right' : say ? 'dock-wrong' : ''}`}>
        <div className="dock-inner">
          <div className="feedback" aria-live="polite">
            {done && (
              <div className="feedback-body" key="done">
                <Dibber mood="happy" size={72} />
                <div>
                  <h2>That’s it</h2>
                  <p><Rich>{step.explain}</Rich></p>
                </div>
              </div>
            )}
            {!done && say && (
              <div className="feedback-body" key={attempts}>
                <Dibber mood="puzzled" size={72} />
                <div>
                  <h2>Not yet</h2>
                  <p><Rich>{say}</Rich></p>
                </div>
              </div>
            )}
          </div>
          <div className="actions">
            {done ? (
              <button ref={next} type="button" className="button button-main" onClick={() => onContinue()}>
                {last ? 'Finish lesson' : 'Continue'}
              </button>
            ) : (
              <>
                {level < 3 && (
                  <button
                    type="button"
                    className="button button-hint"
                    onClick={() => {
                      setLevel(level + 1);
                      onHint(level + 1);
                    }}
                  >
                    {HINT_BUTTONS[level]}
                  </button>
                )}
                {actions}
              </>
            )}
          </div>
        </div>
      </footer>
    </>
  );
}
