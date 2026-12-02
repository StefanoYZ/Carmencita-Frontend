import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    env: { VITE_API_BASE_URL: '/api/v1' },
    include: ['tests/unit/**/*.test.{ts,tsx}'],
  },
});
