import { useEffect, useState } from 'react';
import { cards, loadLesson, type PlacedCard } from './content/load.ts';
import type { Lesson } from './content/schema.ts';
import { Finished } from './pages/Finished.tsx';
import { Home } from './pages/Home.tsx';
import { LessonPlayer } from './pages/LessonPlayer.tsx';
import { allEvents } from './progress/log.ts';
import { lessonProgress } from './progress/summary.ts';

const cardInAddress = () => cards.find((card) => card.id === location.hash.slice(1));

/**
 * The address holds the open lesson, so a phone's back button returns to the
 * map instead of closing the app.
 */
export function App() {
  const [open, setOpen] = useState(() => {
    const card = cardInAddress();
    return card && { card, startAt: lessonProgress(allEvents(), card).resumeAt };
  });
  const [lesson, setLesson] = useState<Lesson>();
  const [failed, setFailed] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const follow = () => {
      const card = cardInAddress();
      setFinished(false);
      setOpen((now) => (now?.card.id === card?.id ? now : card && { card, startAt: lessonProgress(allEvents(), card).resumeAt }));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const id = open?.card.id;
  useEffect(() => {
    setLesson(undefined);
    setFailed(false);
    if (!id) return;
    let wanted = true;
    loadLesson(id).then(
      (loaded) => wanted && setLesson(loaded),
      () => wanted && setFailed(true),
    );
    return () => {
      wanted = false;
    };
  }, [id]);

  const start = (card: PlacedCard, startAt: number) => {
    setFinished(false);
    setOpen({ card, startAt });
    // Going straight on to the next lesson still leaves the map one step back.
    if (open) location.replace(`#${card.id}`);
    else location.hash = card.id;
  };
  const goHome = () => {
    // Replace the lesson's entry, so "back" on the map leaves the app as expected.
    history.replaceState(null, '', location.pathname + location.search);
    setFinished(false);
    setOpen(undefined);
    window.scrollTo(0, 0);
  };

  if (!open) return <Home onOpen={start} />;
  if (failed) {
    return (
      <main className="problem">
        <h1>That lesson didn’t load</h1>
        <p>Check your connection, then try again.</p>
        <button type="button" className="button button-main" onClick={() => location.reload()}>Try again</button>
      </main>
    );
  }
  if (lesson?.id !== open.card.id) return null;
  if (finished) return <Finished lesson={lesson} card={open.card} onHome={goHome} onNext={(card) => start(card, 0)} />;
  return (
    <LessonPlayer
      key={`${open.card.id} ${open.startAt}`}
      lesson={lesson}
      startAt={open.startAt}
      onLeave={goHome}
      onFinish={() => {
        setFinished(true);
        void navigator.storage?.persist?.();
      }}
    />
  );
}
