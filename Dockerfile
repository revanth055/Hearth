FROM node:22-alpine AS base
WORKDIR /app

COPY package.json tsconfig.json ./
RUN npm install --omit=dev

COPY src ./src
EXPOSE 8788

ENV HEARTH_PORT=8788
ENV HEARTH_SHARED_TOKEN=change-this-token
ENV HEARTH_DATA_FILE=/data/hearth-relay.json

CMD ["npx", "tsx", "src/relay/cli.ts"]
