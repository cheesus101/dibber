import { useEffect, useRef } from 'react';
import { cards, course, type PlacedCard } from '../content/load.ts';
import type { Lesson } from '../content/schema.ts';
import { allEvents } from '../progress/log.ts';
import { latestVisit, streak } from '../progress/summary.ts';
import { Garden } from '../ui/Garden.tsx';
import { Rich } from '../ui/Rich.tsx';
import { daysInARow } from './Home.tsx';

interface Props {
  lesson: Lesson;
  card: PlacedCard;
  onHome: () => void;
  onNext: (card: PlacedCard) => void;
}

export function Finished({ lesson, card, onHome, onNext }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const events = allEvents();
  // The visit just finished ends with "finish", so nothing after it counts.
  const visit = latestVisit(events, lesson.id);
  const slipped = (id: string) =>
    visit.some((e) => 'step' in e && e.step === id && ((e.kind === 'attempt' && !e.correct) || (e.kind === 'hint' && e.level === 3)));
  const tricky = lesson.steps.filter((step) => slipped(step.id));
  const firstTime = lesson.steps.length - tricky.length;
  const next = cards[cards.findIndex((item) => item.id === card.id) + 1];
  const days = streak(events);
  return (
    <div className="finished">
      <Garden grown mood="happy" label={card.kind === 'project' ? '★' : String(card.number)} />
      <main>
        <h1 ref={heading} tabIndex={-1}>{card.kind === 'project' ? 'Project finished' : `Lesson ${card.number} is in the ground`}</h1>
        <p className="score">
          All {lesson.steps.length} steps done{firstTime > 0 && `, ${firstTime === lesson.steps.length ? 'every one' : firstTime} right first time`}.
          {days > 1 && ` That’s ${daysInARow(days)}.`}
        </p>
        <div className="finished-lists">
          <section>
            <h2>What you worked out</h2>
            <ul>{lesson.recap.map((item) => <li key={item}><Rich>{item}</Rich></li>)}</ul>
          </section>
          {tricky.length > 0 && (
            <section>
              <h2>Worth another look</h2>
              <ul>{[...new Set(tricky.map((step) => step.concept))].map((id) => <li key={id}>{course.concepts[id]}</li>)}</ul>
            </section>
          )}
        </div>
        <div className="home-actions">
          {next && (
            <button type="button" className="button button-main button-large" onClick={() => onNext(next)}>
              {next.kind === 'project' ? 'Start the project' : `Next: ${next.title}`}
            </button>
          )}
          <button type="button" className={next ? 'button button-large' : 'button button-main button-large'} onClick={onHome}>Back to the garden</button>
        </div>
      </main>
    </div>
  );
}
