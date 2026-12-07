FROM oven/bun:1 AS build

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build

FROM nginx:stable AS runtime

RUN apt-get update \
  && apt-get upgrade -y --no-install-recommends \
  && apt-get purge -y --auto-remove --no-install-recommends libexpat1 \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/dist/ /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -fsS http://127.0.0.1/ > /dev/null || exit 1

