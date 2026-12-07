"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ClipboardList,
  FolderTree,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ShieldCheck,
  Store,
  Users,
  X
} from "lucide-react";
import { useAuth } from "@/context/CustomerContext";
import { cn } from "@/lib/format";

const LIENS_ADMIN = [
  { href: "/admin/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/products", label: "Produits", icon: Package },
  { href: "/admin/orders", label: "Commandes", icon: ClipboardList },
  { href: "/admin/customers", label: "Clients", icon: Users },
  { href: "/admin/sellers", label: "Vendeurs", icon: Store },
  { href: "/admin/reviews", label: "Avis", icon: MessageSquareText },
  { href: "/admin/catalog", label: "Catalogue & vitrine", icon: FolderTree },
  { href: "/admin/audit", label: "Journal d'audit", icon: History }
];

const LIENS_VENDEUR = [
  { href: "/seller/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/seller/products", label: "Mes produits", icon: Package },
  { href: "/seller/orders", label: "Mes commandes", icon: ClipboardList },
  { href: "/seller/boutique", label: "Ma boutique", icon: Store }
];

/** Coque de l'administration (et de l'espace vendeur) : barre latérale + contenu. */
export function AdminShell({ children, variante = "admin" }: { children: React.ReactNode; variante?: "admin" | "vendeur" }) {
  const LIENS = variante === "admin" ? LIENS_ADMIN : LIENS_VENDEUR;
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [ouvert, setOuvert] = useState(false);

  const nav = (
    <nav className="space-y-1" aria-label={variante === "admin" ? "Administration" : "Espace vendeur"}>
      {LIENS.map(({ href, label, icon: Icon }) => {
        const actif = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOuvert(false)}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              actif ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
            )}
            aria-current={actif ? "page" : undefined}
          >
            <Icon className={cn("h-4 w-4", actif && "text-gold-300")} />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="container-medina py-6">
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-28 overflow-hidden rounded-3xl bg-navy-900 p-4 text-white shadow-soft">
            <div className="flex items-center gap-2 px-2 pb-4">
              <ShieldCheck className="h-5 w-5 text-gold-300" />
              <div>
                <p className="font-display text-lg leading-none">{variante === "admin" ? "Administration" : "Espace vendeur"}</p>
                <p className="mt-1 max-w-[170px] truncate text-[11px] text-white/50">{user?.email}</p>
              </div>
            </div>
            {nav}
            <button type="button" onClick={() => void logout()} className="mt-4 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white">
              <LogOut className="h-4 w-4" /> Déconnexion
            </button>
          </div>
        </aside>

        <div className="min-w-0">
          <button type="button" onClick={() => setOuvert(true)} className="btn-secondary mb-4 lg:hidden">
            <Menu className="h-4 w-4" /> Menu {variante === "admin" ? "d’administration" : "vendeur"}
          </button>
          {children}
        </div>
      </div>

      {ouvert && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-navy-950/50" onClick={() => setOuvert(false)} aria-label="Fermer le menu" />
          <div className="relative h-full w-72 bg-navy-900 p-4 text-white">
            <button type="button" onClick={() => setOuvert(false)} className="mb-4 ml-auto flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10" aria-label="Fermer">
              <X className="h-5 w-5" />
            </button>
            {nav}
          </div>
        </div>
      )}
    </div>
  );
}
