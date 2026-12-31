import { Left, Right, Undo } from './icons.tsx';

const SYMBOLS = ['=', '*', '+', '-', '(', ')', '"', '_', '/', ':', '#', '[', ']'];
const NAMES: Record<string, string> = {
  '=': 'equals', '*': 'asterisk', '+': 'plus', '-': 'minus', '(': 'open bracket', ')': 'close bracket', '"': 'quote mark',
  _: 'underscore', '/': 'slash', ':': 'colon', '#': 'hash', '[': 'open square bracket', ']': 'close square bracket',
};

export interface TypingTarget {
  insert(text: string): void;
  move(by: -1 | 1): void;
  undo?(): void;
}

/** The symbols Python needs that phone keyboards hide. Touch screens only. */
export function SymbolBar({ target }: { target: () => TypingTarget | null }) {
  // Keep focus where it is, so the on-screen keyboard stays open. This has to be
  // mousedown: cancelling pointerdown or touchstart makes Safari drop the tap.
  const press = (action: (target: TypingTarget) => void) => ({
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onClick: () => {
      const current = target();
      if (current) action(current);
    },
  });
  return (
    <div className="symbols" role="toolbar" aria-label="Python symbols">
      <button type="button" aria-label="Move left" {...press((t) => t.move(-1))}><Left /></button>
      <button type="button" aria-label="Move right" {...press((t) => t.move(1))}><Right /></button>
      {SYMBOLS.map((symbol) => (
        <button key={symbol} type="button" aria-label={NAMES[symbol]} {...press((t) => t.insert(symbol))}>{symbol}</button>
      ))}
      <button type="button" aria-label="Undo" {...press((t) => t.undo?.())}><Undo /></button>
    </div>
  );
}
