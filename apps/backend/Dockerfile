# Build from the repository root: docker build -f apps/backend/Dockerfile .
FROM oven/bun:1.3.13-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY packages/server/package.json packages/server/
COPY packages/result/package.json packages/result/
RUN bun install --frozen-lockfile --production --filter @apps/backend --filter acungrajut

FROM oven/bun:1.3.13-alpine
WORKDIR /app
ENV NODE_ENV=production STORAGE_DIR=/data
COPY --from=deps /app ./
COPY tsconfig.json ./
COPY packages packages
COPY apps/backend apps/backend
# Named volumes take over the owner of these directories
RUN mkdir -p /data/uploads /data/private && chown -R bun:bun /data
USER bun
WORKDIR /app/apps/backend
EXPOSE 3001
CMD ["bun", "src/main.ts"]
