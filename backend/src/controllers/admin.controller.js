import * as adminService from '../services/admin.service.js';
import * as adminOrders from '../services/adminOrders.service.js';
import * as shopRequests from '../services/shopRequest.service.js';
import { adminOrdersQuery, orderSummaryQuery, usersQuery } from '../validators.js';

const noStore = (res) => res.set('Cache-Control', 'no-store'); // replies hold a password

export async function listShops(_req, res) {
  res.json({ shops: await adminService.listShopsWithKeepers() });
}

export async function createShop(req, res) {
  res.status(201).json({ shop: await adminService.createShop(req.body) });
}

export async function updateShop(req, res) {
  const { id } = req.params;
  res.json({
    shop: await adminService.updateShop({ id, changes: req.body, adminId: req.user.id }),
  });
}

export async function moveShopkeeper(req, res) {
  const move = { id: req.params.id, shopId: req.body.shopId, adminId: req.user.id };
  res.json({ shopkeeper: await adminService.moveShopkeeper(move) });
}

export async function listUsers(req, res) {
  res.json(await adminService.listUsers(usersQuery.parse(req.query)));
}

export async function listOrders(req, res) {
  res.json(await adminOrders.listOrders(adminOrdersQuery.parse(req.query)));
}

export async function orderSummary(req, res) {
  res.json({ summary: await adminOrders.summary(orderSummaryQuery.parse(req.query)) });
}

export async function createShopkeeper(req, res) {
  noStore(res)
    .status(201)
    .json(await adminService.createShopkeeper(req.body));
}

export async function resetPassword(req, res) {
  noStore(res).json(await adminService.resetShopkeeperPassword(req.params.id));
}

export async function listShopRequests(_req, res) {
  res.json({ requests: await shopRequests.listRequests() });
}

export async function approveShopRequest(req, res) {
  res.status(201).json({ shop: await shopRequests.approveRequest(req.params.id) });
}

export async function declineShopRequest(req, res) {
  await shopRequests.declineRequest(req.params.id);
  res.status(204).end();
}

export async function setAccountStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  res.json({ user: await adminService.setAccountStatus({ id, status, adminId: req.user.id }) });
}
