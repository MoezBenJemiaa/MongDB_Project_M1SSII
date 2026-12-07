import type { Metadata } from "next";
import { SellerDetailView } from "@/components/sellers/SellerDetailView";

export const metadata: Metadata = {
  title: "Boutique artisan",
  description:
    "Découvrez une boutique partenaire MEDINA, ses coordonnées, ses catégories et l’ensemble de ses produits actifs."
};

export default function SellerDetailPage() {
  return <SellerDetailView />;
}
