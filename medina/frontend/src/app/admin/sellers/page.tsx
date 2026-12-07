import type { Metadata } from "next";
import { SellersManager } from "@/components/admin/SellersManager";

export const metadata: Metadata = { title: "Vendeurs — Administration" };

export default function AdminSellersPage() {
  return <SellersManager />;
}
