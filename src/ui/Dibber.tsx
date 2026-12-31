/**
 * Dibber: a robot built like the garden tool. A dibber has a wooden handle
 * across the top and a pointed tip for making planting holes, with rings to
 * show how deep it has gone.
 */
export type Mood = 'ready' | 'happy' | 'puzzled';

const eyes: Record<Mood, React.ReactNode> = {
  ready: (
    <>
      <rect x="47" y="56" width="8" height="15" rx="4" />
      <rect x="67" y="56" width="8" height="15" rx="4" />
    </>
  ),
  happy: (
    <g fill="none" stroke="#c9f7a1" strokeWidth="5" strokeLinecap="round">
      <path d="M45 67q6-10 12 0M65 67q6-10 12 0" />
    </g>
  ),
  puzzled: (
    <>
      <rect x="47" y="60" width="8" height="8" rx="4" />
      <rect x="67" y="54" width="8" height="15" rx="4" />
    </>
  ),
};

export function DibberParts({ mood = 'ready' }: { mood?: Mood }) {
  return (
    <g className={`dibber dibber-${mood}`}>
      <path d="M60 28V16" stroke="#2c8a4c" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 17C58 6 48 2 40 4c1 9 10 15 20 13Z" fill="#58b368" />
      <path d="M60 17C62 8 70 4 78 7c-2 8-9 12-18 10Z" fill="#3d9a55" />
      <rect x="12" y="26" width="98" height="20" rx="10" fill="#e4572e" />
      <path d="M22 32h22M80 32h18" stroke="#ffffff" strokeOpacity=".35" strokeWidth="4" strokeLinecap="round" />
      <path d="M32 44h58v44c0 10-5 16-9 24H41c-4-8-9-14-9-24Z" fill="#ffb71b" />
      <path d="M78 44h12v44c0 10-5 16-9 24H69c4-8 9-14 9-24Z" fill="#e89a00" />
      <rect x="38" y="50" width="46" height="28" rx="10" fill="#2b1733" />
      <g fill="#c9f7a1">{eyes[mood]}</g>
      <path d="M41 112h40l-20 46Z" fill="#cfdae3" />
      <path d="M69 112h12l-20 46Z" fill="#9fb1bf" />
      <path d="M46 123h30M51 135h20" stroke="#2b1733" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

export function Dibber({ mood, size = 64 }: { mood?: Mood; size?: number }) {
  return (
    <svg className="dibber-figure" viewBox="6 0 110 162" width={(size * 110) / 162} height={size} aria-hidden="true">
      <DibberParts mood={mood} />
    </svg>
  );
}
