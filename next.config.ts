import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Masque le bouton « N » de Next.js en bas à gauche (mode développement)
  devIndicators: false,
};

export default nextConfig;
