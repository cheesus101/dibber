import { useSyncExternalStore } from 'react';
import { getPythonStatus, startPython, watchPythonStatus } from '../python/client.ts';

export const usePython = () => useSyncExternalStore(watchPythonStatus, getPythonStatus);

/** Shown only while the learner is waiting for Python. */
export function PythonStatus() {
  const status = usePython();
  if (status.state === 'ready') return null;
  if (status.state === 'failed') {
    return (
      <div className="python-status" role="alert">
        <p>Python didn’t load. The first visit needs a connection.</p>
        <button type="button" className="button" onClick={startPython}>Try again</button>
      </div>
    );
  }
  const percent = Math.round(status.progress * 100);
  return (
    <div className="python-status" role="status">
      <p>{percent < 100 ? 'Fetching Python. It’s quicker after the first visit.' : 'Starting Python. Nearly there.'}</p>
      <div className="meter" role="progressbar" aria-label="Python download" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
