import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 10, fieldSize: 1024 },
  defParamCharset: 'utf8', // keeps file names in Hindi and other scripts readable
}).single('file');

// Each upload stays in memory until it is answered.
const MAX_UPLOADS = 12;
const MAX_UPLOADS_PER_USER = 3; // the same as active orders, so a double click still works
const uploads = new Map(); // user id -> uploads in progress
let total = 0;

function takePlace(userId) {
  const own = uploads.get(userId) ?? 0;
  if (own >= MAX_UPLOADS_PER_USER) {
    throw new AppError(429, 'TOO_MANY_REQUESTS', 'Wait until your other uploads have finished.');
  }
  if (total >= MAX_UPLOADS) {
    throw new AppError(503, 'SERVER_BUSY', 'Many people are uploading. Try again in a minute.');
  }
  uploads.set(userId, own + 1);
  total += 1;
  let taken = true;
  return () => {
    if (!taken) return;
    taken = false;
    total -= 1;
    const left = uploads.get(userId) - 1;
    if (left) uploads.set(userId, left);
    else uploads.delete(userId);
  };
}

/** Runs after requireAuth. */
export function uploadPdfField(req, res, next) {
  const leave = takePlace(req.user.id);
  let received = false;
  // The file is in use until the answer, also when the browser has gone. No event tells that:
  // "close" comes too early then, and "finish" never.
  const { end } = res;
  res.end = function endAndLeave(...args) {
    leave();
    return end.apply(this, args);
  };
  res.once('close', () => {
    if (!received) leave();
  });

  receive(req, res, (err) => {
    received = true;
    if (!err || err instanceof multer.MulterError) return next(err);
    // Broken form data arrives as a plain Error.
    return next(new AppError(400, 'BAD_UPLOAD', 'The upload was not complete. Try again.'));
  });
}
