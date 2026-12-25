import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { PageVisit } from '../models/PageVisit.js';
import { Shop } from '../models/Shop.js';
import { User } from '../models/User.js';

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // The unique indexes guard tokens and double orders, so wait until they exist.
  await Promise.all([User.init(), Shop.init(), Order.init(), PageVisit.init()]);
}

export const disconnectDb = () => mongoose.disconnect();
