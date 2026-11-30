// Configuração do Playwright (ferramenta de testes): o teste E2E abre a aplicação num browser
// a sério (Chromium) e segue o guião de demonstração, como uma pessoa faria.
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './testes',
  // O guião é uma história seguida: um só teste, sem correr em paralelo.
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  use: {
    // Dentro do Docker Compose, o frontend chama-se «frontend».
    baseURL: process.env.URL_APLICACAO ?? 'http://frontend',
    locale: 'pt-PT',
    trace: 'retain-on-failure',
  },
})
