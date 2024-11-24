import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig, UserConfigExport } from 'vitest/config';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ['tests/**/*.test.ts'],
    globals: true,
    coverage: {
      include: ['src/'],
      exclude: ['src/templates/', 'src/views/', 'src/common/', 'src/events/payloads/', 'types'],
      reporter: ['html', 'lcov'],
      reportsDirectory: './coverage',
      reportOnFailure: true,
      thresholds: {
        statements: 80,
        branches: 75,
        functions: 85,
        lines: 80
      }
    },
    setupFiles: './tests/setup.ts'
  }
} satisfies UserConfigExport);
