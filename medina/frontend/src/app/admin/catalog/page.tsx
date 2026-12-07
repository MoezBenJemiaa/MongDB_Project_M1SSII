import type { Metadata } from "next";
import { CatalogManager } from "@/components/admin/CatalogManager";

export const metadata: Metadata = { title: "Catalogue et vitrine — Administration" };

export default function AdminCatalogPage() {
  return <CatalogManager />;
}
