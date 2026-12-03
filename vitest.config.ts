import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

const rootDir = fileURLToPath(new URL('./', import.meta.url))
const appDir = fileURLToPath(new URL('./app', import.meta.url))
const serverDir = fileURLToPath(new URL('./server', import.meta.url))

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      include: [
        'app/utils/**/*.ts',
        'app/composables/**/*.ts',
        'app/components/**/*.vue',
        'server/**/*.ts',
      ],
      exclude: ['**/*.d.ts', 'test/**'],
    },
    projects: [
      {
        resolve: {
          alias: {
            '~': appDir,
            '@': appDir,
            '~~': rootDir,
            '@@': rootDir,
            '#server': serverDir,
          },
        },
        test: {
          name: 'unit',
          include: ['test/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['test/nuxt/**/*.test.ts'],
          environment: 'nuxt',
        },
      }),
    ],
  },
})
