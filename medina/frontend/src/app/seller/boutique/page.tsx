import type { Metadata } from "next";
import { SellerBoutiqueForm } from "@/components/seller/SellerBoutiqueForm";

export const metadata: Metadata = { title: "Ma boutique" };

export default function SellerBoutiquePage() {
  return <SellerBoutiqueForm />;
}
