// The quiet notice of a new version (docs/systems/client.md#offline): a line and a button at the top of the
// title, where nothing of a run or of another screen's header is under it. Restarting reloads on the new version; "Later" hides it for this
// visit. A page whose version changed under it (another tab restarted) reloads at the same calm moments.
import { useEffect, useState } from 'react';
import { type Screen, useFlow } from '../app/flow';
import { useT } from '../i18n/i18n';
import { applyUpdate, reloadIfStale, useUpdate } from '../platform/offline';
import { Button } from './kit/kit';

/** A run, and its result: a reload waits until they are left. */
const BUSY: ReadonlySet<Screen> = new Set(['run', 'result']);

export function UpdateNotice() {
  const t = useT();
  const ready = useUpdate((s) => s.ready);
  const stale = useUpdate((s) => s.stale);
  const screen = useFlow((s) => s.screen);
  const [later, setLater] = useState(false);
  const calm = !BUSY.has(screen);
  const shown = screen === 'title';

  useEffect(() => {
    if (calm && stale) reloadIfStale();
  }, [calm, stale]);

  if (!ready || later || !shown) return null;
  return (
    <aside className="eb-update" role="status" data-testid="update">
      <p>{t('ui.update.ready')}</p>
      <Button variant="primary" data-testid="update-restart" onClick={applyUpdate}>
        {t('ui.update.restart')}
      </Button>
      <Button variant="quiet" data-testid="update-later" onClick={() => setLater(true)}>
        {t('ui.update.later')}
      </Button>
    </aside>
  );
}
