import type { Metadata } from "next";
import { BoutiquesExplorer } from "@/components/map/BoutiquesExplorer";

export const metadata: Metadata = {
  title: "Carte des boutiques",
  description: "Localisez les artisans et boutiques MEDINA partout en Tunisie."
};

export default function BoutiquesPage() {
  return <BoutiquesExplorer />;
}
