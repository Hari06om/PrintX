import { z } from 'zod';
import { AppError } from './utils/AppError.js';
import { ACCOUNT_STATUSES, ROLES } from './models/User.js';
import { STATUSES, WAITING } from './models/Order.js';
import { PAYMENT_STATUSES } from './models/Payment.js';
import { EVENTS } from './services/visit.service.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = z.string().regex(OBJECT_ID, 'Invalid id');
const email = z.string().trim().toLowerCase().max(120).pipe(z.email('Enter a valid email.'));
const personName = z.string().trim().min(2, 'Enter at least 2 characters.').max(60);
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.')
  // bcrypt reads 72 bytes at most, and some characters take more than one.
  .refine((p) => Buffer.byteLength(p) <= 72, 'This password is too long.');

const paise = z.number().int().min(1, 'The rate must be above zero.').max(100_000);
const waitingLimit = z.number().int().min(1).max(200);
// MongoDB refuses a search that contains a null byte.
const searchText = z
  .string()
  .trim()
  .max(60)
  .refine((q) => !q.includes('\0'), 'Invalid search');
const page = z.coerce.number().int().min(1).max(10_000).default(1);

// No role field: public registration always creates a student.
export const registerSchema = z.object({
  name: personName,
  email,
  password: newPassword,
  turnstileToken: z.string().max(2048).optional(), // read by middleware/turnstile.js
});

const shopName = z.string().trim().min(2, 'Enter at least 2 characters.').max(80);
const shopLocation = z.string().trim().min(2, 'Enter at least 2 characters.').max(120);
const pricing = z.object({ bwPerPagePaise: paise, colorPerPagePaise: paise });

export const registerShopSchema = registerSchema.extend({
  shopName,
  location: shopLocation,
  pricing,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(120),
  password: z.string().min(1).max(200),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword,
});

export const createOrderSchema = z.object({
  shopId: objectId,
  copies: z.coerce
    .number('Copies must be a whole number from 1 to 50.')
    .int('Copies must be a whole number from 1 to 50.')
    .min(1, 'Copies must be a whole number from 1 to 50.')
    .max(50, 'Copies must be a whole number from 1 to 50.'),
  colorMode: z.enum(['bw', 'color']),
  sides: z.enum(['single', 'double']).default('single'),
});
export const requestIdSchema = z.uuid('Idempotency-Key must be a UUID');

export const statusSchema = z.discriminatedUnion('status', [
  z.object({ status: z.enum(['printing', 'ready', 'not_collected']) }),
  z.object({
    status: z.literal('rejected'),
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(200),
  }),
  z.object({ status: z.literal('collected'), paymentReceived: z.boolean() }),
]);

export const verifyPaymentSchema = z.object({
  razorpayPaymentId: z.string().regex(/^pay_\w{1,40}$/),
  signature: z.string().regex(/^[a-f\d]{64}$/),
});

export const verifyQrSchema = z.object({ code: z.string().trim().min(1).max(200) });

export const shopSettingsSchema = z
  .object({
    isOpen: z.boolean(),
    maxWaitingOrders: waitingLimit,
    avgMinutesPerOrder: z.number().int().min(1).max(60),
    pricing: pricing.partial(),
    supports: z.object({ color: z.boolean(), duplex: z.boolean() }).partial(),
  })
  .partial();

export const newShopSchema = z.object({
  name: shopName,
  location: shopLocation,
  maxWaitingOrders: waitingLimit.default(20),
  pricing,
});
export const adminShopSchema = z
  .object({
    name: shopName,
    location: shopLocation,
    maxWaitingOrders: waitingLimit,
    pricing: pricing.partial(),
    closedByAdmin: z.boolean(),
  })
  .partial();
export const moveShopkeeperSchema = z.object({ shopId: objectId });
export const newShopkeeperSchema = z.object({ name: personName, email, shopId: objectId });

export const accountStatusSchema = z.object({ status: z.enum(ACCOUNT_STATUSES) });

export const visitSchema = z.union([
  z.strictObject({ page: z.string().min(1).max(200) }),
  z.strictObject({ event: z.enum(EVENTS) }),
]);

const statusList = z
  .string()
  .transform((s) => s.split(','))
  .pipe(z.array(z.enum(STATUSES)));
export const shopListQuery = z.object({ open: z.enum(['true', 'false']).optional() });
export const myOrdersQuery = z.object({ page, group: z.enum(['active', 'past']).optional() });
export const shopOrdersQuery = z.object({
  page,
  status: statusList.optional(),
  token: z.coerce.number().int().min(1).optional(),
  q: searchText.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export const orderSummaryQuery = z.object({
  shopId: objectId.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export const adminOrdersQuery = orderSummaryQuery.extend({
  page,
  status: statusList.optional(),
  payment: z.enum(['paid', 'unpaid', 'refunded']).optional(),
  q: searchText.optional(),
});
export const myPaymentsQuery = z.object({
  page,
  status: z.enum(PAYMENT_STATUSES).optional(),
});
export const shopPaymentsQuery = z.object({
  page,
  status: z.enum(PAYMENT_STATUSES).optional(),
  q: searchText.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export const adminPaymentsQuery = shopPaymentsQuery.extend({
  shopId: objectId.optional(),
  shopkeeperId: objectId.optional(),
  studentId: objectId.optional(),
});
export const usersQuery = z.object({
  page,
  role: z.enum(ROLES).optional(),
  blocked: z.literal('true').optional(),
  q: searchText.optional(),
});
export const DEFAULT_QUEUE_STATUSES = WAITING;

export const validate = (schema) => (req, _res, next) => {
  req.body = schema.parse(req.body ?? {}); // unknown keys are dropped
  next();
};

/** For router.param: a malformed id can never match a record, so it is simply not found. */
export function checkId(_req, _res, next, value) {
  if (!OBJECT_ID.test(value)) throw new AppError(404, 'NOT_FOUND', 'Not found.');
  next();
}
