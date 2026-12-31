import { DibberParts, type Mood } from './Dibber.tsx';

const Row = ({ y, gap, size, offset }: { y: number; gap: number; size: number; offset: number }) => (
  <g className="g-mound">
    {Array.from({ length: Math.ceil(1240 / gap) + 1 }, (_, i) => (
      <ellipse key={i} cx={offset + i * gap - 20} cy={y} rx={size} ry={size * 0.3} />
    ))}
  </g>
);

/** Hills and soil are cut off at the picture's edge, so a mirror image can carry on from there. */
const Hills = () => (
  <svg width="1200" height="560">
      <path className="g-hill-far" d="M0 292C120 292 200 224 330 232C520 244 600 300 760 300C950 300 1050 248 1200 248V400H0Z" />
      <path className="g-hill" d="M0 346C160 346 260 302 420 306C620 312 700 342 860 342C1020 342 1080 322 1200 322V384H0Z" />
  </svg>
);
const Land = () => (
  <svg width="1200" height="560">
      <g className="g-fence">
        {Array.from({ length: 22 }, (_, i) => (
          <path key={i} d={`M${i * 58 - 10} 336v44`} />
        ))}
        <path d="M-10 350H1210M-10 368H1210" />
      </g>
      <path className="g-soil" d="M0 384C240 384 340 373 600 373S960 384 1200 384V560H0Z" />
      <Row y={412} gap={92} size={34} offset={20} />
      <Row y={458} gap={128} size={48} offset={52} />
      <Row y={520} gap={178} size={66} offset={-4} />
  </svg>
);
const JUST_ONE = ['translate(0)'];
const WITH_MIRRORS = ['translate(1) scale(-1 1)', 'translate(2399) scale(-1 1)', 'translate(0)'];

interface Props {
  /** Something grows in the front plot once a lesson is done. */
  grown?: boolean;
  mood?: Mood;
  /** Written on the plant label. */
  label?: string;
  /** Shows the whole picture and carries the land on to either side, for a wide strip. */
  wide?: boolean;
}

/** The allotment. */
export function Garden({ grown = false, mood = 'ready', label, wide = false }: Props) {
  const copies = wide ? WITH_MIRRORS : JUST_ONE;
  return (
    <svg className="garden" viewBox="0 0 1200 560" preserveAspectRatio={`xMidYMax ${wide ? 'meet' : 'slice'}`} aria-hidden="true">
      <circle className="g-sun" cx="820" cy="120" r="54" />
      <circle className="g-moon-bite" cx="842" cy="104" r="48" />
      <g className="g-stars">
        {[[120, 60], [260, 150], [400, 40], [520, 120], [690, 50], [980, 90], [1090, 170], [430, 190]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3.5" />
        ))}
      </g>
      <g className="g-cloud">
        <path d="M592 118h128a26 26 0 0 0 0-52 44 44 0 0 0-84-10 34 34 0 0 0-44 62Z" />
        <path d="M982 186h104a20 20 0 0 0 0-42 35 35 0 0 0-68-8 27 27 0 0 0-36 50Z" />
      </g>
      {copies.map((place) => <g key={place} transform={place}><Hills /></g>)}
      <g>
        <path className="g-shed" d="M296 250h128v110H296Z" />
        <path className="g-shed-line" d="M328 250v110M360 250v110M392 250v110" />
        <path className="g-roof" d="M280 254l80-46 80 46Z" />
        <rect className="g-window" x="312" y="274" width="38" height="34" rx="3" />
        <path className="g-door" d="M366 282h42v78h-42Z" />
      </g>
      {copies.map((place) => <g key={place} transform={place}><Land /></g>)}
      <g transform="translate(662 512)">
        {grown ? (
          <g className="g-plant">
            <path d="M0 6V-78" stroke="#2c8a4c" strokeWidth="9" strokeLinecap="round" />
            <path d="M0-20c-8-30-34-36-52-30 4 24 24 38 52 30ZM0-38c8-28 32-34 50-28-4 22-24 36-50 28Z" fill="#58b368" />
            {[0, 60, 120, 180, 240, 300].map((turn) => (
              <ellipse key={turn} cx="0" cy="-20" rx="12" ry="18" fill="#ffb71b" transform={`translate(0 -96) rotate(${turn})`} />
            ))}
            <circle cx="0" cy="-96" r="13" fill="#e4572e" />
          </g>
        ) : (
          <ellipse className="g-hole" cx="0" cy="2" rx="22" ry="8" />
        )}
      </g>
      {label && (
        <g transform="translate(748 452) rotate(5)">
          <path className="g-label" d="M-24-42h48V20L0 66-24 20Z" />
          <text className="g-label-text" x="0" y="8" textAnchor="middle">{label}</text>
        </g>
      )}
      <g transform="translate(462 296) scale(1.36)">
        <DibberParts mood={mood} />
      </g>
    </svg>
  );
}
