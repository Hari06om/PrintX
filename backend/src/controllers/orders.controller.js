import * as orderService from '../services/order.service.js';
import { toOrderView } from '../services/orderView.service.js';
import { buildReceiptPdf, toReceipt } from '../services/receipt.service.js';
import { changeStatus } from '../services/transition.service.js';
import { AppError } from '../utils/AppError.js';
import { myOrdersQuery, requestIdSchema } from '../validators.js';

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
  res.json(await orderService.listMyOrders(req.user.id, myOrdersQuery.parse(req.query)));
}

export async function getOne(req, res) {
  const order = await orderService.findOwnedOrder(req.params.id, req.user);
  res.json({ order: await toOrderView(order, req.user) });
}

export async function cancel(req, res) {
  const order = await changeStatus({ orderId: req.params.id, to: 'cancelled', user: req.user });
  res.json({ order: await toOrderView(order, req.user) });
}

export async function receipt(req, res) {
  const order = await orderService.findOwnedOrder(req.params.id, req.user);
  res.json({ receipt: toReceipt(order) });
}

export async function receiptPdf(req, res) {
  const data = toReceipt(await orderService.findOwnedOrder(req.params.id, req.user));
  res
    .set('Cache-Control', 'no-store')
    .type('pdf')
    .attachment(`printx-receipt-${data.number}.pdf`)
    .send(await buildReceiptPdf(data));
}

export async function fileLink(req, res) {
  const link = await orderService.getFileLink(req.params.id, req.user);
  res.set('Cache-Control', 'no-store').json(link);
}
