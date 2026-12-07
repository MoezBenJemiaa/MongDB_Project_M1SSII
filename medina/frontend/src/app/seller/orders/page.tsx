import type { Metadata } from "next";
import { SellerOrders } from "@/components/seller/SellerOrders";

export const metadata: Metadata = { title: "Mes commandes" };

export default function SellerOrdersPage() {
  return <SellerOrders />;
}
