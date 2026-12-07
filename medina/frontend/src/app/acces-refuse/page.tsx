import Link from "next/link";
import { ShieldX } from "lucide-react";

export const metadata = { title: "Accès refusé" };

export default function AccesRefuse() {
  return (
    <section className="container-medina flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-terracotta-50 text-terracotta-600">
        <ShieldX className="h-8 w-8" />
      </span>
      <h1 className="mt-6 font-display text-4xl font-semibold text-navy-900">Accès refusé</h1>
      <p className="mt-3 max-w-md text-navy-500">
        Votre compte n&apos;a pas les droits nécessaires pour afficher cette page. Les autorisations sont vérifiées par le serveur.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn-secondary">Retour à l&apos;accueil</Link>
        <Link href="/login" className="btn-primary">Changer de compte</Link>
      </div>
    </section>
  );
}
