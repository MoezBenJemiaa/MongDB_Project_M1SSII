"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { Seller } from "@/lib/types";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-sand text-xs text-navy-500">Chargement de la carte…</div>
});

/** Petite carte de localisation sur la fiche d'un vendeur (coordonnées issues de la base). */
export function SellerLocation({ vendeur }: { vendeur: Seller }) {
  const coords = vendeur.adresse?.localisation?.coordinates;
  return (
    <section className="surface-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-navy-900">
            <MapPin className="h-4 w-4 text-terracotta-600" /> Localisation de la boutique
          </h2>
          <p className="mt-1 text-xs text-navy-500">
            {vendeur.adresse.rue}, {vendeur.adresse.code_postal} {vendeur.adresse.ville} ({vendeur.adresse.gouvernorat})
          </p>
        </div>
        <Link href="/boutiques" className="btn-ghost text-xs">
          <Navigation className="h-3.5 w-3.5" /> Toutes les boutiques
        </Link>
      </div>
      {coords ? (
        <div className="h-64 border-t border-linen">
          <LeafletMap
            interactionScroll={false}
            selectionId={vendeur._id}
            boutiques={[
              {
                _id: vendeur._id,
                nom_boutique: vendeur.nom_boutique,
                categories: vendeur.categories,
                certifie: vendeur.certifie,
                adresse: vendeur.adresse,
                localisation: { latitude: coords[1], longitude: coords[0], source: "base" },
                nombre_produits: vendeur.nombre_produits ?? 0
              }
            ]}
          />
        </div>
      ) : (
        <p className="border-t border-linen p-5 text-xs text-navy-400">Les coordonnées de cette boutique ne sont pas disponibles.</p>
      )}
    </section>
  );
}
