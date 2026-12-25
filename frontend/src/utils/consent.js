import { useSyncExternalStore } from 'react';

const KEY = 'printx-visit-counting';
const listeners = new Set();
let answer; // 'yes', 'no' or null when the visitor has not answered

function read() {
  if (answer !== undefined) return answer;
  answer = null;
  try {
    answer = localStorage.getItem(KEY);
  } catch {
    // Storage can be blocked. The question then returns on the next visit.
  }
  // A browser-wide "do not track me" signal is an answer too.
  if (!answer && navigator.globalPrivacyControl) answer = 'no';
  return answer;
}

export function saveConsent(value) {
  answer = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // The answer then lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useConsent = () => useSyncExternalStore(subscribe, read);
