import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Le monorepo vit dans medina/ : on fixe la racine de tracé pour éviter
  // que Next.js ne remonte jusqu'à un lockfile parent hors du projet.
  outputFileTracingRoot: path.join(__dirname, ".."),
  images: {
    // Les images produits sont servies localement (public/images/produits, WebP).
    // Seuls des fournisseurs d'images reconnus passent par l'optimiseur Next.js :
    // un motif « ** » permettrait d'utiliser le serveur comme proxy vers n'importe quel hôte.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" }
    ]
  }
};

export default nextConfig;
