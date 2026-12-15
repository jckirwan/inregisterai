# The registry service, built from source and run on plain Node as a user that is not root.
# Build it from the repository root, as docker-compose.yml does:
#   docker build -f deploy/Dockerfile -t inregisterai-registry .

FROM oven/bun:1 AS build
WORKDIR /src
COPY . .
RUN bun install --frozen-lockfile && bun run release

# Node 24 has SQLite built in (node:sqlite) with no flag and no warning, so DATABASE_URL=sqlite:... just works.
FROM node:24-alpine
ENV NODE_ENV=production PORT=8080
WORKDIR /app
# The release is the whole program. The definition is what the registry serves. It must be writable, because
# an accepted change is written into it (and saved to the store, so it survives a restart).
COPY --from=build --chown=node:node /src/dist/release ./dist/release
COPY --from=build --chown=node:node /src/definition ./definition
# The definition reads blocks registered from outside (registerFrom: ../registered), and the check reads each block's
# code file, which the sample definition keeps in packages/web/src. Both come from the build context, so the
# dependencies the build stage installed are not copied in. Without them the check refuses the definition.
COPY --chown=node:node registered ./registered
COPY --chown=node:node recipes ./recipes
COPY --chown=node:node packages ./packages
# The folder a SQLite or file store can use. Mount a named volume here and it keeps the node user's ownership.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1
CMD ["node", "dist/release/cli.mjs", "serve", "definition", "--public"]
