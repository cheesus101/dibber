import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab, undo } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { bracketMatching, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { highlighter } from './highlight.ts';
import { SymbolBar } from './SymbolBar.tsx';

interface Props {
  start: string;
  onChange: (code: string) => void;
  onSubmit: () => void;
}

export function Editor({ start, onChange, onSubmit }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onChange, onSubmit });
  latest.current = { onChange, onSubmit };

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: start,
        selection: { anchor: start.length },
        extensions: [
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (latest.current.onSubmit(), true) }])),
          lineNumbers(),
          history(),
          drawSelection(),
          python(),
          indentUnit.of('    '),
          bracketMatching(),
          closeBrackets(),
          highlightActiveLine(),
          syntaxHighlighting(highlighter),
          EditorView.lineWrapping,
          // Keep the typing line clear of the symbol keys, which float over the editor's end.
          EditorView.scrollMargins.of(() => (document.documentElement.classList.contains('keyboard-open') ? { bottom: 64 } : null)),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.contentAttributes.of({
            'aria-label': 'Your program',
            'aria-describedby': 'editor-help',
            autocapitalize: 'off',
            autocorrect: 'off',
            autocomplete: 'off',
            spellcheck: 'false',
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
    // The editor owns its text once it exists, so `start` is only read once.
  }, []);

  return (
    <div className="editor">
      <div ref={host} />
      <SymbolBar
        target={() => {
          const editor = view.current;
          if (!editor) return null;
          editor.focus();
          return {
            insert: (text) => editor.dispatch(editor.state.replaceSelection(text), { scrollIntoView: true, userEvent: 'input.type' }),
            move: (by) => {
              const head = Math.min(editor.state.doc.length, Math.max(0, editor.state.selection.main.head + by));
              editor.dispatch({ selection: { anchor: head }, scrollIntoView: true });
            },
            undo: () => void undo(editor),
          };
        }}
      />
      <p id="editor-help" className="editor-help">
        Ctrl or Cmd + Enter checks your program. To leave the editor by keyboard, press Esc, then Tab.
      </p>
    </div>
  );
}
