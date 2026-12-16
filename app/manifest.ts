import type { MetadataRoute } from "next";

/** Installation sur l'écran d'accueil : l'appli s'ouvre en plein écran, sans la barre du navigateur. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Première Ligne",
    short_name: "Première Ligne",
    description: "Coaching terrain des équipes commerciales",
    start_url: "/espaces",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f4f2ee",
    theme_color: "#0b3d2e",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
