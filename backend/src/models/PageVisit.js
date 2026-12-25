import { Schema, model } from 'mongoose';

/** One counter per page and day. It holds nothing about who visited. */
const pageVisitSchema = new Schema({
  day: { type: String, required: true }, // 2026-12-25, campus time
  page: { type: String, required: true },
  count: { type: Number, default: 0, min: 0 },
});
pageVisitSchema.index({ day: 1, page: 1 }, { unique: true });

export const PageVisit = model('PageVisit', pageVisitSchema);
