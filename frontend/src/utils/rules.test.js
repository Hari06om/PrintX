import { expect, it } from 'vitest';
import { newPasswordRules } from '../pages/auth/rules.js';
import { emailRules } from './rules.js';

it('allows an email of 120 characters, not counting spaces around it', () => {
  const email = (length) => `${'a'.repeat(length - 9)}@test.dev`;
  expect(emailRules.validate(` ${email(120)} `)).toBe(true);
  expect(emailRules.validate(email(121))).toMatch(/at most 120/);
});

it('measures a new password in bytes, like the server', () => {
  expect(newPasswordRules.validate('a'.repeat(72))).toBe(true);
  expect(newPasswordRules.validate('न'.repeat(24))).toBe(true); // 3 bytes each
  expect(newPasswordRules.validate('न'.repeat(25))).toMatch(/too long/);
  expect(newPasswordRules.validate('🔑'.repeat(19))).toMatch(/too long/); // 4 bytes each
});
