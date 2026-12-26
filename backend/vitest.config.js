import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      APP_ORIGIN: 'http://localhost:5173',
      JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
    },
    silent: 'passed-only', // security events are logged; show them only for a failed test
    testTimeout: 30_000,
    hookTimeout: 180_000, // the first run downloads MongoDB
  },
});
