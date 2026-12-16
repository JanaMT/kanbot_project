import { lazy, type ComponentType } from 'react';

const RELOAD_KEY = 'kanbot-chunk-reload';
const RELOAD_COOLDOWN_MS = 10_000;

/** The browser's message when a lazy chunk is gone (usually: the site was redeployed while this tab was open). */
const isChunkError = (error: unknown) =>
  error instanceof Error &&
  /dynamically imported module|Importing a module script failed|Loading chunk .* failed/i.test(error.message);

/**
 * After a new deploy the old hashed chunk files no longer exist, so a tab that was open
 * during the deploy fails on its next navigation. Reload once to pick up the new version.
 * The cooldown stops a reload loop if the failure is real (offline, server down).
 */
function loadOrReload<M>(load: () => Promise<M>): Promise<M> {
  return load().catch((error: unknown) => {
    if (!isChunkError(error)) throw error;
    try {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
      if (Date.now() - last > RELOAD_COOLDOWN_MS) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return new Promise<M>(() => {}); // the page is reloading: never resolve
      }
    } catch {
      // sessionStorage blocked: fall through and show the error
    }
    throw error;
  });
}

/**
 * React.lazy for named exports, plus a `preload()` that fetches the chunk early
 * (call it on hover/focus so the page is usually ready by the time the user clicks).
 */
export function lazyPage<M>(load: () => Promise<M>, pick: (module: M) => ComponentType) {
  const Page = lazy(() => loadOrReload(load).then((module) => ({ default: pick(module) })));
  const preload = () => {
    // A failed preload is fine: the real navigation retries and surfaces the error
    load().catch(() => {});
  };
  return Object.assign(Page, { preload });
}
