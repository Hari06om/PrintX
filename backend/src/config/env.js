import { z } from 'zod';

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
    STORAGE_DRIVER: z.enum(['cloudinary', 'local']).default('cloudinary'),
  })
  .superRefine((env, ctx) => {
    const issue = (key, message) => ctx.addIssue({ code: 'custom', path: [key], message });
    if (env.NODE_ENV === 'production' && !/^https:|^http:\/\/localhost(:|$)/.test(env.APP_ORIGIN)) {
      issue('APP_ORIGIN', 'must start with https:// in production');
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
