import { verifyCode } from '../services/collection.service.js';
import { findOwnedOrder, listShopOrders } from '../services/order.service.js';
import { toOrderView } from '../services/orderView.service.js';
import * as shopService from '../services/shop.service.js';
import { changeStatus } from '../services/transition.service.js';
import { DEFAULT_QUEUE_STATUSES, shopOrdersQuery } from '../validators.js';

// The shop always comes from the session, never from the URL.
export async function getShop(req, res) {
  res.json({ shop: await shopService.getShop(req.user.shopId) });
}

export async function updateShop(req, res) {
  res.json({ shop: await shopService.updateShop(req.user.shopId, req.body) });
}

export async function listOrders(req, res) {
  const query = shopOrdersQuery.parse(req.query);
  // A token lookup searches every status; otherwise the default is the waiting queue.
  if (!query.status && !query.token) query.status = DEFAULT_QUEUE_STATUSES;
  res.json(await listShopOrders(req.user.shopId, query));
}

export async function updateStatus(req, res) {
  const { status, reason, paymentReceived } = req.body;
  await changeStatus({
    orderId: req.params.id,
    to: status,
    user: req.user,
    reason,
    paymentReceived,
  });
  const order = await findOwnedOrder(req.params.id, req.user);
  res.json({ order: await toOrderView(order, req.user) });
}

export async function verifyQr(req, res) {
  res.json({ order: await verifyCode({ code: req.body.code, shopId: req.user.shopId }) });
}
