const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg className="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
export const Close = () => <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const Up = () => <Icon><path d="M6 14l6-6 6 6" /></Icon>;
export const Down = () => <Icon><path d="M6 10l6 6 6-6" /></Icon>;
export const Tick = () => <Icon><path d="M5 13l4.5 4.5L19 7.5" /></Icon>;
export const Cross = () => <Icon><path d="M7 7l10 10M17 7L7 17" /></Icon>;
export const Sun = () => <Icon><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></Icon>;
export const Moon = () => <Icon><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></Icon>;
export const Save = () => <Icon><path d="M12 4v10M8 10.500l4 4 4-4M5 17v3h14v-3" /></Icon>;
export const Indent = () => <Icon><path d="M4 5v14M9 12h11M15.500 7.500l4.500 4.500-4.500 4.500" /></Icon>;
export const Outdent = () => <Icon><path d="M4 5v14M20 12H9M13.500 7.500 9 12l4.500 4.500" /></Icon>;
export const Undo = () => <Icon><path d="M9 7L4.5 11.5 9 16M5 11.500h9.500a5 5 0 0 1 0 10H12" /></Icon>;
export const Left = () => <Icon><path d="M14 6l-6 6 6 6" /></Icon>;
export const Right = () => <Icon><path d="M10 6l6 6-6 6" /></Icon>;
export const Grip = () => (
  <svg className="icon" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
    {[6, 12, 18].flatMap((y) => [<circle key={`a${y}`} cx="9" cy={y} r="1.900" />, <circle key={`b${y}`} cx="15" cy={y} r="1.900" />])}
  </svg>
);
