FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/bot/package.json apps/bot/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/core/package.json packages/core/package.json
RUN npm ci --no-audit --no-fund
COPY . .
ENV APP_MODE=demo NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 APP_MODE=preview STORE_DATABASE=/app/data/store.sqlite UPLOADS_DIR=/app/data/uploads HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/node_modules /app/node_modules
COPY --from=build --chown=node:node /app/package.json /app/package.json
COPY --from=build --chown=node:node /app/apps/web /app/apps/web
COPY --from=build --chown=node:node /app/apps/bot /app/apps/bot
COPY --from=build --chown=node:node /app/apps/worker /app/apps/worker
COPY --from=build --chown=node:node /app/packages/core /app/packages/core
COPY --from=build --chown=node:node /app/scripts /app/scripts
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data && chmod 750 /app/data /app/data/uploads
USER node
EXPOSE 3000
CMD ["npm","run","start","-w","@venison/web","--","-p","3000","-H","0.0.0.0"]
