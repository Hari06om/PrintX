import { textRules } from '../../utils/rules.js';

export const emailRules = {
  required: 'Enter your email.',
  pattern: { value: /^\s*\S+@\S+\.\S+\s*$/, message: 'Enter a valid email.' },
};
export const nameRules = textRules(60);
export const newPasswordRules = {
  required: 'Choose a password.',
  minLength: { value: 8, message: 'Use at least 8 characters.' },
  maxLength: { value: 72, message: 'Use at most 72 characters.' },
};
