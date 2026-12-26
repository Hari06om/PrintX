import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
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

const OPEN_TIMEOUT_MS = 20_000;

/** Cloudinary's link stays on the server: it holds the API key and works for anyone who has it. */
async function openRemote(publicId) {
  const expires_at = Math.floor(Date.now() / 1000) + 60;
  const url = cloudinary.utils.private_download_url(publicId, '', { ...kind, expires_at });
  const abort = new AbortController();
  // Only for the answer to start. A slow phone may take longer to receive the file.
  const timer = setTimeout(() => abort.abort(), OPEN_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: abort.signal });
    if (!res.ok || !res.body) {
      await res.body?.cancel();
      throw new Error(`Cloudinary answered ${res.status}`);
    }
    return Readable.fromWeb(res.body);
  } finally {
    clearTimeout(timer);
  }
}

/** The file as a stream. The caller has already checked who is asking. */
export async function openPdf(publicId) {
  try {
    return await (useLocal() ? local.open(publicId) : openRemote(publicId));
  } catch (err) {
    console.error('File open failed', err.code ?? err.message);
    throw new AppError(502, 'STORAGE_FAILED', 'The file could not be opened. Please try again.');
  }
}

/** Resolves only when the file is really gone, so `file.deletedAt` can be trusted. */
export async function deletePdf(publicId) {
  if (useLocal()) return local.remove(publicId);
  const { result } = await cloudinary.uploader.destroy(publicId, { ...kind, invalidate: true });
  if (result !== 'ok' && result !== 'not found') throw new Error(`Cloudinary said: ${result}`);
  return undefined;
}
