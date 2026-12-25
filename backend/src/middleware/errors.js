import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

function toAppError(err, req) {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    return new AppError(
      422,
      'VALIDATION',
      'Check the highlighted fields.',
      err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    );
  }
  if (err instanceof multer.MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', 'The file must be 10 MB or smaller.')
      : new AppError(400, 'BAD_UPLOAD', 'Upload one file in the "file" field.');
  }
  if (err.type === 'entity.parse.failed') {
    return new AppError(400, 'BAD_JSON', 'The request body is not valid JSON.');
  }
  if (err.status >= 400 && err.status < 500) {
    return new AppError(err.status, 'BAD_REQUEST', 'The request could not be read.');
  }
  console.error(req.method, req.path, err); // full detail in logs only
  return new AppError(500, 'INTERNAL', 'Something went wrong. Please try again.');
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const e = toAppError(err, req);
  return res
    .status(e.status)
    .json({ error: { code: e.code, message: e.message, details: e.details } });
}
