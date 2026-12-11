# Debian (slim) images are required: Prisma's schema/query engines need OpenSSL,
# which the Alpine (musl) images do not ship.
FROM node:20-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* ./
RUN npm install
COPY prisma ./prisma
RUN npx prisma generate
COPY . .
RUN npm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json ./
EXPOSE 3000

# Honours the port injected by the hosting platform (PORT), defaulting to 3000.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "const p=process.env.PORT||3000;require('http').get('http://127.0.0.1:'+p+'/api/health',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

# Keep the database schema in sync, then start the API.
# The retry loop lets the container come up before PostgreSQL is ready.
CMD ["sh", "-c", "for i in $(seq 1 30); do npx prisma db push --skip-generate && break; echo 'Waiting for the database...'; sleep 3; done; node dist/main.js"]
