import * as shopService from '../services/shop.service.js';
import { shopListQuery } from '../validators.js';

export async function list(req, res) {
  const { open } = shopListQuery.parse(req.query);
  res.json({ shops: await shopService.listShops({ onlyOpen: open === 'true' }) });
}

export async function getOne(req, res) {
  res.json({ shop: await shopService.getShop(req.params.id) });
}
