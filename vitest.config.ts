import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig, UserConfigExport } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ['tests/**/*.test.ts'],
    globals: true,
    coverage: {
      exclude: ['node_modules/', 'tests/', 'dist/']
    },
    setupFiles: './tests/setup.ts'
  }
} satisfies UserConfigExport);
