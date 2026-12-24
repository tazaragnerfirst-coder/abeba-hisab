import { registerRootComponent } from 'expo';
import { openDatabaseAsync } from './web-sqlite';

// If the page cannot start, say why on the page instead of leaving it white.
const show = (why: string) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;padding:24px;background:#F1F1F3;color:#0D0D0F;font:16px system-ui,sans-serif;z-index:9;overflow:auto';
  box.textContent = `Abeba could not start in this browser. ${why}`;
  document.body.appendChild(box);
};

// On the web the database engine loads in the background; wait for it before the app starts.
export const start = () => {
  let running = false;
  const hint = !window.crossOriginIsolated ? ' (page is not cross-origin isolated: open it in Safari or Chrome, not in a private window, and reload once)' : '';
  const timer = setTimeout(() => show(`The database did not load in 20 seconds.${hint}`), 20000);
  window.addEventListener('error', (e) => { if (!running) show(`${e.message}${hint}`); });
  openDatabaseAsync('abeba.db')
    .then(() => import('../App'))
    .then((m) => { clearTimeout(timer); running = true; registerRootComponent(m.default); })
    .catch((e) => { clearTimeout(timer); show(`${e instanceof Error ? e.message : String(e)}${hint}`); });
};
