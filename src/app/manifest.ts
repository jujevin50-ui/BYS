import type { MetadataRoute } from "next";

/** Rend l'app installable (Chrome, Edge…) : une fois installée, l'accès au fichier .json est conservé. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Track Record",
    short_name: "Track Record",
    description: "Track record de trading forex à deux",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f5f7",
    theme_color: "#f5f5f7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
