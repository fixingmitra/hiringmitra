FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends clamav clamav-freshclam ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js core.js app.js files.js hiring.js start.sh ./
USER node
ENV NODE_ENV=production
CMD ["sh","start.sh"]
