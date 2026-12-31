import { useEffect, useRef, useState } from 'react';
import { exportText, importText } from '../progress/log.ts';
import { Close } from './icons.tsx';

function copyOf(type: 'json' | 'txt') {
  const day = new Date().toLocaleDateString('sv-SE'); // Written as 2026-12-31.
  return new File([exportText()], `dibber-progress-${day}.${type}`, { type: type === 'json' ? 'application/json' : 'text/plain' });
}

function canSend() {
  try {
    // Phones refuse to share .json files, but plain text is fine.
    return navigator.canShare?.({ files: [new File([''], 'a.txt', { type: 'text/plain' })] }) ?? false;
  } catch {
    return false;
  }
}

export function ProgressDialog({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState<{ good: boolean; text: string }>();
  useEffect(() => dialog.current?.showModal(), []);

  const download = () => {
    const file = copyOf('json');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    setMessage({ good: true, text: `Saved as ${file.name}.` });
  };

  const send = () => {
    navigator.share({ files: [copyOf('txt')], title: 'Dibber progress' }).catch((error: DOMException) => {
      if (error.name !== 'AbortError') setMessage({ good: false, text: 'Sending didn’t work here. Try saving a copy instead.' });
    });
  };

  const add = async (file: File | undefined) => {
    if (!file) return;
    try {
      const count = importText(await file.text());
      setMessage({ good: true, text: count ? 'Added. Your map is up to date.' : 'You already had everything in that file.' });
      if (count) onImported();
    } catch (error) {
      setMessage({ good: false, text: (error as Error).message });
    }
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="sheet-inner">
        <header>
          <h1 id="sheet-title">Your progress</h1>
          <button type="button" className="icon-button" aria-label="Close" onClick={() => dialog.current?.close()}><Close /></button>
        </header>
        <p>Progress lives in this browser and goes nowhere else. To use another device, save a copy here and add it there.</p>
        <div className="sheet-actions">
          {canSend() && <button type="button" className="button button-main" onClick={send}>Send a copy</button>}
          <button type="button" className={canSend() ? 'button' : 'button button-main'} onClick={download}>Save a copy</button>
          <label className="button file-button">
            Add a copy
            <input
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={(event) => {
                void add(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
        </div>
        <p className="sheet-note">Adding a copy joins the two together. Nothing you’ve done here is lost.</p>
        <p role="status" className={message ? (message.good ? 'sheet-good' : 'sheet-bad') : undefined}>{message?.text}</p>
      </div>
    </dialog>
  );
}
