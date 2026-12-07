import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsExplorer } from "@/components/products/ProductsExplorer";
import { ProductGridSkeleton } from "@/components/StateBlocks";

export const metadata: Metadata = {
  title: "Boutique",
  description:
    "Explorez les 800 produits MEDINA : artisanat, alimentation, mode, maison, beauté et électronique, filtrés par catégorie, prix, stock et promotions."
};

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="container-medina py-10">
          <div className="h-8 w-52 animate-pulse rounded-full bg-linen" />
          <div className="mt-4 h-12 w-80 animate-pulse rounded-2xl bg-linen/70" />
          <div className="mt-8">
            <ProductGridSkeleton count={9} />
          </div>
        </div>
      }
    >
      <ProductsExplorer />
    </Suspense>
  );
}
