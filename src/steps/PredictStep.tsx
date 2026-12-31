import { useEffect, useRef, useState } from 'react';
import type { StepOf } from '../content/schema.ts';
import { markPredict } from '../engine/mark.ts';
import { Code } from '../ui/Code.tsx';
import { closeKeyboard, reveal } from '../ui/screen.ts';
import { Output } from '../ui/Output.tsx';
import { AnswerInput } from './AnswerInput.tsx';
import { StepFrame, type StepProps } from './StepFrame.tsx';

export function PredictStep({ step, onAttempt, ...frame }: StepProps<StepOf<'predict'>>) {
  const [answer, setAnswer] = useState('');
  const [ruledOut, setRuledOut] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<{ correct: boolean; say?: string }>();
  const [attempts, setAttempts] = useState(0);
  const result = useRef<HTMLDivElement>(null);
  const done = verdict?.correct ?? false;

  useEffect(() => {
    if (done) reveal(result.current);
  }, [done]);

  const check = () => {
    if (!answer.trim() || done) return;
    closeKeyboard();
    const result = markPredict(step, answer);
    setVerdict(result);
    setAttempts(attempts + 1);
    if (!result.correct && step.choices) {
      setRuledOut([...ruledOut, answer]);
      setAnswer('');
    }
    onAttempt(result.correct, result.say);
  };

  return (
    <StepFrame
      {...frame}
      step={step}
      say={verdict?.say}
      attempts={attempts}
      done={done}
      solution={<p>It prints <code>{step.answer}</code></p>}
      actions={<button type="submit" form="answer" className="button button-main" disabled={!answer.trim()}>Check</button>}
    >
      <Code code={step.code} />
      <form
        id="answer"
        onSubmit={(event) => {
          event.preventDefault();
          check();
        }}
      >
        {step.choices ? (
          <fieldset className={done ? 'choices choices-done' : 'choices'}>
            <legend>It prints</legend>
            {step.choices.map((choice) => (
              <label key={choice} className={ruledOut.includes(choice) ? 'choice choice-out' : 'choice'}>
                <input
                  type="radio"
                  name="choice"
                  value={choice}
                  checked={answer === choice}
                  disabled={ruledOut.includes(choice) || (done && choice !== answer)}
                  onChange={() => setAnswer(choice)}
                />
                <span>{choice === 'Nothing' ? 'Nothing at all' : <code>{choice}</code>}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          !done && <AnswerInput label="It prints" value={answer} onChange={setAnswer} multiline={step.answer.includes('\n')} />
        )}
      </form>
      <div ref={result}>{done && <Output outcome={{ output: step.answer, error: null }} code={step.code} />}</div>
    </StepFrame>
  );
}
