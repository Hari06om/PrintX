import { randomBytes } from 'node:crypto';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/text.js';
import { createUser, hashPassword } from './auth.service.js';
import { paginate } from './order.service.js';
import { toShopView, updateShop as saveShop } from './shop.service.js';
import { audit } from '../utils/audit.js';
import { disconnectUser, emitShopChanged } from '../socket.js';

// Accounts made before `status` existed have none, and are active.
const isBlocked = ({ status = 'active' }) => status !== 'active';

const toKeeperView = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  shopId: String(user.shopId),
  blocked: isBlocked(user),
});

export async function listShopsWithKeepers() {
  const [shops, keepers] = await Promise.all([
    Shop.find().sort({ name: 1 }).lean(),
    // A removed shopkeeper is "deactivated": gone from the shop, but the account record stays.
    User.find({ role: 'shopkeeper', status: { $ne: 'deactivated' } })
      .select('name email shopId status')
      .sort({ name: 1 })
      .lean(),
  ]);
  return shops.map((shop) => ({
    ...toShopView(shop),
    closedByAdmin: Boolean(shop.closedByAdmin),
    shopkeepers: keepers.filter((k) => String(k.shopId) === String(shop._id)).map(toKeeperView),
  }));
}

export async function createShop(fields) {
  const shop = await Shop.create(fields);
  await emitShopChanged(shop.id);
  return toShopView(shop);
}

/** Closing keeps every order. Allowing it again leaves the shop closed until its people open it. */
export async function updateShop({ id, changes, adminId }) {
  const shop = await saveShop(id, { ...changes, ...(changes.closedByAdmin && { isOpen: false }) });
  audit('shop.changed', { shopId: id, adminId, fields: Object.keys(changes) });
  return shop;
}

const newTemporaryPassword = () => randomBytes(9).toString('base64url'); // 12 characters

/** The temporary password is returned once and only its hash is stored. */
export async function createShopkeeper({ name, email, shopId }) {
  if (!(await Shop.exists({ _id: shopId }))) {
    throw new AppError(404, 'NOT_FOUND', 'Shop not found.');
  }
  const temporaryPassword = newTemporaryPassword();
  const user = await createUser({
    name,
    email,
    shopId,
    role: 'shopkeeper',
    mustChangePassword: true,
    passwordHash: await hashPassword(temporaryPassword),
  });
  return { shopkeeper: toKeeperView(user), temporaryPassword };
}

export async function resetShopkeeperPassword(id) {
  const temporaryPassword = newTemporaryPassword();
  const user = await User.findOneAndUpdate(
    { _id: id, role: 'shopkeeper' }, // never a student or another admin
    {
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Shopkeeper not found.');
  disconnectUser(user.id);
  audit('password.reset', { userId: user.id });
  return { shopkeeper: toKeeperView(user), temporaryPassword };
}

/** They log in again, so no open screen or live connection stays with the old shop. */
export async function moveShopkeeper({ id, shopId, adminId }) {
  if (!(await Shop.exists({ _id: shopId }))) {
    throw new AppError(404, 'NOT_FOUND', 'Shop not found.');
  }
  const user = await User.findOneAndUpdate(
    { _id: id, role: 'shopkeeper' },
    { shopId, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Shopkeeper not found.');
  disconnectUser(user.id);
  audit('shopkeeper.moved', { userId: user.id, shopId, adminId });
  return toKeeperView(user);
}

export async function listUsers({ page, role, blocked, q }) {
  const filter = {};
  if (role) filter.role = role;
  if (blocked) filter.status = { $in: ['suspended', 'deactivated'] };
  if (q) {
    const text = { $regex: escapeRegex(q), $options: 'i' };
    filter.$or = [{ name: text }, { email: text }];
  }
  const query = User.find(filter)
    .select('name email role status shopId createdAt')
    .sort({ createdAt: -1, _id: -1 })
    .populate('shopId', 'name');
  const { rows, hasMore } = await paginate(query, page);
  const users = rows.map((user) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status ?? 'active',
    shopName: user.shopId?.name,
    createdAt: user.createdAt,
  }));
  return { users, page, hasMore };
}

/**
 * Blocks or unblocks an account at once. Its orders and payments stay.
 * Admins are out of reach, so nobody can lock them out.
 */
export async function setAccountStatus({ id, status, adminId }) {
  const user = await User.findOneAndUpdate(
    { _id: id, role: { $ne: 'admin' } },
    { status, $inc: { tokenVersion: 1 } }, // unblocking later does not bring old sessions back
    { returnDocument: 'after' },
  );
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found.');
  disconnectUser(user.id);
  audit('account.status', { userId: user.id, status, adminId });
  return { id: user.id, name: user.name, email: user.email, role: user.role, status };
}
