import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 10, fieldSize: 1024 },
  defParamCharset: 'utf8', // keeps file names in Hindi and other scripts readable
}).single('file');

export function uploadPdfField(req, res, next) {
  receive(req, res, (err) => {
    if (!err || err instanceof multer.MulterError) return next(err);
    // Broken form data arrives as a plain Error.
    return next(new AppError(400, 'BAD_UPLOAD', 'The upload was not complete. Try again.'));
  });
}
