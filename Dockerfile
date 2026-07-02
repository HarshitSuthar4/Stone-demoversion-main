# syntax=docker/dockerfile:1

# ---------- deps: install node_modules only (cached unless lockfile changes) ----------
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------- builder: generate Prisma client + build the Next.js app ----------
FROM node:22-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Prisma client generation only needs the schema file, not a live DB connection.
RUN npx prisma generate
RUN npm run build

# ---------- runner: minimal production image ----------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Run as a non-root user.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Next.js "standalone" output (next.config.js: output: 'standalone') bundles
# the server plus only the node_modules it actually needs — no full
# node_modules copy required here.
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# Prisma migration files + CLI are needed at deploy time (see deploy.sh:
# `npx prisma migrate deploy`), so ship them too.
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# public/uploads must be a persistent volume in production (see TODO 3.2) —
# create it here so the app doesn't fail writing to a missing directory.
RUN mkdir -p ./public/uploads && chown nextjs:nodejs ./public/uploads

USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
