import type { Metadata } from "next";
import { ProductsManager } from "@/components/admin/ProductsManager";

export const metadata: Metadata = { title: "Mes produits" };

export default function SellerProductsPage() {
  return <ProductsManager apiBase="/sellers/me/products" modeVendeur />;
}
