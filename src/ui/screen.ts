export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function reveal(element: Element | null | undefined) {
  element?.scrollIntoView({ block: 'nearest', behavior: prefersStill() ? 'auto' : 'smooth' });
}

/** Puts a phone's keyboard away, so feedback isn't hidden behind it. */
export function closeKeyboard() {
  if (matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
}
