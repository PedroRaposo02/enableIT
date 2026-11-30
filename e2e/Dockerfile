# Imagem do teste E2E (ferramenta de testes): Playwright com os browsers já instalados.
# A versão da imagem tem de ser a mesma do @playwright/test no package.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
WORKDIR /e2e
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY playwright.config.ts ./
COPY testes ./testes
CMD ["npx", "playwright", "test"]
