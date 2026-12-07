import type { Metadata } from "next";
import { ProductDetailView } from "@/components/products/ProductDetailView";

export const metadata: Metadata = {
  title: "Fiche produit",
  description:
    "Découvrez la fiche détaillée d’un produit MEDINA : prix, stock, variantes, caractéristiques, avis vérifiés et vendeur."
};

export default function ProductDetailPage() {
  return <ProductDetailView />;
}
