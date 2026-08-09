FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN apk add --no-cache curl
RUN addgroup --system bayservis && adduser --system --ingroup bayservis bayservis
COPY --from=dependencies --chown=bayservis:bayservis /app/node_modules ./node_modules
COPY --from=build --chown=bayservis:bayservis /app/package.json ./package.json
COPY --from=build --chown=bayservis:bayservis /app/dist ./dist
USER bayservis
EXPOSE 3001
CMD ["node", "dist/server.js"]
