/**
 * Development stand-in for Cloudinary, used only with STORAGE_DRIVER=local.
 * config/env.js refuses it in production. Links are signed and expire, like the real ones.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../utils/AppError.js';

const DIR = fileURLToPath(new URL('../../.local-uploads/', import.meta.url));
const NAME = /^[\da-f-]{36}\.(pdf|png|jpg)$/;

const sign = (name, expires) =>
  createHmac('sha256', process.env.JWT_SECRET).update(`${name}:${expires}`).digest('hex');

export async function save(name, buffer) {
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, name), buffer);
  return name;
}

export const remove = (name) => rm(path.join(DIR, path.basename(name)), { force: true });

export const signedUrl = (name, expires) =>
  `/api/local-files/${name}?expires=${expires}&signature=${sign(name, expires)}`;

export function serveLocalFile(req, res) {
  const { name } = req.params;
  const { expires, signature } = req.query;
  const expected = Buffer.from(sign(name, expires));
  const given = Buffer.from(String(signature));
  const valid = given.length === expected.length && timingSafeEqual(given, expected);
  if (!NAME.test(name) || !valid || Number(expires) * 1000 < Date.now()) {
    throw new AppError(404, 'NOT_FOUND', 'This link has expired.');
  }
  res.set('Cache-Control', 'no-store').sendFile(name, { root: DIR, dotfiles: 'allow' });
}
