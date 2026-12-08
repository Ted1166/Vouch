FROM node:22-slim
WORKDIR /app

COPY sdk/package.json sdk/package-lock.json sdk/tsconfig.json sdk/tsconfig.build.json sdk/
COPY sdk/src sdk/src
RUN cd sdk && npm ci && npm run build

COPY agent/package.json agent/package-lock.json agent/tsconfig.json agent/
RUN cd agent && npm ci
COPY agent/src agent/src
COPY agent/config agent/config

WORKDIR /app/agent
ENV NODE_ENV=production
EXPOSE 8787
CMD ["npx", "tsx", "src/index.ts"]
