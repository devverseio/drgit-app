import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ['tests/**/*.test.ts'],
    globals: true,
    coverage: {
      exclude: ['node_modules/', 'tests/', 'dist/']
    },
    mockReset: true,
    setupFiles: './tests/setup.ts'
  }
});
