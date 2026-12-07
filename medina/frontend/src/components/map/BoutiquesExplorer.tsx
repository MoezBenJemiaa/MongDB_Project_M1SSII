"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BadgeCheck, MapPin, Search, Store, X } from "lucide-react";
import { ErrorState } from "@/components/StateBlocks";
import { buildQuery } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { cn } from "@/lib/format";
import { BoutiqueMap } from "@/lib/types";
import { Hero3D } from "@/components/scenes3d/Hero3D";
import type { PointCarte } from "@/components/scenes3d/CarteScene";

// Carte en relief : Three.js chargé à la demande, côté client uniquement.
const CarteScene = dynamic(() => import("@/components/scenes3d/CarteScene"), { ssr: false });

// Leaflet manipule window : chargement côté navigateur uniquement.
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-sand text-sm text-navy-500">Chargement de la carte…</div>
});

export function BoutiquesExplorer() {
  const [q, setQ] = useState("");
  const [ville, setVille] = useState("");
  const [categorie, setCategorie] = useState("");
  const [certifie, setCertifie] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);

  const filtres = useApi<{ villes: string[]; categories: string[] }>("/boutiques/filters");
  const requete = buildQuery({ ville, categorie, certifie: certifie ? "true" : undefined });
  const boutiques = useApi<BoutiqueMap[]>(`/boutiques${requete}`);

  // Recherche par nom instantanée côté client sur la liste déjà filtrée par l'API.
  const liste = useMemo(() => {
    const terme = q.trim().toLowerCase();
    return (boutiques.data ?? []).filter((b) => !terme || b.nom_boutique.toLowerCase().includes(terme) || b.adresse.ville.toLowerCase().includes(terme));
  }, [boutiques.data, q]);
  const geolocalisees = liste.filter((b) => b.localisation).length;
  // Épingles 3D : uniquement les boutiques dont la base fournit des coordonnées.
  const points = useMemo<PointCarte[]>(
    () =>
      liste.flatMap((b) =>
        b.localisation
          ? [{ id: b._id, latitude: b.localisation.latitude, longitude: b.localisation.longitude, certifie: b.certifie, produits: b.nombre_produits }]
          : []
      ),
    [liste]
  );
  const villes = new Set(liste.map((b) => b.adresse.ville)).size;
  const certifiees = liste.filter((b) => b.certifie).length;
  const filtresActifs = Boolean(q || ville || categorie || certifie);

  return (
    <div className="container-medina py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-kicker">Carte interactive</p>
          <h1 className="font-display text-4xl font-semibold text-navy-900 sm:text-5xl">Les boutiques MEDINA</h1>
          <p className="mt-2 max-w-2xl text-sm text-navy-500">
            Toutes les adresses et coordonnées proviennent de la base de données MEDINA. Les boutiques certifiées sont signalées par un marqueur doré.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-navy-500">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-gold-500" /> Certifiée</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-terracotta-500" /> Boutique</span>
        </div>
      </div>

      <section className="relative mt-6 grid overflow-hidden rounded-3xl bg-navy-900 text-white lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="zellige-pattern pointer-events-none absolute inset-0 opacity-15" aria-hidden />
        <div className="relative z-10 flex flex-col justify-center gap-5 px-6 pt-8 sm:px-8 lg:py-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-300">La Tunisie en relief</p>
          <p className="font-display text-2xl leading-snug sm:text-3xl">
            Chaque épingle est une boutique, placée à ses coordonnées réelles. Plus elle est haute, plus son catalogue est riche.
          </p>
          <dl className="grid grid-cols-3 gap-3">
            {[
              [geolocalisees, "géolocalisées"],
              [villes, "villes"],
              [certifiees, "certifiées"]
            ].map(([valeur, libelle]) => (
              <div key={libelle} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
                <dt className="text-[10px] uppercase tracking-[0.14em] text-white/50">{libelle}</dt>
                <dd className="mt-1 font-display text-2xl text-gold-300">{boutiques.loading ? "…" : valeur}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-white/45">Choisissez une boutique dans la liste : elle s’illumine. Glissez pour faire pivoter le plateau.</p>
        </div>
        <Hero3D
          label="Carte en relief des boutiques MEDINA, placées selon leurs coordonnées enregistrées"
          className="h-[300px] sm:h-[340px] lg:h-[380px]"
          repli={<div className="flex h-full items-center justify-center"><div className="h-40 w-64 -skew-x-12 rounded-2xl border border-gold-300/20 bg-white/5" /></div>}
          rendu={(p) => <CarteScene {...p} points={points} selection={selection} />}
        />
      </section>

      <div className="mt-6 grid gap-3 rounded-2xl border border-linen bg-white/80 p-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une boutique ou une ville…" className="input-field pl-10" aria-label="Rechercher une boutique" />
        </div>
        <select value={ville} onChange={(e) => setVille(e.target.value)} className="select-field" aria-label="Filtrer par ville">
          <option value="">Toutes les villes</option>
          {filtres.data?.villes.map((v) => <option key={v}>{v}</option>)}
        </select>
        <select value={categorie} onChange={(e) => setCategorie(e.target.value)} className="select-field" aria-label="Filtrer par catégorie">
          <option value="">Toutes les catégories</option>
          {filtres.data?.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-navy-900/10 px-3 text-sm text-navy-700">
          <input type="checkbox" checked={certifie} onChange={(e) => setCertifie(e.target.checked)} className="h-4 w-4 rounded text-gold-600" />
          Certifiées
        </label>
        <button type="button" className="btn-ghost" disabled={!filtresActifs} onClick={() => { setQ(""); setVille(""); setCategorie(""); setCertifie(false); }}>
          <X className="h-4 w-4" /> Réinitialiser
        </button>
      </div>

      {boutiques.error ? (
        <ErrorState className="mt-6" message={boutiques.error} onRetry={boutiques.reload} />
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-[360px_1fr]">
          <aside className="order-2 flex max-h-[640px] flex-col overflow-hidden rounded-2xl border border-linen bg-white lg:order-1">
            <p className="border-b border-linen px-4 py-3 text-xs font-semibold text-navy-500">
              {boutiques.loading ? "Chargement…" : `${liste.length} boutique(s) · ${geolocalisees} sur la carte`}
            </p>
            <ul className="flex-1 divide-y divide-linen/70 overflow-y-auto">
              {liste.map((b) => (
                <li key={b._id}>
                  <button
                    type="button"
                    onClick={() => setSelection(b._id)}
                    className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-ivory", selection === b._id && "bg-terracotta-50/70")}
                    aria-pressed={selection === b._id}
                  >
                    <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", b.certifie ? "bg-gold-100 text-gold-700" : "bg-terracotta-50 text-terracotta-600")}>
                      <Store className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 text-sm font-semibold text-navy-900">
                        <span className="truncate">{b.nom_boutique}</span>
                        {b.certifie && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-gold-600" />}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[11px] text-navy-500">
                        <MapPin className="h-3 w-3" /> {b.adresse.ville} · {b.categories.join(", ")}
                      </span>
                      {!b.localisation && <span className="mt-0.5 block text-[10px] text-navy-400">Coordonnées non disponibles</span>}
                    </span>
                    <Link href={`/sellers/${b._id}`} onClick={(e) => e.stopPropagation()} className="text-[11px] font-semibold text-terracotta-600 hover:underline">
                      Profil
                    </Link>
                  </button>
                </li>
              ))}
              {!boutiques.loading && liste.length === 0 && <li className="p-6 text-center text-sm text-navy-400">Aucune boutique ne correspond à ces filtres.</li>}
            </ul>
          </aside>
          <div className="order-1 h-[420px] overflow-hidden rounded-2xl border border-linen shadow-card sm:h-[520px] lg:order-2 lg:h-[640px]">
            <LeafletMap boutiques={liste} selectionId={selection} onSelect={setSelection} />
          </div>
        </div>
      )}
    </div>
  );
}
