FROM node:22-alpine AS base
RUN corepack enable && apk add --no-cache ffmpeg

WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/package.json
RUN pnpm install --frozen-lockfile --filter @tunebloomrose/api...

COPY apps/api ./apps/api
RUN pnpm --filter @tunebloomrose/api prisma:generate
RUN pnpm --filter @tunebloomrose/api build

WORKDIR /app/apps/api
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && pnpm start"]
