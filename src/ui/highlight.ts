import { pythonLanguage } from '@codemirror/lang-python';
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';

/** One set of colours for the editor and for code that is only shown. */
export const highlighter = tagHighlighter([
  { tag: [t.keyword, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], class: 'tok-keyword' },
  { tag: [t.string, t.special(t.string)], class: 'tok-string' },
  { tag: [t.number, t.bool, t.null], class: 'tok-number' },
  { tag: [t.function(t.variableName), t.function(t.definition(t.variableName)), t.function(t.propertyName)], class: 'tok-function' },
  { tag: t.comment, class: 'tok-comment' },
  { tag: [t.operator, t.punctuation, t.bracket], class: 'tok-operator' },
]);

export type Token = { text: string; className?: string };

/** Splits code into coloured pieces, line by line. */
export function tokenLines(code: string): Token[][] {
  const lines: Token[][] = [[]];
  const push = (text: string, className?: string) =>
    text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines.at(-1)!.push({ text: part, className });
    });
  let at = 0;
  highlightTree(pythonLanguage.parser.parse(code), highlighter, (from, to, className) => {
    push(code.slice(at, from));
    push(code.slice(from, to), className);
    at = to;
  });
  push(code.slice(at));
  return lines;
}
