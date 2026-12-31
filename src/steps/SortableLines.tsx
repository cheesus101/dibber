import { useLayoutEffect, useRef, useState } from 'react';
import { tokenLines } from '../ui/highlight.ts';
import { Down, Grip, Up } from '../ui/icons.tsx';
import { prefersStill } from '../ui/screen.ts';

interface Props {
  lines: string[];
  order: number[];
  onChange: (order: number[]) => void;
  disabled: boolean;
}

/** Drag a line, or use its arrow buttons. Both work with touch and mouse, and the buttons with a keyboard. */
export function SortableLines({ lines, order, onChange, disabled }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const tops = useRef(new Map<number, number>());
  const [dragging, setDragging] = useState<number>();
  const [said, setSaid] = useState('');

  const move = (line: number, to: number) => {
    const from = order.indexOf(line);
    if (to < 0 || to >= order.length || to === from) return;
    const next = order.filter((item) => item !== line);
    next.splice(to, 0, line);
    onChange(next);
    setSaid(`Moved to line ${to + 1} of ${order.length}`);
  };

  // Slide lines to their new places instead of letting them jump.
  useLayoutEffect(() => {
    for (const row of list.current!.children as Iterable<HTMLElement>) {
      const line = Number(row.dataset.line);
      const top = row.offsetTop;
      const before = tops.current.get(line);
      if (before !== undefined && before !== top && !prefersStill()) {
        row.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      }
      tops.current.set(line, top);
    }
  }, [order]);

  const dragTo = (y: number) => {
    if (dragging === undefined) return;
    const rows = [...(list.current!.children as Iterable<HTMLElement>)];
    const origin = list.current!.getBoundingClientRect().top - list.current!.offsetTop;
    const others = rows.filter((row) => Number(row.dataset.line) !== dragging);
    move(dragging, others.filter((row) => y > origin + row.offsetTop + row.offsetHeight / 2).length);
  };

  return (
    <>
      <ol ref={list} className="sortable" aria-label="Lines to arrange">
        {order.map((line, index) => (
          <li
            key={line}
            data-line={line}
            className={dragging === line ? 'sortable-row dragging' : 'sortable-row'}
            onPointerDown={(event) => {
              const on = event.target as HTMLElement;
              if (disabled || on.closest('button') || (event.pointerType !== 'mouse' && !on.closest('.grip'))) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragging(line);
            }}
            onPointerMove={(event) => dragTo(event.clientY)}
            onPointerUp={() => setDragging(undefined)}
            onPointerCancel={() => setDragging(undefined)}
          >
            <span className="grip"><Grip /></span>
            <span className="code-text">
              {tokenLines(lines[line]!)[0]!.map((token, i) => <span key={i} className={token.className}>{token.text}</span>)}
            </span>
            <button type="button" aria-label={`Move up: ${lines[line]}`} disabled={disabled} aria-disabled={index === 0} onClick={() => move(line, index - 1)}><Up /></button>
            <button type="button" aria-label={`Move down: ${lines[line]}`} disabled={disabled} aria-disabled={index === order.length - 1} onClick={() => move(line, index + 1)}><Down /></button>
          </li>
        ))}
      </ol>
      <p className="visually-hidden" role="status">{said}</p>
    </>
  );
}
