# The drawing service alone (docs/hosted-drawing.md), for public blocks on a site whose own host has no Node.
# It holds no registry, no database and no definition: it reads the definition from the registry it follows.
# Build it from the repository root, as docker-compose.yml does:
#   docker build -f deploy/draw/Dockerfile -t inregisterai-draw .

FROM oven/bun:1 AS build
WORKDIR /src
COPY . .
RUN bun install --frozen-lockfile && bun run release

FROM node:24-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
# The whole program is three files of the release. They belong to root, so the program cannot change them.
COPY --from=build /src/dist/release/cli.mjs /src/dist/release/package.json ./
COPY --from=build /src/dist/release/web/draw-worker.js ./web/draw-worker.js
COPY --chmod=755 deploy/draw/start.sh ./start.sh
USER node
EXPOSE 8080
# It writes nothing, so it runs with a read-only file system: docker run --read-only.
HEALTHCHECK --interval=15s --timeout=5s --start-period=90s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1
CMD ["./start.sh"]
