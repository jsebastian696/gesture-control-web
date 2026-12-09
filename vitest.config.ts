import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __GLOBAL_BUILD__: 'false' },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
