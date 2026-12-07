import type { Metadata } from "next";
import { CustomersManager } from "@/components/admin/CustomersManager";

export const metadata: Metadata = { title: "Clients — Administration" };

export default function AdminCustomersPage() {
  return <CustomersManager />;
}
