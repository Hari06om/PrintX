import { pipeline } from 'node:stream/promises';
import * as orderService from '../services/order.service.js';
import { toOrderView } from '../services/orderView.service.js';
import { buildReceiptPdf, toReceipt } from '../services/receipt.service.js';
import { transactionIdOf, withPaymentInfo } from '../services/payment.service.js';
import { changeStatus } from '../services/transition.service.js';
import { AppError } from '../utils/AppError.js';
import { audit } from '../utils/audit.js';
import { myOrdersQuery, requestIdSchema } from '../validators.js';

// An uploaded file may show itself, and run or load nothing.
const FILE_POLICY =
  "default-src 'none'; img-src 'self'; object-src 'self'; style-src 'unsafe-inline'";

export async function create(req, res) {
  if (!req.file) throw new AppError(422, 'NOT_A_PDF', 'Choose a PDF to print.');
  const order = await orderService.createOrder({
    studentId: req.user.id,
    requestId: requestIdSchema.parse(req.get('Idempotency-Key')),
    input: req.body,
    file: req.file,
  });
  res.status(201).json({ order: await toOrderView(order, req.user) });
}

export async function listMine(req, res) {
  const list = await orderService.listMyOrders(req.user.id, myOrdersQuery.parse(req.query));
  res.json({ ...list, orders: await withPaymentInfo(list.orders) });
}

export async function getOne(req, res) {
  const order = await orderService.findOwnedOrder(req.params.id, req.user);
  res.json({ order: await toOrderView(order, req.user) });
}

export async function cancel(req, res) {
  const order = await changeStatus({ orderId: req.params.id, to: 'cancelled', user: req.user });
  res.json({ order: await toOrderView(order, req.user) });
}

async function readReceipt(req) {
  const order = await orderService.findOwnedOrder(req.params.id, req.user);
  return { ...toReceipt(order), transactionId: await transactionIdOf(order) };
}

export async function receipt(req, res) {
  res.json({ receipt: await readReceipt(req) });
}

export async function receiptPdf(req, res) {
  const data = await readReceipt(req);
  res
    .set('Cache-Control', 'no-store')
    .type('pdf')
    .attachment(`printx-receipt-${data.number}.pdf`)
    .send(await buildReceiptPdf(data));
}

/** Opens in the browser, or downloads with `?download=1`. The type was decided at upload. */
export async function file(req, res) {
  const { id } = req.params;
  const { stream, mimeType, name } = await orderService.openOrderFile(id, req.user);
  res.attachment(name); // writes the name safely, whatever script it uses
  const download = req.query.download === '1';
  audit(download ? 'file.downloaded' : 'file.opened', { orderId: id, userId: req.user.id });
  if (!download) {
    res.set('Content-Disposition', res.get('Content-Disposition').replace('attachment', 'inline'));
  }
  res.type(mimeType).set({
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': FILE_POLICY,
  });
  await pipeline(stream, res).catch((err) => {
    // The headers are gone, so the connection just ends. A closed tab is no failure.
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('File send failed', id, err.code);
  });
}
