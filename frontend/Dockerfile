# Imagem do frontend (camada de apresentação), em duas etapas:
# 1) o Node compila o React (Vite) para ficheiros estáticos;
# 2) o nginx serve esses ficheiros e encaminha /api para o backend.

# --- Etapa 1: build ---
FROM node:24.22.3-alpine AS build
WORKDIR /app
# Instalar as dependências exatamente como estão no package-lock.json.
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

# --- Etapa 2: servir ---
FROM nginx:1.30.8-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
