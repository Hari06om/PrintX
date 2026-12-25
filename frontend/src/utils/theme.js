const KEY = 'printx-theme';
const root = document.documentElement;

export const getTheme = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');

export function applyTheme(theme) {
  root.dataset.theme = theme;
}

/** Uses the saved choice, or the device setting on the first visit. */
export function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage can be blocked; the device setting still works.
  }
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(saved ?? device);
}

export function saveTheme(theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // The choice then lasts until the page closes.
  }
}
