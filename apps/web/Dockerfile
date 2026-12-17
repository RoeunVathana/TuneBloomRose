FROM node:22-alpine AS base
RUN corepack enable

WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/package.json
RUN pnpm install --frozen-lockfile --filter @tunebloomrose/web...

COPY apps/web ./apps/web
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm --filter @tunebloomrose/web build

WORKDIR /app/apps/web
EXPOSE 3000
CMD ["pnpm", "start"]
