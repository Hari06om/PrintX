import { PDFDocument } from 'pdf-lib';
import { AppError } from '../utils/AppError.js';

export async function inspectPdf(buffer) {
  const head = buffer.subarray(0, 1024).toString('latin1');
  if (!head.includes('%PDF-')) {
    throw new AppError(422, 'NOT_A_PDF', 'This file is not a PDF.');
  }
  try {
    const pdf = await PDFDocument.load(buffer, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
    const pageCount = pdf.getPageCount();
    if (pageCount < 1) throw new Error('empty');
    return { pageCount };
  } catch (err) {
    if (/encrypted/i.test(err.message)) {
      throw new AppError(422, 'PDF_LOCKED', 'Remove the password and upload again.');
    }
    throw new AppError(422, 'PDF_UNREADABLE', 'This PDF is damaged. Export it again.');
  }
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
