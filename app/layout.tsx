import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { Toaster } from "@/components/ui/toaster";
import { fr } from "@/lib/i18n/fr";

import "./globals.css";

// Polices auto-hébergées (aucune requête vers Google, compatible RGPD et CI hors ligne).
const sora = localFont({
  src: "../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2",
  variable: "--font-sora",
  weight: "100 800",
  display: "swap",
});

const inter = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${fr.brand.name} · ${fr.brand.tagline}`,
    template: `%s · ${fr.brand.name}`,
  },
  description: fr.home.lead,
  // Ouverte depuis l'écran d'accueil d'un iPhone : plein écran, comme une application.
  appleWebApp: {
    capable: true,
    title: "Première Ligne",
    statusBarStyle: "default",
  },
};

// Sur téléphone (skill mobile-native) : la page va jusque sous l'encoche, les marges de sécurité
// sont rendues par les barres ; le clavier réduit la page au lieu de la recouvrir ; la barre
// d'état prend la couleur de l'en-tête (blanc). Le zoom reste autorisé (accessibilité).
export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sora.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
