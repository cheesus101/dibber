import { Indent, Left, Outdent, Right, Undo } from './icons.tsx';

const SYMBOLS: Record<string, string> = {
  '=': 'equals', '"': 'quote mark', '(': 'open bracket', ')': 'close bracket', '+': 'plus', '-': 'minus', '*': 'asterisk',
  '/': 'slash', ':': 'colon', '<': 'less than', '>': 'greater than', '!': 'exclamation mark', _: 'underscore', '%': 'percent',
  ',': 'comma', '[': 'open square bracket', ']': 'close square bracket', '{': 'open curly bracket', '}': 'close curly bracket', '#': 'hash',
};

export interface TypingTarget {
  insert(text: string): void;
  /** Adds a whole name, with a space first if it would run into another word. */
  insertName(name: string): void;
  move(by: -1 | 1): void;
  undo?(): void;
  indent?(by: -1 | 1): void;
}

interface Props {
  target: () => TypingTarget | null;
  /** Names and text the learner has already been given, or made. */
  names: string[];
  /** Whether there are several lines to type, which need indenting. */
  lines?: boolean;
}

/** Names from the question, and the symbols phone keyboards hide. Touch screens only. */
export function SymbolBar({ target, names, lines = false }: Props) {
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
    <div className="keys">
      <div className="names" role="toolbar" aria-label="Names and text you can use">
        {names.map((name) => (
          <button key={name} type="button" {...press((t) => t.insertName(name))}>{name}</button>
        ))}
      </div>
      <div className="symbols" role="toolbar" aria-label="Python symbols">
        <button type="button" aria-label="Move left" {...press((t) => t.move(-1))}><Left /></button>
        <button type="button" aria-label="Move right" {...press((t) => t.move(1))}><Right /></button>
        {lines && <button type="button" aria-label="Indent line" {...press((t) => t.indent?.(1))}><Indent /></button>}
        {lines && <button type="button" aria-label="Unindent line" {...press((t) => t.indent?.(-1))}><Outdent /></button>}
        {Object.entries(SYMBOLS).map(([symbol, name]) => (
          <button key={symbol} type="button" aria-label={name} {...press((t) => t.insert(symbol))}>{symbol}</button>
        ))}
        {lines && <button type="button" aria-label="Undo" {...press((t) => t.undo?.())}><Undo /></button>}
      </div>
    </div>
  );
}
