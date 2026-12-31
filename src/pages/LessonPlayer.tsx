import { useEffect, useMemo, useState } from 'react';
import type { Lesson, Step } from '../content/schema.ts';
import { startingStep } from '../engine/program.ts';
import { allEvents, record } from '../progress/log.ts';
import { programFrom } from '../progress/summary.ts';
import { CodeStep } from '../steps/CodeStep.tsx';
import { GridStep } from '../steps/GridStep.tsx';
import { PredictStep } from '../steps/PredictStep.tsx';
import { STEP_NAMES, type StepProps } from '../steps/StepFrame.tsx';
import { TraceStep } from '../steps/TraceStep.tsx';
import { Close } from '../ui/icons.tsx';
import { ThemeButton } from '../ui/ThemeButton.tsx';

function StepView(props: StepProps<Step>) {
  const { step, ...rest } = props;
  switch (step.type) {
    case 'predict':
      return <PredictStep step={step} {...rest} />;
    case 'trace':
      return <TraceStep step={step} {...rest} />;
    case 'grid':
      return <GridStep step={step} {...rest} />;
    default:
      return <CodeStep step={step} {...rest} />;
  }
}

interface Props {
  lesson: Lesson;
  startAt: number;
  onLeave: () => void;
  onFinish: () => void;
}

export function LessonPlayer({ lesson, startAt, onLeave, onFinish }: Props) {
  const [index, setIndex] = useState(startAt);
  const step = useMemo(() => {
    const before = lesson.steps[index - 1];
    return startingStep(lesson, index, before && programFrom(allEvents(), lesson.id, before.id));
  }, [lesson, index]);
  const total = lesson.steps.length;

  useEffect(() => {
    if (startAt === 0) record({ kind: 'start', lesson: lesson.id });
  }, [lesson.id, startAt]);

  return (
    <div className="player">
      <header className="bar">
        <button type="button" className="icon-button" aria-label="Leave lesson" onClick={onLeave}><Close /></button>
        <div
          className="progress"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          aria-valuetext={`Step ${index + 1} of ${total}: ${STEP_NAMES[step.type]}`}
        >
          {lesson.steps.map((item, i) => (
            <span key={item.id} className={i < index ? 'past' : i === index ? 'present' : undefined} />
          ))}
        </div>
        <span className="count" aria-hidden="true">{index + 1}/{total}</span>
        <ThemeButton />
      </header>
      <StepView
        key={step.id}
        step={step}
        last={index === total - 1}
        onAttempt={(correct, say) => record({ kind: 'attempt', lesson: lesson.id, step: step.id, concept: step.concept, correct, say })}
        onHint={(level) => record({ kind: 'hint', lesson: lesson.id, step: step.id, concept: step.concept, level })}
        onContinue={(code) => {
          record({ kind: 'done', lesson: lesson.id, step: step.id, code });
          if (index < total - 1) return setIndex(index + 1);
          record({ kind: 'finish', lesson: lesson.id });
          onFinish();
        }}
      />
    </div>
  );
}
