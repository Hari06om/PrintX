const KEY = 'printx-theme';
const root = document.documentElement;

export const getTheme = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');

export function applyTheme(theme) {
  root.dataset.theme = theme;
}

/** Light, unless this person chose dark mode before. */
export function initTheme() {
  let saved;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // Storage can be blocked; light mode still works.
  }
  applyTheme(saved === 'dark' ? 'dark' : 'light');
}

export function saveTheme(theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // The choice then lasts until the page closes.
  }
}
