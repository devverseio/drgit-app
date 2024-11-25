import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig, UserConfigExport } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ['tests/**/*.test.ts'],
    globals: true,
    coverage: {
      include: ['src/'],
      exclude: ['src/templates/', 'src/views/', 'src/common/', 'src/events/payloads/', 'src/**/index.ts'],
      reporter: ['html', 'lcov'],
      reportsDirectory: './coverage',
      thresholds: {
        autoUpdate: !process.env.CI,
        statements: 45.88,
        branches: 75.91,
        functions: 54.23,
        lines: 45.88
      }
    },
    setupFiles: './tests/setup.ts'
  }
} satisfies UserConfigExport);
