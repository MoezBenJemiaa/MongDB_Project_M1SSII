import type { Metadata } from "next";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const metadata: Metadata = { title: "Produits — Administration" };

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ vendeur?: string }> }) {
  const { vendeur } = await searchParams;
  const initial = vendeur && /^V\d{3,6}$/.test(vendeur) ? vendeur : "";
  return <ProductsManager apiBase="/admin/products" vendeurInitial={initial} />;
}
