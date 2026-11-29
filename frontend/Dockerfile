FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm/store pnpm install --frozen-lockfile --store-dir /pnpm/store
COPY . .
RUN pnpm build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 SHOP_API_URL=http://backend:8080
RUN apk add --no-cache nginx && mkdir -p /run/nginx
COPY --from=builder /app/.next/standalone/ /app/
COPY --from=builder /app/.next/static/ /app/.next/static/
COPY --from=builder /app/public/ /app/public/
COPY nginx-main.conf /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/landor.conf
COPY docker-entrypoint.sh /docker-entrypoint.sh
COPY scripts/container.mjs /app/container.mjs
RUN chmod +x /docker-entrypoint.sh
EXPOSE 80 443
ENTRYPOINT ["/docker-entrypoint.sh"]
