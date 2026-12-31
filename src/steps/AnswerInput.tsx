import { useEffect, useRef } from 'react';
import { namePieces } from '../ui/names.ts';
import type { TypingTarget } from '../ui/SymbolBar.tsx';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}

/** Phones love to "correct" code, so every bit of that is turned off. */
export const plainTyping = { autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off', spellCheck: false } as const;

export function AnswerInput({ label, value, onChange, multiline }: Props) {
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    // On a phone this would throw the keyboard over the code before it's been read.
    if (matchMedia('(pointer: fine)').matches) field.current?.focus({ preventScroll: true });
  }, []);
  const props = { ...plainTyping, ref: field, value, className: 'answer', onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <label className="answer-label">
      <span>{label}</span>
      {multiline ? <textarea rows={4} {...props} /> : <input type="text" enterKeyHint="go" {...props} />}
    </label>
  );
}

/** Types into an ordinary input as if the learner had pressed the key. */
export function inputTarget(input: HTMLInputElement | null, onChange: (value: string) => void): TypingTarget | null {
  if (!input) return null;
  input.focus();
  const put = (text: string, caretIn: number) => {
    const at = input.selectionStart ?? input.value.length;
    input.setRangeText(text, at, input.selectionEnd ?? at, 'end');
    onChange(input.value);
    requestAnimationFrame(() => input.setSelectionRange(at + caretIn, at + caretIn));
  };
  return {
    insert: (text) => put(text, text.length),
    insertName(name) {
      const at = input.selectionStart ?? input.value.length;
      const { text, caret } = namePieces(name, input.value.slice(Math.max(0, at - 1), at));
      put(text, caret);
    },
    move(by: -1 | 1) {
      const at = Math.max(0, (input.selectionStart ?? 0) + by);
      input.setSelectionRange(at, at);
    },
  };
}
