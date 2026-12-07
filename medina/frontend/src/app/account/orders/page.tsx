import type { Metadata } from "next";
import { OrdersHistory } from "@/components/account/OrdersHistory";

export const metadata: Metadata = { title: "Mes commandes" };

export default function AccountOrdersPage() {
  return <OrdersHistory />;
}
