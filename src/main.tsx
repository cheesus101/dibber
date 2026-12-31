import '@fontsource-variable/gabarito';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { startPython } from './python/client.ts';

// Python is a big download, so start it while the first question is being read.
startPython();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

/** Brings whatever is being typed into back into view once a keyboard has covered half the screen. */
function showTyping() {
  const field = document.activeElement;
  const area = field?.closest<HTMLElement>('.editor, .gaps');
  const room = document.querySelector('.step')?.clientHeight ?? 0;
  if (area && area.offsetHeight <= room) area.scrollIntoView({ block: 'nearest' });
  else (area?.querySelector('.cm-activeLine') ?? field)?.scrollIntoView({ block: 'center' });
}

// Size the app to what's visible, so the buttons stay above a phone's keyboard.
const tallest = new Map<number, number>();
const fit = () => {
  const { height, width, offsetTop, scale } = window.visualViewport!;
  if (scale > 1.05) return; // Zoomed in by hand: leave the layout alone.
  const full = Math.max(height, tallest.get(width) ?? 0);
  tallest.set(width, full);
  const root = document.documentElement;
  root.style.setProperty('--visible-height', `${height}px`);
  root.style.setProperty('--visible-top', `${offsetTop}px`);
  const wasOpen = root.classList.contains('keyboard-open');
  const isOpen = matchMedia('(pointer: coarse)').matches && height < full * 0.75;
  root.classList.toggle('keyboard-open', isOpen);
  if (isOpen && !wasOpen) showTyping();
};
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fit);
  window.visualViewport.addEventListener('scroll', fit);
  fit();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
