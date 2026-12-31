import { useMemo, type ReactNode } from 'react';
import { tokenLines } from './highlight.ts';

/** Read-only code with line numbers. `current` marks the line about to run. */
export function Code({ code, current, gap }: { code: string; current?: number | null; gap?: (name: string) => ReactNode }) {
  const lines = useMemo(() => tokenLines(code), [code]);
  return (
    <ol className="code" aria-label="Program">
      {lines.map((tokens, index) => (
        <li key={index} className={current === index + 1 ? 'code-current' : undefined} aria-current={current === index + 1 ? 'step' : undefined}>
          <span className="code-text">
            {tokens.length === 0 && ' '}
            {tokens.map((token, i) => (
              <span key={i} className={token.className}>
                {gap ? withGaps(token.text, gap) : token.text}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Gaps travel through the highlighter disguised as ordinary names. */
export const disguiseGap = (name: string) => `zgap_${name}_z`;
const withGaps = (text: string, gap: (name: string) => ReactNode) =>
  text.split(/(zgap_\w+?_z)/).map((part) => {
    const name = /^zgap_(\w+)_z$/.exec(part)?.[1];
    return name ? gap(name) : part;
  });
