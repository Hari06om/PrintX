/** Does one slow bcrypt call away from the main thread. auth.service.js starts it. */
import bcrypt from 'bcryptjs';
import { parentPort, workerData } from 'node:worker_threads';

const { method, args } = workerData; // "hashSync" or "compareSync"
parentPort.postMessage(bcrypt[method](...args));
