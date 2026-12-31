import { useState } from 'react';
import { cards, course, placeName, type PlacedCard } from '../content/load.ts';
import { allEvents } from '../progress/log.ts';
import { lessonProgress, streak } from '../progress/summary.ts';
import { DibberParts } from '../ui/Dibber.tsx';
import { Garden } from '../ui/Garden.tsx';
import { Save } from '../ui/icons.tsx';
import { Crate, Plant, Sprout } from '../ui/Plants.tsx';
import { ProgressDialog } from '../ui/ProgressDialog.tsx';
import { ThemeButton } from '../ui/ThemeButton.tsx';

export const daysInARow = (days: number) => (days === 1 ? '1 day' : `${days} days in a row`);

/** The course as a garden: a bed for each unit, and something growing for each lesson done. */
export function Home({ onOpen }: { onOpen: (card: PlacedCard, startAt: number) => void }) {
  const [showProgress, setShowProgress] = useState(false);
  const [, redraw] = useState(0);
  const events = allEvents();
  const progress = new Map(cards.map((card) => [card.id, lessonProgress(events, card)]));
  const next = cards.find((card) => !progress.get(card.id)!.finished);
  const [chosenId, setChosenId] = useState<string>();
  const chosen = cards.find((card) => card.id === chosenId) ?? next ?? cards.at(-1)!;
  const { finished, done, resumeAt } = progress.get(chosen.id)!;
  const days = streak(events);

  return (
    <div className="home">
      <div className="home-top">
        <header className="home-bar">
          <span className="wordmark">Dibber</span>
          {days > 0 && <span className="streak">{daysInARow(days)}</span>}
          <button type="button" className="icon-button" aria-label="Your progress" onClick={() => setShowProgress(true)}><Save /></button>
          <ThemeButton />
        </header>
        <div className="home-scene"><Garden wide /></div>
      </div>
      <main className="beds">
        <h1 className="visually-hidden">Course map</h1>
        {course.units.map((unit, index) => {
          const placed = cards.filter((card) => card.unit === index + 1);
          const spare = Math.max(0, unit.planned + 1 - placed.length);
          return (
            <section key={unit.id} className={placed.length ? 'plot' : 'plot plot-bare'} aria-labelledby={`unit-${unit.id}`}>
              <h2 id={`unit-${unit.id}`}><span className="tag">{index + 1}</span>{unit.title}</h2>
              <ul>
                {placed.map((card) => {
                  const state = progress.get(card.id)!;
                  const status = state.finished ? 'done' : state.done ? 'started' : 'not started';
                  return (
                    <li key={card.id}>
                      <button
                        type="button"
                        className="spot"
                        aria-pressed={card.id === chosen.id}
                        aria-label={`${card.title}, ${card.kind === 'project' ? 'project' : `lesson ${card.number}`}, ${status}`}
                        onClick={() => setChosenId(card.id)}
                      >
                        <Spot card={card} finished={state.finished} started={state.done > 0} here={card.id === next?.id} />
                      </button>
                    </li>
                  );
                })}
                {Array.from({ length: spare }, (_, i) => (
                  <li key={i} className="spot-empty" aria-hidden="true"><svg viewBox="-32 -68 64 80"><ellipse className="g-mound" rx="20" ry="5" /></svg></li>
                ))}
              </ul>
              {placed.length === 0 && <p className="visually-hidden">Lessons to come</p>}
            </section>
          );
        })}
      </main>
      <footer className="home-dock" aria-live="polite">
        <div className="home-dock-inner">
          <div>
            <p>{placeName(chosen)}</p>
            <h2>{chosen.title}</h2>
            <p>{done ? `${done} of ${chosen.steps.length} steps done` : `${chosen.steps.length} steps, about ${chosen.minutes} minutes`}</p>
          </div>
          <div className="home-actions">
            {done > 0 && <button type="button" className="button" onClick={() => onOpen(chosen, 0)}>Start over</button>}
            <button type="button" className="button button-main button-large" onClick={() => onOpen(chosen, resumeAt)}>
              {done ? 'Carry on' : finished ? 'Do it again' : 'Start'}
            </button>
          </div>
        </div>
      </footer>
      {showProgress && <ProgressDialog onClose={() => setShowProgress(false)} onImported={() => redraw((n) => n + 1)} />}
    </div>
  );
}

function Spot({ card, finished, started, here }: { card: PlacedCard; finished: boolean; started: boolean; here: boolean }) {
  return (
    <svg viewBox="-32 -68 64 80" aria-hidden="true">
      <ellipse className="g-mound" rx="28" ry="8" />
      {card.kind === 'project' ? (
        <Crate full={finished} />
      ) : finished ? (
        <Plant unit={card.unit} />
      ) : started ? (
        <Sprout />
      ) : (
        <ellipse className="g-hole" rx="10" ry="3.500" />
      )}
      {here && !started && (
        <g transform="translate(-25 -66) scale(.42)"><DibberParts /></g>
      )}
    </svg>
  );
}
