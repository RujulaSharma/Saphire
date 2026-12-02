FROM node:24-bookworm-slim AS dependencies
WORKDIR /app
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci
COPY backend/prisma backend/prisma
RUN npm run db:generate

FROM dependencies AS build
COPY . .
ARG API_ORIGIN=http://api:4100
ENV API_ORIGIN=$API_ORIGIN
RUN npm run build

FROM build AS api
ENV NODE_ENV=production
EXPOSE 4100
CMD ["npm", "run", "start", "-w", "backend"]

FROM build AS storefront
ENV NODE_ENV=production
EXPOSE 3000
CMD ["npm", "run", "start", "-w", "frontend"]
