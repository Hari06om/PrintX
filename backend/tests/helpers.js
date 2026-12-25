import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { connectDb } from '../src/config/db.js';
import { Shop } from '../src/models/Shop.js';
import { User } from '../src/models/User.js';

export const PASSWORD = 'correct-horse';
export const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
export const JPG = Buffer.from('ffd8ffe000104a464946', 'hex');

let replSet;
export async function startDb() {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } }); // transactions need this
  await connectDb(replSet.getUri());
}
export async function stopDb() {
  await mongoose.disconnect();
  await replSet?.stop();
}

export async function makePdf(pages = 1) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i += 1) pdf.addPage();
  return Buffer.from(await pdf.save({ useObjectStreams: false }));
}
export async function makeLockedPdf() {
  const text = (await makePdf()).toString('latin1');
  return Buffer.from(text.replace(/trailer\s*<</, 'trailer\n<< /Encrypt 1 0 R'), 'latin1');
}

let n = 0;
const fastHash = bcrypt.hashSync(PASSWORD, 4);
export const makeUser = (fields = {}) => {
  n += 1;
  return User.create({
    name: `Person ${n}`,
    email: `p${n}@test.dev`,
    passwordHash: fastHash,
    ...fields,
  });
};
export const makeShop = (fields = {}) =>
  Shop.create({
    name: 'Block 34',
    location: 'Ground floor',
    pricing: { bwPerPagePaise: 200, colorPerPagePaise: 1000 },
    ...fields,
  });

/** A logged-in HTTP client. */
export async function loginAs(app, user) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD }).expect(200);
  return agent;
}

export function postOrder(agent, { shop, file, name = 'notes.pdf', key, ...fields }) {
  const req = agent.post('/api/orders').set('Idempotency-Key', key ?? crypto.randomUUID());
  const all = { shopId: shop.id, copies: 1, colorMode: 'bw', ...fields };
  for (const [k, v] of Object.entries(all)) req.field(k, v);
  return req.attach('file', file, name);
}
