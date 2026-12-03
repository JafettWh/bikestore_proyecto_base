# Contexto de build: raíz del repositorio (el backend importa ../shared).
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app/backend

# 1) Dependencias primero: esta capa se reutiliza mientras package.json no cambie.
COPY backend/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# 2) Código del backend y recursos que lee en tiempo de ejecución.
COPY backend/ ./
COPY shared/ /app/shared/
COPY frontend/public/assets/products/ /app/frontend/public/assets/products/

# 3) Carpeta de imágenes subidas por el administrador (se monta como volumen).
RUN mkdir -p uploads && chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
