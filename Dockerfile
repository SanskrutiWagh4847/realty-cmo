FROM node:22-bookworm-slim

# Install Python 3, TTF fonts for crisp poster/reel text, Pillow & imageio-ffmpeg
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    fonts-dejavu-core \
    fonts-liberation \
    ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages pillow imageio-ffmpeg \
  && ln -sf /usr/bin/python3 /usr/bin/python \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build \
  && rm -rf .next/standalone/.next/static .next/standalone/public .next/standalone/scripts \
  && cp -r .next/static .next/standalone/.next/static \
  && ln -s /app/public /app/.next/standalone/public \
  && ln -s /app/scripts /app/.next/standalone/scripts

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV PYTHONUTF8=1
ENV NODE_OPTIONS="--max-old-space-size=240"

CMD ["node", ".next/standalone/server.js"]
