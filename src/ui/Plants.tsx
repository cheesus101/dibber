/** What grows in each unit's bed. Drawn with the soil line at y = 0. */
const Leaf = ({ d, light }: { d: string; light?: boolean }) => <path d={d} fill={light ? '#7cd68b' : '#4fb866'} />;
const Stem = ({ height }: { height: number }) => <path d={`M0 2V${-height}`} stroke="#3d9a55" strokeWidth="4" strokeLinecap="round" />;

const Marigold = () => (
  <>
    <Stem height={36} />
    <Leaf d="M0-8c-4-13-15-15-22-13 2 11 11 16 22 13Z" />
    <Leaf light d="M0-14c4-12 14-14 21-12-2 10-10 15-21 12Z" />
    {[0, 60, 120, 180, 240, 300].map((turn) => (
      <ellipse key={turn} cy="-9" rx="5.5" ry="8" fill="#ffb71b" transform={`translate(0 -42) rotate(${turn})`} />
    ))}
    <circle cy="-42" r="6" fill="#e4572e" />
  </>
);

const Tomato = () => (
  <>
    <path d="M3 4V-58" stroke="#d9b48a" strokeWidth="4" strokeLinecap="round" />
    <Stem height={46} />
    <Leaf d="M0-14c-9-9-19-7-24-1 7 8 17 9 24 1Z" />
    <Leaf light d="M0-26c9-9 19-7 24-1-7 8-17 9-24 1Z" />
    <Leaf d="M0-40c-7-10-17-9-22-3 6 8 15 9 22 3Z" />
    <circle cx="-13" cy="-22" r="7.500" fill="#ff5a43" />
    <circle cx="14" cy="-13" r="8" fill="#ff5a43" />
    <circle cx="10" cy="-40" r="6.500" fill="#ff8a5c" />
  </>
);

const Tulip = () => (
  <>
    <Stem height={36} />
    <Leaf d="M0 0c-16-6-18-22-16-32C-6-26 0-14 0 0Z" />
    <Leaf light d="M0 0c14-5 17-18 15-28C6-22 0-12 0 0Z" />
    <path d="M-13-58l7 7 6-10 6 10 7-7c3 14-2 26-13 26s-16-12-13-26Z" fill="#ff8fb8" />
    <path d="M0-61l6 10 7-7c3 14-2 26-13 26Z" fill="#f0669b" />
  </>
);

const Lettuce = () => (
  <>
    <path d="M-24-8c-4-14 6-24 14-22 2-10 18-10 20 0 9-2 18 8 14 22-4 10-12 12-24 12s-20-2-24-12Z" fill="#7cd68b" />
    <path d="M-14-6c-2-9 4-16 14-16s16 7 14 16c-3 7-8 9-14 9s-11-2-14-9Z" fill="#b5edb0" />
    <path d="M0 2v-18M0-6l-7-6M0-6l7-6" stroke="#4fb866" strokeWidth="2.500" strokeLinecap="round" fill="none" />
  </>
);

const beds = [Marigold, Tomato, Tulip, Lettuce];
export function Plant({ unit }: { unit: number }) {
  const Grown = beds[(unit - 1) % beds.length]!;
  return <Grown />;
}

export const Sprout = () => (
  <>
    <Stem height={12} />
    <Leaf d="M0-10c-3-8-10-9-15-8 1 8 8 11 15 8Z" />
    <Leaf light d="M0-10c3-8 10-9 15-8-1 8-8 11-15 8Z" />
  </>
);

/** A project fills the crate at the end of the bed. */
export const Crate = ({ full }: { full: boolean }) => (
  <>
    {full && (
      <g>
        <circle cx="-14" cy="-26" r="9" fill="#ff5a43" />
        <circle cx="13" cy="-26" r="10" fill="#ffb71b" />
        <path d="M-3-24c-8-10-4-20 3-22 7 2 11 12 3 22Z" fill="#7cd68b" />
      </g>
    )}
    <path d="M-27-24h54l-4 28h-46Z" fill={full ? '#d98a4a' : 'none'} stroke="#d9a066" strokeWidth="4" strokeLinejoin="round" />
    <path d="M-25-10h50" stroke={full ? '#a8622b' : '#d9a066'} strokeWidth="3" />
  </>
);
