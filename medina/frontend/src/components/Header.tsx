"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowUpRight,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShoppingBag,
  Store,
  UserRound,
  X
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useCustomer } from "@/context/CustomerContext";
import { cn } from "@/lib/format";

const NAVIGATION = [
  { href: "/", label: "Accueil" },
  { href: "/products", label: "Boutique" },
  { href: "/sellers", label: "Artisans" },
  { href: "/boutiques", label: "Carte des boutiques" }
];

/** Espace personnel selon le rôle renvoyé par le serveur. */
const ESPACE: Record<string, { href: string; label: string }> = {
  client: { href: "/account", label: "Mon compte" },
  vendeur: { href: "/seller", label: "Espace vendeur" },
  admin: { href: "/admin/dashboard", label: "Administration" }
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { nombreArticles, hydrated } = useCart();
  const { user, hydrated: clientHydrate, logout } = useCustomer();
  const espace = user ? ESPACE[user.role] : null;
  const prenom = user?.client?.prenom ?? user?.nom_affiche;
  const [recherche, setRecherche] = useState("");
  const [menuOuvert, setMenuOuvert] = useState(false);

  useEffect(() => {
    setMenuOuvert(false);
  }, [pathname]);

  const estActif = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const lancerRecherche = (event: FormEvent) => {
    event.preventDefault();
    const q = recherche.trim();
    setMenuOuvert(false);
    router.push(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  };

  return (
    <header className="sticky top-0 z-50">
      <div className="bg-navy-900 text-white">
        <div className="container-medina flex items-center justify-between gap-4 py-2 text-[11px] sm:text-xs">
          <p className="flex items-center gap-2">
            <span className="inline-flex h-1.5 w-1.5 rounded-full bg-gold-400" />
            Livraison 8 DT partout en Tunisie · Paiement à la livraison disponible
          </p>
          <Link
            href="/sellers"
            className="hidden items-center gap-1 text-white/75 transition hover:text-gold-300 sm:flex"
          >
            Devenir artisan partenaire
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="border-b border-linen/80 bg-ivory/92 backdrop-blur-xl">
        <div className="container-medina flex h-[72px] items-center gap-3 sm:gap-5">
          <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="MEDINA Market, accueil">
            <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 shadow-soft transition group-hover:bg-navy-800">
              <span className="font-display text-2xl font-semibold leading-none text-gold-300">M</span>
              <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-ivory bg-terracotta-500" />
            </span>
            <span className="leading-none">
              <span className="block font-display text-xl font-semibold tracking-[0.08em] text-navy-900">
                MEDINA
              </span>
              <span className="mt-1 block text-[9px] font-semibold uppercase tracking-[0.34em] text-terracotta-600">
                Market · Tunisie
              </span>
            </span>
          </Link>

          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Navigation principale">
            {NAVIGATION.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-sm font-medium transition",
                  estActif(item.href)
                    ? "bg-sand text-navy-900"
                    : "text-navy-600 hover:bg-sand/60 hover:text-navy-900"
                )}
              >
                {item.label}
                {estActif(item.href) && (
                  <span className="absolute inset-x-3.5 -bottom-0.5 h-0.5 rounded-full bg-terracotta-500" />
                )}
              </Link>
            ))}
          </nav>

          <form
            onSubmit={lancerRecherche}
            className="ml-auto hidden max-w-sm flex-1 items-center md:flex"
            role="search"
          >
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                value={recherche}
                onChange={(event) => setRecherche(event.target.value)}
                placeholder="Rechercher un produit, un artisan…"
                className="input-field h-10 rounded-full border-navy-900/10 bg-white/80 pl-10 pr-4 text-sm"
                aria-label="Rechercher dans le catalogue"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
            {clientHydrate && user && espace ? (
              <div className="hidden items-center gap-1 sm:flex">
                <Link
                  href={espace.href}
                  className="group flex items-center gap-2 rounded-full px-2.5 py-2 text-sm font-medium text-navy-700 transition hover:bg-sand/70"
                  title={espace.label}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sand text-navy-700 transition group-hover:bg-linen">
                    {user.role === "admin" ? <LayoutDashboard className="h-4 w-4" /> : user.role === "vendeur" ? <Store className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                  </span>
                  <span className="hidden max-w-[110px] truncate xl:block">{user.role === "client" ? prenom : espace.label}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-navy-500 transition hover:bg-sand hover:text-navy-900"
                  aria-label="Se déconnecter"
                  title="Se déconnecter"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="group hidden items-center gap-2 rounded-full px-2.5 py-2 text-sm font-medium text-navy-700 transition hover:bg-sand/70 sm:flex"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sand text-navy-700 transition group-hover:bg-linen">
                  <LogIn className="h-4 w-4" />
                </span>
                <span className="hidden xl:block">Connexion</span>
              </Link>
            )}

            <Link
              href="/cart"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-white transition hover:bg-navy-800"
              aria-label="Voir le panier"
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              {hydrated && nombreArticles > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-ivory bg-terracotta-500 px-1 text-[10px] font-bold text-white">
                  {nombreArticles > 99 ? "99+" : nombreArticles}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMenuOuvert((ouvert) => !ouvert)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-navy-900/10 bg-white text-navy-700 transition hover:bg-sand lg:hidden"
              aria-label={menuOuvert ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={menuOuvert}
            >
              {menuOuvert ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOuvert && (
          <div className="border-t border-linen bg-ivory px-4 pb-5 pt-4 lg:hidden">
            <form onSubmit={lancerRecherche} role="search" className="mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                <input
                  type="search"
                  value={recherche}
                  onChange={(event) => setRecherche(event.target.value)}
                  placeholder="Rechercher un produit…"
                  className="input-field pl-10"
                  aria-label="Rechercher dans le catalogue"
                />
              </div>
            </form>
            <nav className="grid gap-1" aria-label="Navigation mobile">
              {NAVIGATION.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium",
                    estActif(item.href)
                      ? "bg-sand text-navy-900"
                      : "text-navy-600 hover:bg-sand/60"
                  )}
                >
                  {item.href === "/boutiques" ? (
                    <MapPin className="h-4 w-4" />
                  ) : item.href === "/sellers" ? (
                    <Store className="h-4 w-4" />
                  ) : (
                    <ShoppingBag className="h-4 w-4" />
                  )}
                  {item.label}
                </Link>
              ))}
              {user && espace ? (
                <>
                  <Link
                    href={espace.href}
                    className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-600 hover:bg-sand/60"
                  >
                    <UserRound className="h-4 w-4" />
                    {espace.label} ({prenom})
                  </Link>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-navy-600 hover:bg-sand/60"
                  >
                    <LogOut className="h-4 w-4" />
                    Se déconnecter
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-600 hover:bg-sand/60"
                >
                  <LogIn className="h-4 w-4" />
                  Connexion / Inscription
                </Link>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
