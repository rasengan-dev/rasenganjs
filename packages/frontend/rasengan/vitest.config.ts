import { defineConfig } from 'vitest/config';
import { routerEnginePlugins } from './src/core/plugins/router-engine.js';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Every test runs on both routing engines (RFC-0018, ticket 15)
    projects: [
      {
        extends: true,
        test: {
          name: 'react-router',
          env: { RASENGAN_ROUTER: 'react-router' },
        },
      },
      {
        extends: true,
        plugins: routerEnginePlugins('rasengan'),
        test: { name: 'rasengan', env: { RASENGAN_ROUTER: 'rasengan' } },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'src/**/*.tsx'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        'src/index.ts',
        'src/**/index.ts',
        'src/**/index.tsx',
        'src/types.ts',
      ],
    },
  },
});
