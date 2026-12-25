import * as visitService from '../services/visit.service.js';

export async function count(req, res) {
  await visitService.countVisit(req.body.page);
  res.status(204).end();
}

export async function summary(_req, res) {
  res.json({ visits: await visitService.visitSummary() });
}
