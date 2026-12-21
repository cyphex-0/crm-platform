FROM node:20-alpine AS base
RUN apk add --no-cache openssl && corepack enable && corepack prepare pnpm@9.15.4 --activate
WORKDIR /app

FROM base AS builder
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/shared/package.json packages/shared/
COPY packages/database/package.json packages/database/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile

COPY packages/ packages/
COPY apps/api/ apps/api/
RUN pnpm --filter @bizpilot/database db:generate
RUN pnpm --filter @bizpilot/api... build

FROM base AS runner
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 bizpilot
USER bizpilot

COPY --from=builder --chown=bizpilot:nodejs /app/package.json ./package.json
COPY --from=builder --chown=bizpilot:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=bizpilot:nodejs /app/packages ./packages
COPY --from=builder --chown=bizpilot:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=bizpilot:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=bizpilot:nodejs /app/apps/api/package.json ./apps/api/package.json

EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
