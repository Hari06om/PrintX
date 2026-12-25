import mongoose from 'mongoose';
import { Shop } from '../models/Shop.js';
import { ShopRequest } from '../models/ShopRequest.js';
import { User } from '../models/User.js';
import { emitShopChanged } from '../socket.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword } from './auth.service.js';
import { toShopView } from './shop.service.js';

const toRequestView = (request) => ({
  id: String(request._id),
  name: request.name,
  email: request.email,
  shopName: request.shopName,
  location: request.location,
  pricing: request.pricing,
  createdAt: request.createdAt,
});

export async function requestShop({ name, email, password, shopName, location, pricing }) {
  if (await User.exists({ email })) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email exists. Use another email.');
  }
  const passwordHash = await hashPassword(password);
  await ShopRequest.deleteOne({ email, status: 'declined' }); // they may try again
  try {
    await ShopRequest.create({ name, email, passwordHash, shopName, location, pricing });
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new AppError(409, 'REQUEST_PENDING', 'A request with this email is already waiting.');
  }
}

export async function listRequests() {
  const requests = await ShopRequest.find({ status: 'pending' })
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();
  return requests.map(toRequestView);
}

const alreadyHandled = () =>
  new AppError(404, 'NOT_FOUND', 'This request was already approved or declined.');

/** The shop, the account and the removed request succeed together or not at all. */
export async function approveRequest(id) {
  let shop;
  try {
    await mongoose.connection.transaction(async (session) => {
      const request = await ShopRequest.findOneAndDelete(
        { _id: id, status: 'pending' },
        { session },
      ).select('+passwordHash');
      if (!request) throw alreadyHandled();
      const { name, email, passwordHash, shopName, location, pricing } = request.toObject();
      // Closed until the shopkeeper opens it, so no order arrives before anyone is there.
      [shop] = await Shop.create([{ name: shopName, location, pricing, isOpen: false }], {
        session,
      });
      await User.create([{ name, email, passwordHash, role: 'shopkeeper', shopId: shop._id }], {
        session,
      });
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    throw new AppError(
      409,
      'EMAIL_TAKEN',
      'This email got another account in the meantime. Decline the request.',
    );
  }
  await emitShopChanged(shop.id);
  return toShopView(shop);
}

export async function declineRequest(id) {
  const request = await ShopRequest.findOneAndUpdate(
    { _id: id, status: 'pending' },
    { status: 'declined', declinedAt: new Date() },
  );
  if (!request) throw alreadyHandled();
}
