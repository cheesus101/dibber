import { useEffect, useRef, useState } from 'react';
import { course, loadLesson } from './content/load.ts';
import type { Lesson } from './content/schema.ts';
import { LessonPlayer } from './LessonPlayer.tsx';
import { hasFinished, latestVisit, stepsDone } from './progress/log.ts';
import { Garden } from './ui/Garden.tsx';
import { Rich } from './ui/Rich.tsx';
import { ThemeButton } from './ui/ThemeButton.tsx';

const lessonId = course.units[0]!.lessons[0]!;

export function App() {
  const [lesson, setLesson] = useState<Lesson>();
  const [view, setView] = useState<'home' | 'lesson' | 'finished'>('home');
  const [startAt, setStartAt] = useState(0);

  useEffect(() => void loadLesson(lessonId).then(setLesson), []);
  if (!lesson) return null;

  const begin = (at: number) => {
    setStartAt(at);
    setView('lesson');
  };
  if (view === 'lesson') {
    return <LessonPlayer lesson={lesson} startAt={startAt} onLeave={() => setView('home')} onFinish={() => setView('finished')} />;
  }
  if (view === 'finished') return <Finished lesson={lesson} onHome={() => setView('home')} onAgain={() => begin(0)} />;
  return <Home lesson={lesson} onBegin={begin} />;
}

function Home({ lesson, onBegin }: { lesson: Lesson; onBegin: (at: number) => void }) {
  const done = stepsDone(lesson.id);
  const finished = hasFinished(lesson.id);
  const carryOn = done > 0 && done < lesson.steps.length;
  return (
    <div className="home">
      <header className="home-bar">
        <span className="wordmark">Dibber</span>
        <ThemeButton />
      </header>
      <main className="home-main">
        <p className="home-unit">Unit 1: {course.units[0]!.title}</p>
        <h1>{lesson.title}</h1>
        <p>{carryOn ? `You’ve done ${done} of ${lesson.steps.length} steps.` : `${lesson.steps.length} steps, about ${lesson.minutes} minutes.`}</p>
        <div className="home-actions">
          <button type="button" className="button button-main button-large" onClick={() => onBegin(carryOn ? done : 0)}>
            {carryOn ? 'Carry on' : finished ? 'Do it again' : 'Start lesson 1'}
          </button>
          {carryOn && <button type="button" className="button button-large" onClick={() => onBegin(0)}>Start over</button>}
        </div>
      </main>
      <Garden grown={finished} mood={finished ? 'happy' : 'ready'} />
    </div>
  );
}

function Finished({ lesson, onHome, onAgain }: { lesson: Lesson; onHome: () => void; onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const visit = latestVisit(lesson.id);
  const slipped = (id: string) => visit.some((e) => 'step' in e && e.step === id && ((e.kind === 'attempt' && !e.correct) || (e.kind === 'hint' && e.level === 3)));
  const tricky = lesson.steps.filter((step) => slipped(step.id));
  const firstTime = lesson.steps.length - tricky.length;
  return (
    <div className="finished">
      <Garden grown mood="happy" />
      <main>
        <h1 ref={heading} tabIndex={-1}>Lesson 1 is in the ground</h1>
        <p className="score">All {lesson.steps.length} steps done{firstTime > 0 && `, ${firstTime === lesson.steps.length ? 'every one' : firstTime} right first time`}.</p>
        <div className="finished-lists">
          <section>
            <h2>What you worked out</h2>
            <ul>{lesson.recap.map((item) => <li key={item}><Rich>{item}</Rich></li>)}</ul>
          </section>
          {tricky.length > 0 && (
            <section>
              <h2>Worth another look</h2>
              <ul>{tricky.map((step) => <li key={step.id}>{course.concepts[step.concept]}</li>)}</ul>
            </section>
          )}
        </div>
        <div className="home-actions">
          <button type="button" className="button button-main button-large" onClick={onHome}>Back to the garden</button>
          <button type="button" className="button button-large" onClick={onAgain}>Do it again</button>
        </div>
      </main>
    </div>
  );
}
