import { connectDb, disconnectDb } from '../config/db.js';
import { loadEnv } from '../config/env.js';
import { ENDED, Order } from '../models/Order.js';
import { deleteOrderFile } from '../services/transition.service.js';

/** Retries the files of ended orders that could not be deleted the first time. */
export async function cleanup() {
  const result = { deleted: 0, failed: 0 };
  const orders = Order.find({
    status: { $in: ENDED },
    'file.deletedAt': { $exists: false },
  }).select('+file.publicId');
  for await (const order of orders) {
    result[(await deleteOrderFile(order)) ? 'deleted' : 'failed'] += 1;
  }
  return result;
}

if (process.argv[1] === import.meta.filename) {
  connectDb(loadEnv().MONGODB_URI)
    .then(cleanup)
    .then(({ deleted, failed }) => {
      console.log(`Deleted ${deleted} files, ${failed} failed.`);
      process.exitCode = failed ? 1 : 0;
    })
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(disconnectDb);
}
