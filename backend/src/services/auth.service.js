import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { ShopRequest } from '../models/ShopRequest.js';
import { User } from '../models/User.js';
import { disconnectUser } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/audit.js';
import { oneAtATime } from '../utils/oneAtATime.js';

const COST = 12;
// Hashing is slow on purpose. In a worker and one at a time, a burst of logins waits in line while
// the rest of the site keeps answering.
const WORKER = new URL('./password.worker.js', import.meta.url);
const inTurn = oneAtATime();
const inWorker = (method, ...args) =>
  inTurn(async () => {
    const [result] = await once(new Worker(WORKER, { workerData: { method, args } }), 'message');
    return result;
  });
export const hashPassword = (password) => inWorker('hashSync', password, COST);
const matchesHash = (password, hash) => inWorker('compareSync', password, hash);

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

/** Only for someone who knows the password of the request, so it reveals nothing to others. */
const notApproved = ({ status }) =>
  status === 'pending'
    ? new AppError(
        403,
        'SHOP_PENDING',
        'Your shop is waiting for the campus admin to approve it. Try again later.',
      )
    : new AppError(
        403,
        'SHOP_DECLINED',
        'Your shop was not approved. Ask the campus admin, or send a new request.',
      );

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const request = user ? null : await ShopRequest.findOne({ email }).select('+passwordHash');
  const hash = (user ?? request)?.passwordHash ?? (await getDummyHash());
  const matches = await matchesHash(password, hash);
  if (request && matches) throw notApproved(request);
  if (!user || !matches) {
    throw new AppError(401, 'BAD_CREDENTIALS', 'Email or password is incorrect.');
  }
  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_BLOCKED', 'This account is blocked. Ask the campus admin.');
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
  if (!(await matchesHash(currentPassword, user.passwordHash))) {
    throw new AppError(422, 'VALIDATION', 'Check the highlighted fields.', [
      { field: 'currentPassword', message: 'This is not your current password.' },
    ]);
  }
  if (newPassword === currentPassword) {
    throw new AppError(422, 'VALIDATION', 'Check the highlighted fields.', [
      { field: 'newPassword', message: 'Choose a password you are not using now.' },
    ]);
  }
  const updated = await User.findOneAndUpdate(
    // Only while the password that was checked still counts: the admin may have just reset it.
    { _id: userId, passwordHash: user.passwordHash },
    {
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      $inc: { tokenVersion: 1 }, // logs out every other device
    },
    { returnDocument: 'after' },
  );
  if (!updated) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in.');
  disconnectUser(updated.id);
  audit('password.changed', { userId: updated.id });
  return updated;
}
