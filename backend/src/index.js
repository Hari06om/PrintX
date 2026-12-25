import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadEnv } from './config/env.js';
import { cleanup } from './scripts/cleanup.js';
import { startSockets } from './socket.js';

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** `--frontend <folder>` also serves a built frontend. Without it this is only an API. */
function readFrontendDir() {
  const { values } = parseArgs({ options: { frontend: { type: 'string' } } });
  if (!values.frontend) return undefined;
  const dir = path.resolve(values.frontend);
  if (!existsSync(path.join(dir, 'index.html'))) {
    throw new Error(`No frontend build in ${dir}. Run "npm run build" first.`);
  }
  return dir;
}

export async function start() {
  const env = loadEnv();
  const frontendDir = readFrontendDir();
  await connectDb(env.MONGODB_URI);
  const server = createServer(createApp({ frontendDir }));
  const io = startSockets(server);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.PORT, resolve);
  });
  console.log(`PrintX API is running on port ${env.PORT}`);

  // The privacy policy promises that a failed file delete is tried again.
  const retryDeletes = () => cleanup().catch((err) => console.error('Cleanup failed', err.message));
  retryDeletes();
  const timer = setInterval(retryDeletes, SIX_HOURS);

  // Render sends SIGTERM on each deploy: finish open requests, then leave.
  const stop = async () => {
    clearInterval(timer);
    await io.close(); // also closes the HTTP server
    await disconnectDb();
  };
  process.once('SIGTERM', () => stop().then(() => process.exit(0)));
  process.once('SIGINT', () => stop().then(() => process.exit(0)));
}

if (process.argv[1] === import.meta.filename) {
  start().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
