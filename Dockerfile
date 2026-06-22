FROM node:20-alpine

WORKDIR /app

COPY package.json server.js ecosystem.config.cjs ./
COPY public ./public
COPY data ./data
COPY src ./src

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4173

EXPOSE 4173

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:4173/health || exit 1

CMD ["node", "server.js"]
