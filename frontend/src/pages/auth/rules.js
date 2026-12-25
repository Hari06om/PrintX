import { textRules } from '../../utils/rules.js';

export const nameRules = textRules(60);
export const newPasswordRules = {
  required: 'Choose a password.',
  minLength: { value: 8, message: 'Use at least 8 characters.' },
  maxLength: { value: 72, message: 'Use at most 72 characters.' },
  // The server's limit is 72 bytes, and emoji and many alphabets take several per character.
  validate: (v) =>
    new TextEncoder().encode(v).length <= 72 ||
    'This password is too long. Emoji and non-Latin letters count as more than one character.',
};
