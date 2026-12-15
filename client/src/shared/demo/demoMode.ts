/**
 * Demo mode: the whole API runs inside the browser (see ./adapter.ts) so the
 * app works with no backend. Turn it on with VITE_DEMO_MODE=true.
 * Kept tiny on purpose: components import this file, so it must stay light.
 */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export const DEMO_STORAGE_KEY = 'kanbot-demo-db';
export const DEMO_EMAIL = 'demo@kanbot.dev';
export const DEMO_PASSWORD = 'password123';

/** Forgets every change made in the demo and starts again from the sample data. */
export function resetDemoData() {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Storage blocked: the demo then lives in memory only, and a reload resets it.
  }
  window.location.assign('/projects');
}
