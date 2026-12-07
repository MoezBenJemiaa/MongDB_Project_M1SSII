"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Home, RefreshCw, TriangleAlert } from "lucide-react";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error("Erreur de rendu Next.js :", error);
  }, [error]);

  return (
    <div className="container-medina flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <TriangleAlert className="h-8 w-8" />
      </span>
      <p className="mt-6 section-kicker text-rose-600">Une erreur est survenue</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-navy-900 sm:text-4xl">
        La page n’a pas pu s’afficher.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-navy-500">
        Vérifiez que l’API MEDINA est bien démarrée sur le port 5000, puis réessayez.
        Aucune donnée de la base n’a été modifiée par cette erreur d’affichage.
      </p>
      {error.digest && (
        <p className="mt-2 text-[11px] text-navy-300">Référence : {error.digest}</p>
      )}
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn-primary">
          <RefreshCw className="h-4 w-4" />
          Réessayer
        </button>
        <Link href="/" className="btn-secondary">
          <Home className="h-4 w-4" />
          Retour à l’accueil
        </Link>
      </div>
    </div>
  );
}
