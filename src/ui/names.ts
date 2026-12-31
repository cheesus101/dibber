/**
 * What to offer as buttons on a phone, so nothing has to be copied out by hand:
 * any `code` in the question, and the names the learner has already made.
 * Nothing else, so the buttons never give anything away.
 */
const LONGEST = 40;
const MOST = 14;

export function namesFor(prompt: string, code: string): string[] {
  // Lone symbols are left out, because they have keys of their own.
  const asked = [...prompt.matchAll(/`([^`]+)`/g)].map((match) => match[1]!).filter((text) => /\w/.test(text) && text.length <= LONGEST);
  const made = code.split('\n').flatMap((line) => {
    const bare = line.replace(/#.*/, '');
    const several = /^\s*((?:\w+\s*,\s*)*\w+)\s*(?:[-+*/%]|\/\/)?=(?!=)/.exec(bare)?.[1]?.split(/\s*,\s*/) ?? [];
    const others = [/\bfor\s+(\w+)\s+in\b/, /^\s*def\s+(\w+)/].flatMap((pattern) => pattern.exec(bare)?.[1] ?? []);
    return [...several, ...others].filter((name) => /^[A-Za-z_]/.test(name));
  });
  const names = [...asked, ...made].filter((name) => name !== 'print');
  return [...new Set([...names.slice(0, MOST), 'print'])];
}

/** What to type for a name, and where the cursor goes afterwards. */
export function namePieces(name: string, before: string): { text: string; caret: number } {
  const space = /\w/.test(before) && /^\w/.test(name) ? ' ' : '';
  const text = space + (name === 'print' ? 'print()' : name);
  // Leave the cursor inside empty brackets, ready for what goes in them.
  return { text, caret: text.endsWith('()') ? text.length - 1 : text.length };
}
