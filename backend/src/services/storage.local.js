/**
 * Development stand-in for Cloudinary, used only with STORAGE_DRIVER=local.
 * config/env.js refuses it in production.
 */
import { mkdir, open as openFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../../.local-uploads/', import.meta.url));
const inDir = (name) => path.join(DIR, path.basename(name));

export async function save(name, buffer) {
  await mkdir(DIR, { recursive: true });
  await writeFile(inDir(name), buffer);
  return name;
}

export const remove = (name) => rm(inDir(name), { force: true });

export const open = async (name) => (await openFile(inDir(name))).createReadStream();
