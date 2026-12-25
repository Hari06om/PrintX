import { randomBytes } from 'node:crypto';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createUser, hashPassword } from './auth.service.js';
import { toShopView } from './shop.service.js';
import { audit } from '../utils/audit.js';
import { disconnectUser, emitShopChanged } from '../socket.js';

const toKeeperView = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  shopId: String(user.shopId),
});

export async function listShopsWithKeepers() {
  const [shops, keepers] = await Promise.all([
    Shop.find().sort({ name: 1 }).lean(),
    User.find({ role: 'shopkeeper' }).select('name email shopId').sort({ name: 1 }).lean(),
  ]);
  return shops.map((shop) => ({
    ...toShopView(shop),
    shopkeepers: keepers.filter((k) => String(k.shopId) === String(shop._id)).map(toKeeperView),
  }));
}

export async function createShop(fields) {
  const shop = await Shop.create(fields);
  await emitShopChanged(shop.id);
  return toShopView(shop);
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

/** Blocks or unblocks an account at once. Admins are out of reach, so nobody can lock them out. */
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
