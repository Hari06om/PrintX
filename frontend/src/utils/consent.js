import { useSyncExternalStore } from 'react';

const KEY = 'printx-counting';
// The first version asked about page visits only. A "no" to that still counts, a "yes" does not.
const OLD_KEY = 'printx-visit-counting';
const listeners = new Set();
let answer; // 'yes', 'no' or null when the visitor has not answered

function read() {
  if (answer !== undefined) return answer;
  answer = null;
  try {
    answer = localStorage.getItem(KEY);
    if (!answer && localStorage.getItem(OLD_KEY) === 'no') answer = 'no';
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

export const countingAllowed = () => read() === 'yes';
export const useConsent = () => useSyncExternalStore(subscribe, read);
