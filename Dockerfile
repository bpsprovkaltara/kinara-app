FROM node:22-alpine AS base

WORKDIR /app

# Required by some Node native modules on Alpine; libstdc++/libgcc for bun.
RUN apk add --no-cache libc6-compat curl libstdc++ libgcc

# Bun is the package manager; the app still runs on Node until the runtime PR.
COPY --from=oven/bun:1.3.14-alpine /usr/local/bin/bun /usr/local/bin/bun
RUN ln -s bun /usr/local/bin/bunx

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
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
# Prisma resolves its query engine from the generator output path at runtime.
COPY --from=builder /app/src/infrastructure/database/prisma/generated-client ./src/infrastructure/database/prisma/generated-client

USER nextjs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl --fail --silent --show-error http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["bun", "run", "start"]
