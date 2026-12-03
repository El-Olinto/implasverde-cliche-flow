FROM node:22-alpine

WORKDIR /app

# Instala dependências da raiz (API Express)
COPY package*.json ./
RUN npm ci --omit=dev

# Instala dependências e compila o frontend (Vite + React)
COPY client/package*.json ./client/
RUN npm --prefix client ci
COPY client ./client
RUN npm --prefix client run build

# Copia o servidor e garante diretórios de dados/uploads
COPY server ./server
RUN mkdir -p /app/server/data /app/server/uploads

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

CMD ["node", "server/index.js"]
