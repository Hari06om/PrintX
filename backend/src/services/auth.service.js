import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const COST = 12;
export const hashPassword = (password) => bcrypt.hash(password, COST);

// Compared when the email is unknown, so timing does not reveal which emails exist.
let dummyHash;
const getDummyHash = () => (dummyHash ??= hashPassword('no-such-user'));

export const toUserView = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  ...(user.shopId && { shopId: user.shopId.toString() }),
  ...(user.mustChangePassword && { mustChangePassword: true }),
});

/** Creates a user and turns a duplicate email into a clear 409. */
export async function createUser(fields) {
  try {
    return await User.create(fields);
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email exists. Log in instead.');
  }
}

export async function registerStudent({ name, email, password }) {
  return createUser({ name, email, passwordHash: await hashPassword(password), role: 'student' });
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !matches) {
    throw new AppError(401, 'BAD_CREDENTIALS', 'Email or password is incorrect.');
  }
  return user;
}

export async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  return user;
}

export async function changePassword({ userId, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(422, 'VALIDATION', 'Check the highlighted fields.', [
      { field: 'currentPassword', message: 'This is not your current password.' },
    ]);
  }
  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  await user.save();
  return user;
}
