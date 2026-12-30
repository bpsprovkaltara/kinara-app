# Semua stage memakai Bun; tidak ada Node di image.
FROM oven/bun:1.4.5-alpine AS base

WORKDIR /app

# openssl untuk query engine Prisma di alpine; curl untuk healthcheck.
RUN apk add --no-cache libc6-compat curl openssl

ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN mkdir -p public
RUN bun run db:generate
RUN bun run build
RUN rm -rf node_modules && bun install --frozen-lockfile --production

FROM base AS runner

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV UPLOAD_DIR=/app/data/uploads

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs
RUN mkdir -p /app/data/uploads && chown -R nextjs:nodejs /app/data

COPY --from=builder /app/package.json ./package.json
# next start membaca next.config.ts saat runtime; tanpa ini cacheComponents
# jatuh ke false sehingga halaman Partial Prerender mengembalikan HTTP 500.
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
# Prisma resolves its query engine from the generator output path at runtime.
COPY --from=builder /app/src/infrastructure/database/prisma/generated-client ./src/infrastructure/database/prisma/generated-client
# Perintah operator (`super-admin:create`, `accounts:inactive`) dan berkas src/ yang diimpornya.
COPY --from=builder /app/scripts/create-super-admin.ts ./scripts/create-super-admin.ts
COPY --from=builder /app/scripts/list-inactive-accounts.ts ./scripts/list-inactive-accounts.ts
COPY --from=builder /app/src/core/policies/login-eligibility.ts ./src/core/policies/login-eligibility.ts
COPY --from=builder /app/src/infrastructure/database/prisma/client.ts ./src/infrastructure/database/prisma/client.ts
COPY --from=builder /app/src/infrastructure/auth/BunPasswordHasher.ts ./src/infrastructure/auth/BunPasswordHasher.ts
COPY --from=builder /app/src/shared/utils/password.ts ./src/shared/utils/password.ts
COPY --from=builder --chmod=755 /app/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl --fail --silent --show-error http://127.0.0.1:3000/api/health >/dev/null || exit 1

# Migrasi otomatis saat start agar deploy pertama ke DB kosong tanpa langkah manual.
ENTRYPOINT ["./scripts/docker-entrypoint.sh"]
CMD ["bun", "run", "start"]
