import { useEffect, useRef, useState } from 'react';
import type { StepOf } from '../content/schema.ts';
import { SKILLS } from '../content/skills.ts';
import { explainError } from '../engine/explain-error.ts';
import { markGrid, type GridVerdict } from '../engine/mark.ts';
import { runPython } from '../python/client.ts';
import type { Frame, PlotResult } from '../python/protocol.ts';
import { Code } from '../ui/Code.tsx';
import { Editor } from '../ui/Editor.tsx';
import { namesFor } from '../ui/names.ts';
import { Plot } from '../ui/Plot.tsx';
import { PythonStatus, usePython } from '../ui/PythonStatus.tsx';
import { Rich } from '../ui/Rich.tsx';
import { closeKeyboard, prefersStill, reveal } from '../ui/screen.ts';
import { StepFrame, type StepProps } from './StepFrame.tsx';

const FACING = '^>v<';
const WAYS = ['up', 'right', 'down', 'left'];

function startOf(plot: string): Frame {
  const rows = plot.split('\n');
  const y = rows.findIndex((row) => /[<>^v]/.test(row));
  const x = rows[y]!.search(/[<>^v]/);
  return { x, y, facing: FACING.indexOf(rows[y]![x]!), did: 'start', line: null };
}

/** The plot in words, for anyone who can't see it. */
function describe(plot: string, now: Frame) {
  const find = (sign: string) =>
    plot.split('\n').flatMap((row, y) => [...row].flatMap((cell, x) => (cell === sign ? [`column ${x + 1} row ${y + 1}`] : [])));
  const rocks = find('#');
  return `Dibber is at column ${now.x + 1} row ${now.y + 1}, facing ${WAYS[now.facing]}. Marked spots: ${find('o').join(', ')}.${rocks.length ? ` Rocks: ${rocks.join(', ')}.` : ''}`;
}

function summary({ frames, halted, missed, error }: PlotResult) {
  const count = (did: Frame['did']) => frames.filter((frame) => frame.did === did).length;
  const some = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;
  const end = error ? ' Then Python hit an error.' : halted ? (halted.by === 'battery' ? ' Then the battery ran flat.' : ` Then it hit ${halted.by === 'rock' ? 'a rock' : 'the edge'}.`) : '';
  return `Moved ${some(count('move'), 'square')} and planted ${some(count('plant'), 'seed')}.${end}${missed ? ` ${some(missed, 'spot')} still empty.` : ' Every spot is planted.'}`;
}

/** Guide Dibber round a plot with a program. */
export function GridStep({ step, onAttempt, ...frame }: StepProps<StepOf<'grid'>>) {
  const [code, setCode] = useState(step.starter);
  const [verdict, setVerdict] = useState<GridVerdict>();
  const [shown, setShown] = useState<{ results: PlotResult[]; code: string }>();
  const [view, setView] = useState({ plot: 0, moment: 0 });
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const python = usePython();
  const field = useRef<HTMLDivElement>(null);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const done = verdict?.correct ?? false;
  const result = shown?.results[view.plot];
  const frames = result ? result.frames.slice(0, view.moment + 1) : [startOf(step.plots[view.plot]!)];
  const error = !busy && result?.error;

  /** Plays one plot through, quicker when there's a lot to show. */
  const play = async (results: PlotResult[], plot: number) => {
    const moves = results[plot]!.frames.length;
    if (!prefersStill()) {
      const pause = Math.min(280, 3500 / moves);
      for (let moment = 0; moment < moves && !left.current; moment++) {
        setView({ plot, moment });
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    }
    setView({ plot, moment: moves - 1 });
  };

  const perform = async (checking: boolean) => {
    if (busy || done) return;
    closeKeyboard();
    setBusy(true);
    const next = await markGrid(step, code, runPython);
    if (left.current) return;
    if (next.plots.length) {
      setShown({ results: next.plots, code });
      reveal(field.current);
      const failing = next.plots.findIndex((plot) => !plot.passed);
      // Run stays on the plot being looked at. Check goes to the one that needs attention.
      await play(next.plots, checking ? Math.max(0, failing) : view.plot);
    }
    if (left.current) return;
    setBusy(false);
    if (checking || !next.plots.length) {
      setVerdict(next);
      setAttempts((count) => count + 1);
      onAttempt(next.correct, next.say);
    }
  };

  const plural = step.plots.length > 1;
  return (
    <StepFrame
      {...frame}
      onContinue={() => frame.onContinue(code)}
      step={step}
      say={verdict?.say}
      attempts={attempts}
      done={done}
      solution={<Code code={step.solutions[0]!} />}
      actions={
        <>
          <button type="button" className="button" disabled={busy} onClick={() => void perform(false)}>Run</button>
          <button type="button" className="button button-main" disabled={busy} onClick={() => void perform(true)}>{busy ? 'Running…' : 'Check'}</button>
        </>
      }
    >
      <div ref={field} className="field">
        {plural && (
          <div className="plot-tabs" role="group" aria-label="Plots">
            {step.plots.map((_, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={index === view.plot}
                disabled={busy}
                onClick={() => setView({ plot: index, moment: (shown?.results[index]?.frames.length ?? 1) - 1 })}
              >
                Plot {index + 1}
              </button>
            ))}
          </div>
        )}
        <Plot key={view.plot} plot={step.plots[view.plot]!} frames={frames} label={describe(step.plots[view.plot]!, frames.at(-1)!)} />
        <p className="field-note" role="status">
          {busy || !result ? (plural ? 'One program has to work on every plot.' : 'Plant a seed on every marked spot.') : summary(result)}
        </p>
      </div>
      <Editor start={step.starter} onChange={setCode} onSubmit={() => void perform(true)} names={[...new Set([...step.skills, ...namesFor(step.prompt, code)])].filter((name) => name !== 'print')} />
      {error && shown && (
        <section className="output" aria-label="What happened">
          <pre className="screen"><span className="screen-error">{error.traceback}</span></pre>
          <div className="plain-english">
            <h2>In plain English</h2>
            <p><Rich>{explainError(error, shown.code, step.skills.map((skill) => skill.replace('()', '')))}</Rich></p>
          </div>
        </section>
      )}
      {busy && python.state !== 'ready' && <PythonStatus />}
      <dl className="skills">
        {step.skills.map((skill) => (
          <div key={skill}>
            <dt><code>{skill}</code></dt>
            <dd>{SKILLS[skill]}</dd>
          </div>
        ))}
      </dl>
    </StepFrame>
  );
}
