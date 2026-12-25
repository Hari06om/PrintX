/**
 * `npm run demo`: the whole app with no accounts to create. It uses a real but temporary
 * MongoDB and keeps files on this computer. Everything is lost when it stops.
 */
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

console.log('Starting a temporary MongoDB. The first run downloads it, which takes a while.');
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });

Object.assign(process.env, {
  NODE_ENV: 'development',
  PORT: process.env.PORT ?? '4000',
  APP_ORIGIN: process.env.APP_ORIGIN ?? 'http://localhost:5173',
  MONGODB_URI: replSet.getUri('printx'),
  JWT_SECRET: randomBytes(32).toString('hex'),
  STORAGE_DRIVER: 'local',
});

const { start } = await import('../index.js');
const { seed } = await import('./seed.js');
await start();
const password = 'printx-demo';
console.table(
  await seed({
    studentPassword: password,
    shopkeeperPassword: password,
    adminPassword: password,
  }),
);
console.log(`Every demo account uses the password "${password}".`);
console.log(`Open ${process.env.APP_ORIGIN}`);

mongoose.connection.once('close', () => replSet.stop());
