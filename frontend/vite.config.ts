// Configuração do Vite (ferramenta de build do frontend) e do Vitest (testes).
// Em desenvolvimento (`npm run dev`), os pedidos a /api vão para o backend local.
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
  test: {
    environment: 'jsdom',
  },
})
