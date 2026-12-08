FROM node:22-alpine AS builder

RUN apk add --no-cache openssl

WORKDIR /app

COPY client/package*.json ./client/
RUN npm ci --prefix client

COPY server/package*.json ./server/
RUN npm ci --prefix server

COPY client ./client
RUN npm --prefix client run build

COPY server ./server
RUN npx --prefix server prisma generate && npm --prefix server run build

FROM node:22-alpine AS runner

RUN apk add --no-cache openssl

WORKDIR /app

COPY --from=builder /app/server/package*.json ./server/
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/prisma ./server/prisma
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/data /app/server/uploads

WORKDIR /app/server

ENV NODE_ENV=production
ENV PORT=4000
ENV DATABASE_URL=file:/app/data/kahoot.db

EXPOSE 4000

CMD ["sh", "-c", "npx prisma db push --skip-generate && node dist/index.js"]
