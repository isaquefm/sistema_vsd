import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@dominio': path.resolve(import.meta.dirname, '../src/domain') } },
  test: { environment: 'node', include: ['test/**/*.test.ts'] },
})
