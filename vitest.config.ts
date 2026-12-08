import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/unit/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: 'coverage',
      include: [
        'src/data/knockout.ts',
        'src/data/standings.ts',
        'src/data/teamMatch.ts',
        'src/data/flags.ts',
        'src/data/source/**/*.ts',
        'src/hooks/**/*.{ts,tsx}',
        'src/i18n/**/*.tsx',
        'functions/**/*.js',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
})
