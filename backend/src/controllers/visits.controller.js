import * as visitService from '../services/visit.service.js';

export async function count(req, res) {
  const { page, event } = req.body;
  await (event ? visitService.countEvent(event) : visitService.countVisit(page));
  res.status(204).end();
}

export async function summary(_req, res) {
  res.json({ visits: await visitService.visitSummary() });
}
