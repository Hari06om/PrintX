import { connect } from 'node:net';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/audit.js';

const TIMEOUT_MS = 20_000;
const CHUNK = 64 * 1024;

export const scannerHost = () => process.env.CLAMAV_HOST?.trim();

/** Sends the file with ClamAV's INSTREAM command: length and bytes, repeated, then a zero. */
function askClamAv(buffer) {
  return new Promise((resolve, reject) => {
    const port = Number(process.env.CLAMAV_PORT || 3310);
    const socket = connect({ host: scannerHost(), port });
    const timer = setTimeout(() => socket.destroy(new Error('timed out')), TIMEOUT_MS);
    let reply = '';
    socket.on('connect', () => {
      socket.write('zINSTREAM\0');
      for (let at = 0; at < buffer.length; at += CHUNK) {
        const part = buffer.subarray(at, at + CHUNK);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(part.length);
        socket.write(size);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', (data) => (reply += data));
    socket.on('error', reject);
    socket.on('close', () => {
      clearTimeout(timer);
      resolve(reply.replace(/\0/g, '').trim()); // does nothing after an error
    });
  });
}

/** Refuses infected files. Without CLAMAV_HOST it is off; with it, an unscanned file never passes. */
export async function scanFile(buffer) {
  if (!scannerHost()) return;
  let reply;
  try {
    reply = await askClamAv(buffer);
    if (!/^stream: (OK|.+ FOUND)$/.test(reply)) throw new Error(reply || 'empty answer');
  } catch (err) {
    console.error('Virus scan failed', err.message);
    throw new AppError(
      503,
      'SCAN_UNAVAILABLE',
      'Files cannot be checked right now. Please try again in a few minutes.',
    );
  }
  if (reply !== 'stream: OK') {
    audit('upload.infected', { signature: reply.slice('stream: '.length, -' FOUND'.length) });
    throw new AppError(422, 'FILE_INFECTED', 'This file was refused by the virus scan.');
  }
}
