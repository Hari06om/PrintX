import { deflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';
import { inspectFile, inspectPdf } from '../src/services/pdf.service.js';
import { calculatePrice } from '../src/services/pricing.service.js';
import { buildReceiptPdf, paymentText } from '../src/services/receipt.service.js';
import { RULES } from '../src/services/transition.service.js';
import { escapeRegex, shortenFileName } from '../src/utils/text.js';
import { createOrderSchema, registerSchema, statusSchema } from '../src/validators.js';
import { JPG, PNG, makeLockedPdf, makePdf } from './helpers.js';

const shop = {
  supports: { color: true, duplex: true },
  pricing: { bwPerPagePaise: 200, colorPerPagePaise: 1000 },
};

describe('price', () => {
  it('is pages x copies x rate', () => {
    expect(calculatePrice({ shop, pageCount: 12, copies: 2, colorMode: 'bw' })).toEqual({
      unitPricePaise: 200,
      totalPricePaise: 4800,
    });
    expect(
      calculatePrice({ shop, pageCount: 3, copies: 1, colorMode: 'color' }).totalPricePaise,
    ).toBe(3000);
  });
  it('costs the same per page when double-sided', () => {
    const job = { shop, pageCount: 4, copies: 1, colorMode: 'bw' };
    expect(calculatePrice({ ...job, sides: 'double' })).toEqual(calculatePrice(job));
  });
  it('refuses options the shop does not offer', () => {
    const plain = { ...shop, supports: { color: false, duplex: false } };
    const job = { shop: plain, pageCount: 1, copies: 1 };
    expect(() => calculatePrice({ ...job, colorMode: 'color' })).toThrow(/colour/);
    expect(() => calculatePrice({ ...job, colorMode: 'bw', sides: 'double' })).toThrow(/double/);
  });
});

describe('file check', () => {
  const code = (promise) => promise.then(() => 'accepted').catch((e) => e.code);

  it('counts the pages of a real PDF', async () => {
    expect(await inspectPdf(await makePdf(12))).toEqual({ pageCount: 12 });
  });
  it('refuses a small PDF that unpacks into a huge one', async () => {
    const packed = deflateSync(Buffer.alloc(100 * 1024 * 1024, ' '));
    const [start, end] = (await makePdf()).toString('latin1').split(/(?=xref\n)/);
    const bomb = Buffer.concat([
      Buffer.from(
        `${start}99 0 obj\n<</Type/ObjStm/N 0/First 0/Filter/FlateDecode/Length ${packed.length}>>\nstream\n`,
        'latin1',
      ),
      packed,
      Buffer.from(`\nendstream\nendobj\n${end}`, 'latin1'),
    ]);
    expect(bomb.length).toBeLessThan(200 * 1024);
    expect(await code(inspectPdf(bomb))).toBe('PDF_UNREADABLE');
  });
  it('still reads a PDF with compressed objects', async () => {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < 300; i += 1) pdf.addPage();
    const file = Buffer.from(await pdf.save({ useObjectStreams: true }));
    expect(await inspectPdf(file)).toEqual({ pageCount: 300 });
  });
  it('gives renamed, damaged and locked files different errors', async () => {
    const pdf = await makePdf(3);
    expect(await code(inspectFile({ buffer: PNG, originalname: 'a.pdf' }))).toBe('NOT_A_PDF');
    expect(await code(inspectPdf(Buffer.from('%PDF-1.7 nothing here')))).toBe('PDF_UNREADABLE');
    expect(await code(inspectPdf(pdf.subarray(0, 60)))).toBe('PDF_UNREADABLE');
    expect(await code(inspectPdf(await makeLockedPdf()))).toBe('PDF_LOCKED');
  });
  it('accepts JPG and PNG photos as one page, and checks their content', async () => {
    expect(await inspectFile({ buffer: PNG, originalname: 'a.PNG' })).toMatchObject({
      pageCount: 1,
      mimeType: 'image/png',
    });
    expect(await inspectFile({ buffer: JPG, originalname: 'a.jpeg' })).toMatchObject({
      pageCount: 1,
      mimeType: 'image/jpeg',
    });
    const text = Buffer.from('hello');
    expect(await code(inspectFile({ buffer: text, originalname: 'a.png' }))).toBe('NOT_AN_IMAGE');
    expect(await code(inspectFile({ buffer: text, originalname: 'a.docx' }))).toBe('NOT_A_PDF');
  });
});

it('allows exactly the status changes in the blueprint', () => {
  const allowed = Object.entries(RULES).flatMap(([to, r]) => r.from.map((f) => `${f}>${to}`));
  expect(allowed.sort()).toEqual(
    [
      'pending>cancelled',
      'pending>printing',
      'printing>ready',
      'pending>rejected',
      'printing>rejected',
      'ready>collected',
      'ready>not_collected',
    ].sort(),
  );
  const freeing = Object.keys(RULES).filter((k) => RULES[k].freesSlot);
  expect(freeing.sort()).toEqual(['cancelled', 'ready', 'rejected']);
});

describe('schemas', () => {
  const order = { shopId: 'a'.repeat(24), colorMode: 'bw' };
  it.each(['0', '-1', '1.5', '51', 'two', ''])('refuses %s copies', (copies) => {
    expect(createOrderSchema.safeParse({ ...order, copies }).success).toBe(false);
  });
  it('drops a price and a role sent by the browser', () => {
    const parsed = createOrderSchema.parse({ ...order, copies: '2', totalPricePaise: 1 });
    expect(parsed).toEqual({ ...order, copies: 2, sides: 'single' });
    const user = { name: 'Asha', email: ' A@B.CO ', password: 'long-enough', role: 'admin' };
    expect(registerSchema.parse(user)).toEqual({
      name: 'Asha',
      email: 'a@b.co',
      password: 'long-enough',
    });
  });
  it('needs a reason to reject and a payment answer to collect', () => {
    expect(statusSchema.safeParse({ status: 'rejected' }).success).toBe(false);
    expect(statusSchema.safeParse({ status: 'collected' }).success).toBe(false);
    expect(statusSchema.safeParse({ status: 'cancelled' }).success).toBe(false);
  });
});

it('stops at once when an environment variable is missing or unsafe', () => {
  const env = {
    APP_ORIGIN: 'https://printx.example',
    MONGODB_URI: 'mongodb+srv://u:p@c.mongodb.net/printx',
    JWT_SECRET: 'x'.repeat(64),
    CLOUDINARY_URL: 'cloudinary://1:2@name',
  };
  expect(loadEnv(env).PORT).toBe(4000);
  const bad = (change) => () => loadEnv({ ...env, ...change });
  expect(bad({ MONGODB_URI: undefined })).toThrow(/MONGODB_URI/);
  expect(bad({ CLOUDINARY_URL: undefined })).toThrow(/CLOUDINARY_URL/);
  expect(bad({ APP_ORIGIN: 'https://printx.example/' })).toThrow(/final slash/);
  expect(bad({ JWT_SECRET: 'replace-with-64-random-hex-characters' })).toThrow(/placeholder/);
  expect(bad({ STORAGE_DRIVER: 'local', NODE_ENV: 'production' })).toThrow(/development only/);
});

it('builds a receipt PDF even when a shop name uses another script', async () => {
  const receipt = {
    number: 'PX-1',
    tokenNumber: 1,
    createdAt: new Date(),
    shop: { name: 'प्रिंट Shop', location: 'x'.repeat(120) },
    pageCount: 1,
    copies: 1,
    options: { colorMode: 'bw', sides: 'single' },
    unitPricePaise: 250,
    totalPricePaise: 250,
    status: 'ready',
    paymentStatus: 'unpaid',
  };
  expect(await inspectPdf(await buildReceiptPdf(receipt))).toEqual({ pageCount: 1 });
  expect(paymentText(receipt)).toBe('Pay at counter');
  expect(paymentText({ ...receipt, status: 'rejected' })).toBe('No payment due');
});

it('keeps the extension of a long file name', () => {
  const short = shortenFileName(`${'a'.repeat(200)}.pdf`);
  expect(short).toHaveLength(120);
  expect(short.endsWith('a.pdf')).toBe(true);
  expect(shortenFileName('notes.pdf')).toBe('notes.pdf');
});

it('escapes text before it goes into a regular expression', () => {
  expect(new RegExp(escapeRegex('.*')).test('Asha')).toBe(false);
});
