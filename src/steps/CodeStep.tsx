import { useRef, useState } from 'react';
import type { CodeStep as CodeStepData, StepOf } from '../content/schema.ts';
import { markCode, type CodeVerdict } from '../engine/mark.ts';
import { correctAttempts, startingAttempt, splitTemplate, toProgram, type Attempt } from '../engine/program.ts';
import { runPython } from '../python/client.ts';
import { Code, disguiseGap } from '../ui/Code.tsx';
import { Editor } from '../ui/Editor.tsx';
import { closeKeyboard, reveal } from '../ui/screen.ts';
import { Output, type Outcome } from '../ui/Output.tsx';
import { namesFor } from '../ui/names.ts';
import { PythonStatus, usePython } from '../ui/PythonStatus.tsx';
import { SymbolBar } from '../ui/SymbolBar.tsx';
import { inputTarget, plainTyping } from './AnswerInput.tsx';
import { SortableLines } from './SortableLines.tsx';
import { StepFrame, type StepProps } from './StepFrame.tsx';

/** Every step where the learner ends up with a program: arrange, fill, fix and write. */
export function CodeStep({ step, onAttempt, ...frame }: StepProps<CodeStepData>) {
  const [attempt, setAttempt] = useState<Attempt>(() => startingAttempt(step));
  const [verdict, setVerdict] = useState<CodeVerdict>();
  const [shown, setShown] = useState<{ outcome: Outcome; code: string }>();
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const python = usePython();
  const result = useRef<HTMLDivElement>(null);
  const done = verdict?.correct ?? false;
  const names = namesFor(step.prompt, step.type === 'arrange' ? '' : toProgram(step, attempt));
  const unfinished = step.type === 'fill' && Object.values(attempt as Record<string, string>).some((text) => !text.trim());

  const perform = async (action: () => Promise<Outcome>) => {
    if (busy || done || unfinished) return;
    closeKeyboard();
    setBusy(true);
    const code = toProgram(step, attempt);
    setShown({ outcome: await action(), code });
    setBusy(false);
    requestAnimationFrame(() => reveal(result.current));
  };

  const run = () =>
    perform(async () => {
      const reply = await runPython('run', { code: toProgram(step, attempt) });
      return 'stopped' in reply ? { ...reply, error: null } : reply;
    });

  const check = () =>
    perform(async () => {
      const next = await markCode(step, attempt, runPython);
      setVerdict(next);
      setAttempts((count) => count + 1);
      onAttempt(next.correct, next.say);
      return next;
    });

  return (
    <StepFrame
      {...frame}
      onContinue={() => frame.onContinue(toProgram(step, attempt))}
      step={step}
      say={verdict?.say}
      attempts={attempts}
      done={done}
      solution={<Code code={toProgram(step, correctAttempts(step)[0]!)} />}
      actions={
        <>
          <button type="button" className="button" disabled={busy || unfinished} onClick={() => void run()}>Run</button>
          <button type="button" className="button button-main" disabled={busy || unfinished} onClick={() => void check()}>
            {busy ? 'Running…' : 'Check'}
          </button>
        </>
      }
    >
      {step.type === 'arrange' && <SortableLines lines={step.lines} order={attempt as number[]} onChange={setAttempt} disabled={done} />}
      {step.type === 'fill' && <Gaps step={step} values={attempt as Record<string, string>} onChange={setAttempt} onSubmit={() => void check()} disabled={done} names={names} />}
      {(step.type === 'fix' || step.type === 'write') && <Editor start={step.starter} onChange={setAttempt} onSubmit={() => void check()} names={names} />}
      {busy && python.state !== 'ready' && <PythonStatus />}
      <div ref={result}>{shown && <Output outcome={shown.outcome} code={shown.code} />}</div>
    </StepFrame>
  );
}

interface GapsProps {
  step: StepOf<'fill'>;
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  onSubmit: () => void;
  disabled: boolean;
  names: string[];
}

function Gaps({ step, values, onChange, onSubmit, disabled, names: suggestions }: GapsProps) {
  const focused = useRef<{ name: string; input: HTMLInputElement }>(null);
  const names = Object.keys(values);
  const template = splitTemplate(step.template)
    .map((part) => ('gap' in part ? disguiseGap(part.gap) : part.text))
    .join('');
  const set = (name: string) => (value: string) => onChange({ ...values, [name]: value });
  return (
    <div className="gaps">
      <Code
        code={template}
        gap={(name) => (
          <input
            key={name}
            {...plainTyping}
            type="text"
            className="gap"
            aria-label={`Gap ${names.indexOf(name) + 1}`}
            value={values[name]}
            disabled={disabled}
            style={{ width: `${Math.max(7, (values[name] ?? '').length + 2)}ch` }}
            onFocus={(event) => (focused.current = { name, input: event.target })}
            onChange={(event) => set(name)(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && onSubmit()}
          />
        )}
      />
      <SymbolBar names={suggestions} target={() => (focused.current ? inputTarget(focused.current.input, set(focused.current.name)) : null)} />
    </div>
  );
}
