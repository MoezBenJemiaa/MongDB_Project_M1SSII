import type { Metadata } from "next";
import { SellersExplorer } from "@/components/sellers/SellersExplorer";

export const metadata: Metadata = {
  title: "Artisans & boutiques",
  description:
    "Découvrez les 60 boutiques partenaires MEDINA : artisans certifiés, producteurs du terroir et créateurs tunisiens."
};

export default function SellersPage() {
  return <SellersExplorer />;
}
