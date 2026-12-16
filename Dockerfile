FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV HOST=0.0.0.0
ENV PORT=3000
ENV PAPERROOM_DATA_DIR=/app/.paperroom-data

VOLUME ["/app/.paperroom-data"]
EXPOSE 3000

CMD ["npm", "start"]
