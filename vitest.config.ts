import { configDefaults, defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: '@dps/core/testing', replacement: path.resolve(__dirname, 'packages/core/src/testing/index.ts') },
      { find: /^@dps\/core$/, replacement: path.resolve(__dirname, 'packages/core/src/index.ts') },
      { find: /^@dps\/ai$/, replacement: path.resolve(__dirname, 'packages/ai/src/index.ts') },
      { find: /^@dps\/eclass$/, replacement: path.resolve(__dirname, 'packages/eclass/src/index.ts') },
      { find: /^@dps\/extract$/, replacement: path.resolve(__dirname, 'packages/extract/src/index.ts') },
      { find: /^@dps\/pipeline$/, replacement: path.resolve(__dirname, 'packages/pipeline/src/index.ts') },
      { find: /^@dps\/adapters-capacitor$/, replacement: path.resolve(__dirname, 'packages/adapters-capacitor/src/index.ts') },
      { find: /^@dps\/adapters-node$/, replacement: path.resolve(__dirname, 'packages/adapters-node/src/index.ts') },
      { find: /^@dps\/mock-eclass$/, replacement: path.resolve(__dirname, 'packages/mock-eclass/src/index.ts') },
    ],
  },
  test: {
    environment: 'node',
    pool: 'threads',
    maxWorkers: 2,
    exclude: [...configDefaults.exclude, '**/dist/**', '**/e2e/**', '**/test-results/**'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/*/src/**'],
      exclude: [
        ...configDefaults.exclude,
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/testing/**',
        '**/test-fixtures/**',
        'packages/mock-eclass/**',
        'packages/ai/src/mock/**',
        '**/__mocks__/**',
      ],
      reportsDirectory: './coverage',
    },
  },
});
