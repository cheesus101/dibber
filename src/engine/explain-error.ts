/** Puts a Python error into plain English. Shown beneath the full message. */
import type { PyError } from '../python/protocol.ts';

const quoted = (text: string) => /'([^']*)'/.exec(text)?.[1];

/** `known` lists instructions the learner has been given, so a slip in one can be named. */
export function explainError(error: PyError, code: string, known: string[] = []): string {
  const { type, message } = error;
  const where = error.line ? `Line ${error.line}: ` : '';
  const line = error.line ? (code.split('\n')[error.line - 1] ?? '') : '';
  const say = (text: string) => where + (where ? text : text.charAt(0).toUpperCase() + text.slice(1));

  switch (type) {
    case 'NameError':
    case 'UnboundLocalError': {
      const name = quoted(message);
      if (!name) break;
      // Python suggests the nearest name it knows, even one the learner has never met.
      const guess = /Did you mean: '([^']+)'/.exec(error.traceback)?.[1];
      if (guess && known.includes(guess)) return say(`Python doesn’t know \`${name}\`. Did you mean \`${guess}\`?`);
      const ignore = guess && !new RegExp(`\\b${guess}\\b`).test(code) ? ` (Its suggestion, \`${guess}\`, is only a guess.)` : '';
      const madeLater = code.split('\n').some((text, index) => index >= (error.line ?? 0) && new RegExp(`^\\s*${name}\\s*=[^=]`).test(text));
      if (madeLater) return say(`Python doesn’t know \`${name}\` yet. It only gets a value further down, and Python reads from the top.${ignore}`);
      const otherCase = code.match(/[A-Za-z_]\w*/g)?.find((word) => word !== name && word.toLowerCase() === name.toLowerCase());
      if (otherCase) return say(`Python doesn’t know \`${name}\`. Capital letters matter, so \`${name}\` and \`${otherCase}\` are different names.`);
      return say(`Python doesn’t know the name \`${name}\`. Either it was never given a value, it’s spelt differently elsewhere, or it’s text that needs quote marks.${ignore}`);
    }
    case 'IndentationError':
    case 'TabError':
      if (/unexpected indent/.test(message)) return say('there are extra spaces at the start of this line. Python uses that space to group lines, so it matters.');
      if (/expected an indented block/.test(message)) return say('Python expected this line to start with four spaces, because the line above it opens a block.');
      return say('the spaces at the start of this line don’t line up with the lines around it.');
    case 'SyntaxError':
      if (/cannot assign to (literal|expression)|cannot assign to .* here/.test(message)) {
        return say('Python can’t give a value to what’s on the left of the `=`. The left side has to be a name. (Ignore the tip about `==` for now: it’s for comparing values.)');
      }
      if (/was never closed/.test(message)) return say(`there’s an opening \`${quoted(message) ?? '('}\` without a partner to close it.`);
      if (/unmatched/.test(message)) return say(`there’s a closing \`${quoted(message) ?? ')'}\` without a partner that opens it.`);
      if (/unterminated .*string/.test(message)) return say('some text starts with a quote mark but never ends with a matching one.');
      if (/expected ':'/.test(message)) return say('this kind of line needs a colon `:` at the end.');
      if (/Missing parentheses/.test(message)) return say('`print` needs round brackets around whatever it shows.');
      if (/Perhaps you forgot a comma/.test(message)) return say('Python found two things side by side with nothing joining them. An operator such as `+`, or a comma, may be missing.');
      if (/invalid character/.test(message)) return say('there’s a character here Python doesn’t use, such as a curly quote or a `×` sign.');
      if (/=\s*$/.test(line.replace(/#.*/, ''))) return say('there’s nothing to the right of the `=`, so there’s no value to name.');
      return say('Python can’t read this as an instruction. Look for a missing symbol, an extra one, or two things run together. The slip may be just before the `^` marks.');
    case 'TypeError':
      if (/unsupported operand|can only concatenate|must be str/.test(message)) return say('this mixes kinds of value that don’t go together, such as text and a number.');
      if (/keyword argument/.test(message)) return say('inside round brackets, a single `=` sets an option, and there isn’t one with that name. To ask whether two things are equal, use `==`.');
      if (/not callable/.test(message)) return say('there are round brackets after something that isn’t an instruction to run.');
      if (/argument/.test(message)) return say('an instruction was given too many values, or too few.');
      return say('a value here is the wrong kind for what you’re doing with it.');
    case 'ValueError':
      if (/invalid literal for int/.test(message)) return say('Python was asked to turn some text into a whole number, but the text isn’t one.');
      return say('the kind of value is fine, but this particular one can’t be used here.');
    case 'ZeroDivisionError':
      return say('this divides by zero, which has no answer.');
    case 'IndexError':
      return say('this asks for a position beyond the end. Remember that counting starts at 0.');
    case 'KeyError':
      return say(`there’s no entry called ${message} in this dictionary.`);
    case 'AttributeError':
      return say('this kind of value doesn’t have the thing named after the dot.');
    case 'ModuleNotFoundError':
    case 'ImportError':
      return say('Python can’t find what you’re importing. Check the spelling.');
    case 'FileNotFoundError':
      return say('there’s no file with that name in that place.');
    case 'RecursionError':
      return say('a function kept calling itself and never stopped.');
    case 'EOFError':
      return say('the program asked for more input than it was given.');
  }
  return say('Python hit a problem it couldn’t get past. The last line of the message names it.');
}
