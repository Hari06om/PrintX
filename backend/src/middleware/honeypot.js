import { AppError } from '../utils/AppError.js';

/** `subject` is hidden on the sign-up form. People never see it; simple bots fill in every field. */
export function honeypot(req, _res, next) {
  if (req.body?.subject) {
    throw new AppError(422, 'SPAM_CHECK', 'This account could not be created.');
  }
  next();
}
