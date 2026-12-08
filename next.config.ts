import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["node:sqlite"],
  allowedDevOrigins: [
    "*.ngrok-free.app",
    "*.ngrok-free.dev",
    "*.ngrok.io",
    "localhost",
    "127.0.0.1",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
