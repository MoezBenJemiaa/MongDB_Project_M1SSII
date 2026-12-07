import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: {
    default: "MEDINA Market — Le marché des artisans tunisiens",
    template: "%s · MEDINA Market"
  },
  description:
    "Découvrez et commandez les produits authentiques des artisans et producteurs tunisiens : artisanat, alimentation, mode, maison, beauté et électronique.",
  keywords: [
    "MEDINA",
    "marketplace Tunisie",
    "artisanat tunisien",
    "produits du terroir",
    "boutique en ligne Tunisie"
  ]
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <Providers>
          <Header />
          <main className="min-h-[60vh]">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
