FROM node:22.12.0-alpine AS rest-api
WORKDIR /app
COPY ./wochen-tracker-rest-api/package*.json ./
RUN npm i
COPY . .
RUN npm --prefix ./wochen-tracker-rest-api run build 
FROM node:22.12.0 AS production
RUN apt-get update && apt-get install -y --no-install-recommends dumb-init openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=rest-api /app/wochen-tracker-rest-api/dist ./dist
COPY --from=rest-api /app/wochen-tracker-rest-api/package*.json ./
RUN npm i --omit=dev && npm cache clean --force
COPY .env* ./
EXPOSE 80
CMD ["node", "dist/wochen-tracker-rest-api/src/main.js"]