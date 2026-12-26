import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AppError } from '../utils/AppError.js';
import { oneAtATime } from '../utils/oneAtATime.js';

const WORKER = fileURLToPath(new URL('./pdf.worker.js', import.meta.url));
const MAX_HEAP = '--max-old-space-size=128'; // MB
const MAX_MS = 10_000;
const PROBLEMS = {
  PDF_LOCKED: 'Remove the password and upload again.',
  PDF_UNREADABLE: 'This PDF is damaged. Export it again.',
};
const inTurn = oneAtATime(); // so several files together never need more than one file's memory

/**
 * Resolves to { pageCount } or { problem }. This is a process and not a worker thread, because
 * running out of memory in a thread can end the whole server.
 */
function readInProcess(buffer) {
  return new Promise((resolve, reject) => {
    const options = { timeout: MAX_MS, killSignal: 'SIGKILL', env: {} }; // it needs no secrets
    const child = execFile(process.execPath, [MAX_HEAP, WORKER], options, (err, answer) => {
      process.off('exit', stop);
      if (!err) return resolve(JSON.parse(answer));
      // Stopped for its time, or ended by a signal (134 on Windows) for its memory.
      if (err.killed || err.signal || err.code === 134) {
        return resolve({ problem: 'PDF_UNREADABLE' });
      }
      return reject(err);
    });
    const stop = () => child.kill('SIGKILL');
    process.once('exit', stop); // a file that never finishes must not outlive the server
    child.stdin.on('error', () => {}); // it ended before reading everything; reported above
    child.stdin.end(buffer);
  });
}

export async function inspectPdf(buffer) {
  const head = buffer.subarray(0, 1024).toString('latin1');
  if (!head.includes('%PDF-')) {
    throw new AppError(422, 'NOT_A_PDF', 'This file is not a PDF.');
  }
  const { pageCount, problem } = await inTurn(() => readInProcess(buffer));
  if (problem) throw new AppError(422, problem, PROBLEMS[problem]);
  return { pageCount };
}

const UNKNOWN_TYPE = 'application/octet-stream'; // sent by some phones for every file
const JPG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const startsWith = (buffer, signature) => buffer.subarray(0, signature.length).equals(signature);

/**
 * Decides what a file really is from its content. The name and the type sent by the browser must
 * agree with it, so a photo renamed to .pdf is refused.
 */
export async function inspectFile({ buffer, originalname, mimetype }) {
  const extension = originalname.split('.').pop().toLowerCase();
  const claims = (...types) => !mimetype || [...types, UNKNOWN_TYPE].includes(mimetype);
  if (['jpg', 'jpeg', 'png'].includes(extension)) {
    if (!claims('image/jpeg', 'image/jpg', 'image/png')) {
      throw new AppError(422, 'NOT_AN_IMAGE', 'This file is not a JPG or PNG image.');
    }
    const isPng = startsWith(buffer, PNG);
    if (!isPng && !startsWith(buffer, JPG)) {
      throw new AppError(422, 'NOT_AN_IMAGE', 'This file is not a JPG or PNG image.');
    }
    return isPng
      ? { pageCount: 1, mimeType: 'image/png', extension: 'png' }
      : { pageCount: 1, mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (extension !== 'pdf' || !claims('application/pdf', 'application/x-pdf')) {
    throw new AppError(422, 'NOT_A_PDF', 'This file is not a PDF.');
  }
  const { pageCount } = await inspectPdf(buffer);
  return { pageCount, mimeType: 'application/pdf', extension: 'pdf' };
}
