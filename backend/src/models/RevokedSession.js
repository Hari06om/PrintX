import { Schema, model } from 'mongoose';

/** A session that was logged out before it expired. The id is a hash, never the token itself. */
const revokedSessionSchema = new Schema({
  _id: String,
  expiresAt: { type: Date, required: true },
});
// After this moment the token is refused anyway, so MongoDB removes the entry.
revokedSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RevokedSession = model('RevokedSession', revokedSessionSchema);
