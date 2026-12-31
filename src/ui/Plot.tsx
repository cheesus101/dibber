import type { Frame } from '../python/protocol.ts';

const SIZE = 40;

interface Props {
  plot: string;
  /** What has happened so far. The last one is where Dibber is now. */
  frames: Frame[];
  label: string;
}

/** A garden plot seen from above, with Dibber somewhere on it. */
export function Plot({ plot, frames, label }: Props) {
  const rows = plot.split('\n');
  const now = frames.at(-1)!;
  const planted = new Set(frames.filter((frame) => frame.did === 'plant').map((frame) => `${frame.x} ${frame.y}`));
  // Add up the turns, so going from left to up doesn't spin all the way round.
  const angle = frames.slice(1).reduce((sum, frame, i) => sum + ((((frame.facing - frames[i]!.facing + 5) % 4) - 1) * 90), frames[0]!.facing * 90);
  return (
    <svg className="plot-view" viewBox={`-3 -3 ${rows[0]!.length * SIZE + 6} ${rows.length * SIZE + 6}`} style={{ maxWidth: rows[0]!.length * 66 }} role="img" aria-label={label}>
      <rect className="pl-bed" x="-3" y="-3" width={rows[0]!.length * SIZE + 6} height={rows.length * SIZE + 6} rx="9" />
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) => (
          <g key={`${x} ${y}`} transform={`translate(${x * SIZE + SIZE / 2} ${y * SIZE + SIZE / 2})`}>
            <rect className="pl-square" x="-18.500" y="-18.500" width="37" height="37" rx="6" />
            {cell === '#' && (
              <>
                <path className="pl-rock" d="M-14 8c-3-8 2-19 11-20 8-1 17 6 17 15 0 7-5 10-14 10-8 0-12 0-14-5Z" />
                <path className="pl-rock-light" d="M-9 1c0-5 3-9 7-9" />
              </>
            )}
            {cell === 'o' && <circle className="pl-spot" r="11.500" />}
            {planted.has(`${x} ${y}`) && (
              <g className="pl-sprout">
                <path d="M0 0C-3-9-11-11-16-9c1 8 9 12 16 9Z" fill="#4fb866" />
                <path d="M0 0c3-9 11-11 16-9-1 8-9 12-16 9Z" fill="#7cd68b" />
                <path d="M0 0c-6 3-8 9-5 14C1 12 3 5 0 0Z" fill="#7cd68b" />
              </g>
            )}
          </g>
        )),
      )}
      <g className="pl-dibber" style={{ transform: `translate(${now.x * SIZE + SIZE / 2}px, ${now.y * SIZE + SIZE / 2}px) rotate(${angle}deg)` }}>
        <g key={frames.length} className={now.did === 'bump' ? 'pl-bump' : now.did === 'plant' ? 'pl-dig' : undefined}>
          <path d="M-6-13 0-20l6 7Z" fill="#cfdae3" />
          <circle r="13" fill="#ffb71b" stroke="#2b1733" strokeWidth="1.500" />
          <rect x="-17" y="2" width="34" height="7" rx="3.500" fill="#e4572e" stroke="#2b1733" strokeWidth="1.500" />
          <rect x="-8.500" y="-9.500" width="17" height="8.500" rx="4" fill="#2b1733" />
          <path d="M-3.500-7v3.500M3.500-7v3.500" stroke="#c9f7a1" strokeWidth="2.600" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
