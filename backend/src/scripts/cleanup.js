import { connectDb, disconnectDb } from '../config/db.js';
import { loadEnv } from '../config/env.js';
import { ACTIVE, ENDED, Order } from '../models/Order.js';
import { deleteOrderFile, expireOrder } from '../services/transition.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PREVIEW_DAYS = 7;

/** 0 means that forgotten orders are never closed. */
export const expiryDays = () => Number(process.env.ORDER_EXPIRY_DAYS || 0);

/** Active orders that nobody has moved on for this many days. */
const forgotten = (days) => {
  const before = new Date(Date.now() - days * DAY_MS);
  return { before, query: { status: { $in: ACTIVE }, updatedAt: { $lt: before } } };
};

/**
 * 1. Closes forgotten orders, only when ORDER_EXPIRY_DAYS is set.
 * 2. Deletes the files of ended orders that could not be deleted the first time.
 * One order that fails never stops the others.
 */
export async function cleanup() {
  const result = { closed: 0, deleted: 0, failed: 0 };
  const days = expiryDays();
  if (days > 0) {
    const { before, query } = forgotten(days);
    for await (const { _id, status } of Order.find(query).select('status').lean()) {
      try {
        if (await expireOrder({ orderId: _id, status, before })) result.closed += 1;
      } catch (err) {
        console.error('Closing a forgotten order failed', String(_id), err.message);
        result.failed += 1;
      }
    }
  }
  const orders = Order.find({
    status: { $in: ENDED },
    'file.deletedAt': { $exists: false },
  }).select('+file.publicId');
  for await (const order of orders) {
    result[(await deleteOrderFile(order)) ? 'deleted' : 'failed'] += 1;
  }
  return result;
}

/** What cleanup would do. It changes nothing. */
export async function previewCleanup() {
  const days = expiryDays() || PREVIEW_DAYS;
  const [orders, files] = await Promise.all([
    Order.countDocuments(forgotten(days).query),
    Order.countDocuments({ status: { $in: ENDED }, 'file.deletedAt': { $exists: false } }),
  ]);
  return { days, enabled: expiryDays() > 0, orders, files };
}

async function main() {
  await connectDb(loadEnv().MONGODB_URI);
  if (process.argv.includes('--preview')) {
    const { days, enabled, orders, files } = await previewCleanup();
    console.log(`Active orders untouched for ${days} days: ${orders}. Nothing was changed.`);
    console.log(`Files of ended orders still to delete: ${files}.`);
    if (!enabled) console.log('ORDER_EXPIRY_DAYS is not set, so these orders are never closed.');
    return;
  }
  const { closed, deleted, failed } = await cleanup();
  console.log(`Closed ${closed} forgotten orders. Retried files: ${deleted} deleted.`);
  if (failed) console.log(`${failed} failed and will be tried again.`);
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] === import.meta.filename) {
  main()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(disconnectDb);
}
