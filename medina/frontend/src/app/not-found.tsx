import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container-medina flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold-100 text-gold-700">
        <Compass className="h-8 w-8" />
      </span>
      <p className="mt-6 section-kicker">Erreur 404</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-navy-900 sm:text-5xl">
        Cette ruelle n’existe pas.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-500">
        La page recherchée a peut-être été déplacée ou n’existe plus. Revenez au
        souk pour continuer votre visite.
      </p>
      <div className="mt-7 flex gap-3">
        <Link href="/" className="btn-primary">
          <ArrowLeft className="h-4 w-4" />
          Retour à l’accueil
        </Link>
        <Link href="/products" className="btn-secondary">
          Voir la boutique
        </Link>
      </div>
    </div>
  );
}
