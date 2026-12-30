# Build from the repository root: docker build -f apps/frontend/Dockerfile .
FROM oven/bun:1.3.13-alpine AS build
WORKDIR /app
COPY package.json bun.lock tsconfig.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY packages/server/package.json packages/server/
COPY packages/result/package.json packages/result/
RUN bun install --frozen-lockfile
COPY apps/frontend apps/frontend
RUN cd apps/frontend && bun run build

FROM nginx:1.30-alpine
ENV TRUSTED_PROXY=172.16.0.0/12
COPY docker/nginx/default.conf.template /etc/nginx/templates/
COPY docker/nginx/security-headers.conf /etc/nginx/
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html
