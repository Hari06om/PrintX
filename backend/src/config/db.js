import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { PageVisit } from '../models/PageVisit.js';
import { Payment } from '../models/Payment.js';
import { RevokedSession } from '../models/RevokedSession.js';
import { Shop } from '../models/Shop.js';
import { ShopRequest } from '../models/ShopRequest.js';
import { User } from '../models/User.js';

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // The unique indexes guard tokens and double orders, so wait until they exist.
  await Promise.all([
    User.init(),
    Shop.init(),
    Order.init(),
    PageVisit.init(),
    Payment.init(),
    ShopRequest.init(),
    RevokedSession.init(),
  ]);
}

export const disconnectDb = () => mongoose.disconnect();
