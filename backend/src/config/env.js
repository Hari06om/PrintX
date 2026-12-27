import { z } from 'zod';

const blankIsUnset = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    APP_ORIGIN: z
      .string()
      .regex(/^https?:\/\/[^/\s]+$/, 'must be a full address without a final slash'),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or +srv'),
    JWT_SECRET: z
      .string()
      .min(32, 'must be at least 32 characters')
      .refine((s) => !s.startsWith('replace-with'), 'still has the placeholder value'),
    CLOUDINARY_URL: z
      .string()
      .regex(/^cloudinary:\/\/[^:]+:[^@]+@.+$/, 'must look like cloudinary://KEY:SECRET@NAME')
      .optional(),
    TURNSTILE_SECRET_KEY: z.string().optional(),
    RAZORPAY_KEY_ID: blankIsUnset(
      z.string().regex(/^rzp_(test|live)_\w+$/, 'must start with rzp_test_ or rzp_live_'),
    ),
    RAZORPAY_KEY_SECRET: blankIsUnset(z.string()),
    RAZORPAY_WEBHOOK_SECRET: blankIsUnset(z.string().min(16, 'must be at least 16 characters')),
    ORDER_EXPIRY_DAYS: blankIsUnset(z.coerce.number().int().min(1).max(365)),
    CLAMAV_HOST: z.string().optional(),
    CLAMAV_PORT: blankIsUnset(z.coerce.number().int().min(1).max(65535)),
    STORAGE_DRIVER: z.enum(['cloudinary', 'local']).default('cloudinary'),
  })
  .superRefine((env, ctx) => {
    const issue = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message });
    if (env.NODE_ENV === 'production' && !/^https:|^http:\/\/localhost(:|$)/.test(env.APP_ORIGIN)) {
      issue('APP_ORIGIN', 'must start with https:// in production');
    }
    // Half a setup would take money without being able to confirm it.
    const razorpay = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'];
    if (razorpay.some((key) => env[key])) {
      const needed = env.NODE_ENV === 'production' ? razorpay : razorpay.slice(0, 2);
      needed
        .filter((key) => !env[key])
        .forEach((key) => issue(key, 'is required for online payments'));
    }
    if (env.STORAGE_DRIVER === 'cloudinary' && !env.CLOUDINARY_URL) {
      issue('CLOUDINARY_URL', 'is required');
    }
    if (env.STORAGE_DRIVER === 'local' && env.NODE_ENV === 'production') {
      issue('STORAGE_DRIVER', '"local" is for development only');
    }
  });

/** Checks every variable at start, so a missing one fails at once with a clear message. */
export function loadEnv(source = process.env) {
  const result = schema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Environment variables need attention:\n${lines.join('\n')}`);
  }
  return result.data;
}
