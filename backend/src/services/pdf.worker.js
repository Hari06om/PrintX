/**
 * Reads one PDF and ends. pdf.service.js starts it as a process of its own with little memory and
 * time, because a harmful PDF can use up both. The file comes in on stdin, the answer goes to stdout.
 */
import { createRequire } from 'node:module';
import { buffer } from 'node:stream/consumers';
import { PDFDocument } from 'pdf-lib';

/**
 * A PDF of a few KB can unpack into gigabytes. The memory limit of Node does not count this
 * data and pdf-lib has no limit, so its decoder gets one: what all compressed parts need together.
 */
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;
let unpackedBytes = 0;
const { default: DecodeStream } = createRequire(import.meta.url)(
  'pdf-lib/cjs/core/streams/DecodeStream.js',
);
const { ensureBuffer } = DecodeStream.prototype;
DecodeStream.prototype.ensureBuffer = function limited(requested) {
  const size = this.buffer.byteLength;
  if (requested > size) {
    unpackedBytes += Math.max(requested, size * 2) - size; // a full buffer at least doubles
    if (unpackedBytes > MAX_UNPACKED_BYTES) throw new Error('unpacks into too much data');
  }
  return ensureBuffer.call(this, requested);
};

async function read(bytes) {
  try {
    const pdf = await PDFDocument.load(bytes, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
    const pageCount = pdf.getPageCount();
    return pageCount < 1 ? { problem: 'PDF_UNREADABLE' } : { pageCount };
  } catch (err) {
    return { problem: /encrypted/i.test(err.message) ? 'PDF_LOCKED' : 'PDF_UNREADABLE' };
  }
}

console.warn = () => {}; // pdf-lib reports every odd object
process.stdout.write(JSON.stringify(await read(await buffer(process.stdin))));
