import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary'; // reads CLOUDINARY_URL
import { AppError } from '../utils/AppError.js';
import * as local from './storage.local.js';

// The only file that knows about Cloudinary. `raw` keeps the bytes exactly as uploaded.
const kind = { resource_type: 'raw', type: 'authenticated' };
const useLocal = () => process.env.STORAGE_DRIVER === 'local';

export function uploadPdf(buffer, extension = 'pdf') {
  const name = `${randomUUID()}.${extension}`;
  if (useLocal()) return local.save(name, buffer);
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ ...kind, public_id: `printx/orders/${name}` }, (err, res) => {
        if (!err) return resolve(res.public_id);
        console.error('Cloudinary upload failed', err.message);
        return reject(new AppError(502, 'STORAGE_FAILED', 'Upload failed. Please try again.'));
      })
      .end(buffer);
  });
}

export function signedPdfUrl(publicId, seconds = 300) {
  const expires_at = Math.floor(Date.now() / 1000) + seconds;
  const url = useLocal()
    ? local.signedUrl(publicId, expires_at)
    : cloudinary.utils.private_download_url(publicId, '', { ...kind, expires_at });
  return { url, expiresAt: new Date(expires_at * 1000).toISOString() };
}

/** Resolves only when the file is really gone, so `file.deletedAt` can be trusted. */
export async function deletePdf(publicId) {
  if (useLocal()) return local.remove(publicId);
  const { result } = await cloudinary.uploader.destroy(publicId, { ...kind, invalidate: true });
  if (result !== 'ok' && result !== 'not found') throw new Error(`Cloudinary said: ${result}`);
  return undefined;
}
