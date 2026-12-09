import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Em desenvolvimento, /api vai para o servidor Express (server/, porta 3333).
  server: { proxy: { '/api': 'http://localhost:3333' } },
  preview: { proxy: { '/api': 'http://localhost:3333' } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
