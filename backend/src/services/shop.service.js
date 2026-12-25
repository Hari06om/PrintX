import { Shop } from '../models/Shop.js';
import { emitShopChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';

export const isAccepting = (shop) => shop.isOpen && shop.waitingCount < shop.maxWaitingOrders;

export const toShopView = (shop) => ({
  id: String(shop._id),
  name: shop.name,
  location: shop.location,
  isOpen: shop.isOpen,
  accepting: isAccepting(shop),
  waitingCount: shop.waitingCount,
  maxWaitingOrders: shop.maxWaitingOrders,
  avgMinutesPerOrder: shop.avgMinutesPerOrder,
  estimatedWaitMinutes: shop.waitingCount * shop.avgMinutesPerOrder,
  pricing: shop.pricing,
  supports: shop.supports,
});

export async function listShops({ onlyOpen = false } = {}) {
  const shops = await Shop.find(onlyOpen ? { isOpen: true } : {}).lean();
  return shops
    .map(toShopView)
    .sort(
      (a, b) =>
        b.accepting - a.accepting ||
        a.waitingCount - b.waitingCount ||
        a.name.localeCompare(b.name),
    );
}

export async function getShop(id) {
  const shop = await Shop.findById(id).lean();
  if (!shop) throw new AppError(404, 'NOT_FOUND', 'Shop not found.');
  return toShopView(shop);
}

/** { pricing: { a: 1 } } becomes { 'pricing.a': 1 }, so one rate can change alone. */
function flatten(changes) {
  const set = {};
  for (const [key, value] of Object.entries(changes)) {
    if (value !== null && typeof value === 'object') {
      for (const [inner, v] of Object.entries(value)) set[`${key}.${inner}`] = v;
    } else set[key] = value;
  }
  return set;
}

export async function updateShop(id, changes) {
  const filter = { _id: id };
  // Part of the query, so opening cannot slip in while the admin closes the shop.
  if (changes.isOpen) filter.closedByAdmin = { $ne: true };
  const shop = await Shop.findOneAndUpdate(
    filter,
    { $set: flatten(changes) }, // counters are not in the schema, so never written here
    { returnDocument: 'after', runValidators: true },
  );
  if (!shop) {
    throw (await Shop.exists({ _id: id }))
      ? new AppError(
          403,
          'SHOP_CLOSED_BY_ADMIN',
          'The campus admin closed this shop. Ask them first.',
        )
      : new AppError(404, 'NOT_FOUND', 'Shop not found.');
  }
  await emitShopChanged(shop.id);
  return toShopView(shop);
}
