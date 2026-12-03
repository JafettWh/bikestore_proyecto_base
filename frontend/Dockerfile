# Contexto de build: raíz del repositorio (el frontend importa ../shared).

# ---- Etapa 1: compilar con Vite ----
FROM node:22-slim AS build
WORKDIR /app/frontend

COPY frontend/package.json ./
RUN npm install --no-audit --no-fund

COPY frontend/ ./
COPY shared/ /app/shared/

# "/api" relativo: el navegador llama al mismo dominio y Nginx reenvía al backend.
ARG VITE_API_URL=/api
ARG VITE_APP_NAME=BikeStore
ENV VITE_API_URL=$VITE_API_URL VITE_APP_NAME=$VITE_APP_NAME
RUN npm run build

# ---- Etapa 2: servir estáticos con Nginx ----
FROM nginx:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
