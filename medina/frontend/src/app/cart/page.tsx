import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "Mon panier",
  description: "Retrouvez les articles ajoutés à votre panier MEDINA et finalisez votre commande."
};

export default function CartPage() {
  return <CartView />;
}
