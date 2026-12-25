# Production image for single-service hosts such as Render: Express serves the API and the built frontend,
# so the whole app has one URL. (docker-compose uses the separate backend/ and frontend/ images instead.)
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Empty = same origin as the page
ENV VITE_API_BASE_URL=
RUN npm run build

FROM node:22-alpine
WORKDIR /app/backend
ENV NODE_ENV=production STATIC_DIR=/app/public DATABASE_DIR=/app/database
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/ ./
COPY database/ /app/database/
COPY --from=web /web/dist /app/public
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
