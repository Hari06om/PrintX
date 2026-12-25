import * as adminService from '../services/admin.service.js';

const noStore = (res) => res.set('Cache-Control', 'no-store'); // replies hold a password

export async function listShops(_req, res) {
  res.json({ shops: await adminService.listShopsWithKeepers() });
}

export async function createShop(req, res) {
  res.status(201).json({ shop: await adminService.createShop(req.body) });
}

export async function createShopkeeper(req, res) {
  noStore(res)
    .status(201)
    .json(await adminService.createShopkeeper(req.body));
}

export async function resetPassword(req, res) {
  noStore(res).json(await adminService.resetShopkeeperPassword(req.params.id));
}
