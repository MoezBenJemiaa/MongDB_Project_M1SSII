import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";

const CATEGORIES = [
  "Alimentation",
  "Artisanat",
  "Beauté",
  "Maison",
  "Mode",
  "Électronique"
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-linen bg-navy-950 text-white">
      <div className="container-medina grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10">
              <span className="font-display text-2xl font-semibold text-gold-300">M</span>
            </span>
            <span>
              <span className="block font-display text-xl font-semibold tracking-[0.08em]">
                MEDINA
              </span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.32em] text-gold-300">
                Market · Tunisie
              </span>
            </span>
          </div>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/60">
            Une place de marché qui relie les artisans et producteurs tunisiens aux
            clients de toute la Tunisie. Produits du terroir, savoir-faire et
            livraison soignée.
          </p>
          <div className="mt-5 flex items-center gap-2 text-xs text-white/45">
            <MapPin className="h-3.5 w-3.5 text-gold-400" />
            Tunis · Sousse · Sfax
          </div>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
            Explorer
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-white/65">
            <li>
              <Link href="/products" className="transition hover:text-white">
                Tout le catalogue
              </Link>
            </li>
            <li>
              <Link href="/products?promotion=true" className="transition hover:text-white">
                Promotions en cours
              </Link>
            </li>
            <li>
              <Link href="/sellers" className="transition hover:text-white">
                Nos artisans
              </Link>
            </li>
            <li>
              <Link href="/account" className="transition hover:text-white">
                Mes commandes
              </Link>
            </li>
            <li>
              <Link href="/admin/dashboard" className="transition hover:text-white">
                Tableau de bord
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
            Catégories
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-white/65">
            {CATEGORIES.map((categorie) => (
              <li key={categorie}>
                <Link
                  href={`/products?categorie=${encodeURIComponent(categorie)}`}
                  className="group inline-flex items-center gap-1 transition hover:text-white"
                >
                  {categorie}
                  <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
            Aide & contact
          </h2>
          <ul className="mt-4 space-y-3.5 text-sm text-white/65">
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
              <a href="mailto:contact@medina-market.tn" className="transition hover:text-white">
                contact@medina-market.tn
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
              <a href="tel:+21671000000" className="transition hover:text-white">
                +216 71 000 000
              </a>
            </li>
          </ul>
          <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs leading-relaxed text-white/55">
              Projet académique MongoDB & développement web. Les données et les
              montants proviennent de la base <span className="text-gold-300">medina</span>.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-medina flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/40 sm:flex-row">
          <p>© {new Date().getFullYear()} MEDINA Market — Démonstration académique.</p>
          <p>Livraison 8 DT · Paiement à la livraison, carte, virement ou e-Dinar.</p>
        </div>
      </div>
    </footer>
  );
}
