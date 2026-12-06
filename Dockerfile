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
RUN npm run build

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000
ENV PYTHONUTF8=1

CMD ["npm", "run", "start"]
