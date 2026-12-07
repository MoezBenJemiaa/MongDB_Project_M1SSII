"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  Download,
  Euro,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wallet
} from "lucide-react";
import { ProductImage } from "@/components/ProductImage";
import { RatingStars } from "@/components/RatingStars";
import { ErrorState, LoadingState } from "@/components/StateBlocks";
import { useApi } from "@/lib/useApi";
import {
  cn,
  formatDateCourte,
  formatDT,
  formatNombre,
  paiementLabel,
  pourcentage,
  statutClasses,
  statutLabel,
  telechargerCsv
} from "@/lib/format";
import {
  DashboardOverview,
  OrderStats,
  ReviewStats,
  Revenue,
  TopProduct,
  TopSeller
} from "@/lib/types";

const ANNEES = [2026, 2025, 2024];

const COULEURS_PAIEMENT = ["#B45B38", "#BC8C31", "#111C24", "#48677C"];

const COULEURS_STATUT: Record<string, string> = {
  livree: "bg-emerald-500",
  en_attente: "bg-amber-500",
  annulee: "bg-rose-500",
  expediee: "bg-indigo-500",
  payee: "bg-sky-500",
  retournee: "bg-slate-500"
};

function CarteKpi({
  label,
  valeur,
  detail,
  icon: Icon,
  accent = "terracotta"
}: {
  label: string;
  valeur: string;
  detail?: string;
  icon: typeof Euro;
  accent?: "terracotta" | "gold" | "emerald" | "navy";
}) {
  const accents = {
    terracotta: "bg-terracotta-100 text-terracotta-700",
    gold: "bg-gold-100 text-gold-800",
    emerald: "bg-emerald-100 text-emerald-700",
    navy: "bg-navy-100 text-navy-700"
  };
  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-navy-400">
            {label}
          </p>
          <p className="mt-1.5 font-display text-2xl font-semibold text-navy-900 sm:text-3xl">
            {valeur}
          </p>
          {detail && <p className="mt-0.5 text-[11px] text-navy-400">{detail}</p>}
        </div>
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", accents[accent])}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

/** `apresEntete` : contenu affiché sous l'en-tête (ex. alertes opérationnelles). */
export function DashboardView({ apresEntete }: { apresEntete?: ReactNode } = {}) {
  const [annee, setAnnee] = useState(2025);

  const overview = useApi<DashboardOverview>("/dashboard/overview");
  const revenus = useApi<Revenue>(`/dashboard/revenue?year=${annee}`);
  const produits = useApi<TopProduct[]>("/dashboard/top-products?limit=8");
  const vendeurs = useApi<TopSeller[]>("/dashboard/top-sellers?limit=6");
  const avis = useApi<ReviewStats>("/dashboard/reviews");
  const commandes = useApi<OrderStats>("/dashboard/orders");

  const rechargerTout = () => {
    overview.reload();
    revenus.reload();
    produits.reload();
    vendeurs.reload();
    avis.reload();
    commandes.reload();
  };

  const donneesMensuelles = useMemo(
    () =>
      (revenus.data?.mensuel ?? []).map((mois) => ({
        ...mois,
        court: mois.nom.slice(0, 3)
      })),
    [revenus.data]
  );

  const donneesCommandesMois = useMemo(() => {
    const liste = (commandes.data?.par_mois ?? []).slice(-18);
    return liste.map((item) => ({
      ...item,
      label: `${String(item.mois).padStart(2, "0")}/${String(item.annee).slice(2)}`
    }));
  }, [commandes.data]);

  const donneesPaiement = useMemo(
    () =>
      (commandes.data?.par_paiement ?? []).map((mode) => ({
        ...mode,
        nom: paiementLabel(mode.mode)
      })),
    [commandes.data]
  );

  const maxDistribution = Math.max(
    1,
    ...(avis.data?.distribution ?? []).map((item) => item.nombre)
  );

  const exporter = () => {
    const lignes: Array<Array<string | number>> = [
      ["Indicateur", "Valeur"],
      ["Produits total", overview.data?.produits_total ?? 0],
      ["Produits actifs", overview.data?.produits_actifs ?? 0],
      ["Clients", overview.data?.clients_total ?? 0],
      ["Commandes", overview.data?.commandes_total ?? 0],
      ["Commandes livrées", overview.data?.commandes_livrees ?? 0],
      ["Vendeurs", overview.data?.vendeurs_total ?? 0],
      ["Avis", overview.data?.avis_total ?? 0],
      ["Chiffre d'affaires (DT)", overview.data?.chiffre_affaires_total ?? 0],
      ["Panier moyen (DT)", overview.data?.panier_moyen ?? 0],
      ["Note moyenne", overview.data?.note_moyenne ?? 0],
      [],
      [`Chiffre d'affaires mensuel ${annee}`, ""],
      ["Mois", "Chiffre d'affaires (DT)", "Commandes"],
      ...donneesMensuelles.map((mois) => [mois.nom, mois.chiffre_affaires, mois.commandes])
    ];
    telechargerCsv(`medina-dashboard-${annee}.csv`, lignes);
  };

  const chargementGlobal =
    overview.loading && revenus.loading && produits.loading && vendeurs.loading;

  return (
    <div className="py-2">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-gold-300">
            <BarChart3 className="h-3 w-3" />
            Administration
          </span>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-navy-900 sm:text-5xl">
            Tableau de bord
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-navy-500">
            Vue consolidée de la base <code className="rounded bg-sand px-1 py-0.5 text-[11px]">medina</code> :
            ventes livrées, catalogue, clients, avis et performance des boutiques.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="annee" className="sr-only">Année du chiffre d’affaires</label>
          <select
            id="annee"
            value={annee}
            onChange={(event) => setAnnee(Number(event.target.value))}
            className="select-field h-10 w-28 py-1.5 text-sm"
          >
            {ANNEES.map((valeur) => (
              <option key={valeur} value={valeur}>{valeur}</option>
            ))}
          </select>
          <button type="button" onClick={exporter} className="btn-secondary h-10 text-xs">
            <Download className="h-3.5 w-3.5" />
            Exporter CSV
          </button>
          <button type="button" onClick={rechargerTout} className="btn-primary h-10 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>
        </div>
      </div>

      {apresEntete ? <div className="mt-6">{apresEntete}</div> : null}

      {chargementGlobal ? (
        <div className="mt-8">
          <LoadingState label="Agrégation des données MEDINA…" />
        </div>
      ) : overview.error ? (
        <div className="mt-8">
          <ErrorState message={overview.error} onRetry={overview.reload} />
        </div>
      ) : (
        <>
          <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CarteKpi
              label="Chiffre d’affaires livré"
              valeur={formatDT(overview.data?.chiffre_affaires_total)}
              detail={`${formatNombre(overview.data?.commandes_livrees)} commandes livrées`}
              icon={Euro}
              accent="emerald"
            />
            <CarteKpi
              label="Commandes totales"
              valeur={formatNombre(overview.data?.commandes_total)}
              detail={`${formatNombre(overview.data?.commandes_en_attente)} en attente`}
              icon={ShoppingBag}
              accent="terracotta"
            />
            <CarteKpi
              label="Panier moyen"
              valeur={formatDT(overview.data?.panier_moyen)}
              detail="Sur les commandes livrées"
              icon={Wallet}
              accent="gold"
            />
            <CarteKpi
              label="Note moyenne"
              valeur={`${(overview.data?.note_moyenne ?? 0).toFixed(2)}/5`}
              detail={`${formatNombre(overview.data?.avis_total)} avis clients`}
              icon={Star}
              accent="navy"
            />
          </section>

          <section className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CarteKpi
              label="Catalogue"
              valeur={formatNombre(overview.data?.produits_total)}
              detail={`${formatNombre(overview.data?.produits_actifs)} produits actifs`}
              icon={Boxes}
              accent="terracotta"
            />
            <CarteKpi
              label="Clients"
              valeur={formatNombre(overview.data?.clients_total)}
              detail="Comptes enregistrés"
              icon={Users}
              accent="navy"
            />
            <CarteKpi
              label="Vendeurs"
              valeur={formatNombre(overview.data?.vendeurs_total)}
              detail="Boutiques partenaires"
              icon={Package}
              accent="gold"
            />
            <CarteKpi
              label="Taux de livraison"
              valeur={`${pourcentage(overview.data?.commandes_livrees ?? 0, overview.data?.commandes_total ?? 0)}%`}
              detail="Commandes livrées / total"
              icon={TrendingUp}
              accent="emerald"
            />
          </section>

          {/* GRAPHIQUES PRINCIPAUX */}
          <section className="mt-6 grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
            <div className="surface-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-navy-900">
                    Chiffre d’affaires {annee}
                  </h2>
                  <p className="text-xs text-navy-400">
                    Total livré : <strong className="text-navy-700">{formatDT(revenus.data?.total)}</strong>
                    {revenus.data?.meilleur_mois && (
                      <> · meilleur mois : {revenus.data.meilleur_mois.nom}</>
                    )}
                  </p>
                </div>
                <span className="badge-gold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Données réelles
                </span>
              </div>

              {revenus.loading ? (
                <div className="mt-4 h-[290px] animate-pulse rounded-xl bg-sand" />
              ) : revenus.error ? (
                <ErrorState className="mt-4" message={revenus.error} onRetry={revenus.reload} />
              ) : (
                <div className="mt-4 h-[290px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={donneesMensuelles} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="caGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#B45B38" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#B45B38" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7DAC6" vertical={false} />
                      <XAxis
                        dataKey="court"
                        tick={{ fontSize: 11, fill: "#48677C" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#91A9B9" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(valeur) => `${Math.round(Number(valeur) / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(valeur) => formatDT(Number(valeur))}
                        labelStyle={{ color: "#111C24", fontWeight: 600 }}
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid #E7DAC6",
                          fontSize: 12,
                          boxShadow: "0 10px 30px -18px rgba(17,28,36,.35)"
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="chiffre_affaires"
                        name="Chiffre d’affaires"
                        stroke="#B45B38"
                        strokeWidth={2.4}
                        fill="url(#caGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="surface-card p-5">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Modes de paiement
              </h2>
              <p className="text-xs text-navy-400">Répartition des commandes</p>
              {commandes.loading ? (
                <div className="mt-4 h-[260px] animate-pulse rounded-xl bg-sand" />
              ) : commandes.error ? (
                <ErrorState className="mt-4" message={commandes.error} onRetry={commandes.reload} />
              ) : (
                <>
                  <div className="mt-2 h-[210px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donneesPaiement}
                          dataKey="nombre"
                          nameKey="nom"
                          innerRadius={52}
                          outerRadius={84}
                          paddingAngle={2}
                          stroke="#FAF6EF"
                          strokeWidth={2}
                        >
                          {donneesPaiement.map((mode, index) => (
                            <Cell key={mode.mode} fill={COULEURS_PAIEMENT[index % COULEURS_PAIEMENT.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(valeur) => `${formatNombre(Number(valeur))} commandes`}
                          contentStyle={{
                            borderRadius: 12,
                            border: "1px solid #E7DAC6",
                            fontSize: 12
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-1 space-y-1.5">
                    {donneesPaiement.map((mode, index) => (
                      <li key={mode.mode} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="flex min-w-0 items-center gap-1.5 text-navy-500">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: COULEURS_PAIEMENT[index % COULEURS_PAIEMENT.length] }}
                          />
                          <span className="truncate">{mode.nom}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-navy-800">
                          {formatNombre(mode.nombre)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>

          <section className="mt-4 grid gap-4 xl:grid-cols-2">
            <div className="surface-card p-5">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Commandes par mois
              </h2>
              <p className="text-xs text-navy-400">18 derniers mois de la base</p>
              {commandes.loading ? (
                <div className="mt-4 h-[240px] animate-pulse rounded-xl bg-sand" />
              ) : commandes.error ? (
                <ErrorState className="mt-4" message={commandes.error} onRetry={commandes.reload} />
              ) : (
                <div className="mt-4 h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={donneesCommandesMois} margin={{ top: 5, right: 5, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7DAC6" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 9, fill: "#638296" }}
                        axisLine={false}
                        tickLine={false}
                        interval={1}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#91A9B9" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(valeur) => `${formatNombre(Number(valeur))} commandes`}
                        contentStyle={{ borderRadius: 12, border: "1px solid #E7DAC6", fontSize: 12 }}
                      />
                      <Bar dataKey="nombre" name="Commandes" fill="#48677C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="surface-card p-5">
              <h2 className="font-display text-xl font-semibold text-navy-900">
                Statuts des commandes
              </h2>
              <p className="text-xs text-navy-400">Volumes et montants cumulés</p>
              {commandes.loading ? (
                <div className="mt-4 h-[240px] animate-pulse rounded-xl bg-sand" />
              ) : commandes.error ? (
                <ErrorState className="mt-4" message={commandes.error} onRetry={commandes.reload} />
              ) : (
                <div className="mt-4 space-y-3">
                  {(commandes.data?.par_statut ?? []).map((item) => {
                    const total = commandes.data?.par_statut.reduce((somme, s) => somme + s.nombre, 0) ?? 1;
                    const part = pourcentage(item.nombre, total);
                    return (
                      <div key={item.statut}>
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="flex items-center gap-2 font-medium text-navy-700">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                COULEURS_STATUT[item.statut] ?? "bg-navy-300"
                              )}
                            />
                            {statutLabel(item.statut)}
                          </span>
                          <span className="text-navy-400">
                            <strong className="text-navy-800">{formatNombre(item.nombre)}</strong> ·{" "}
                            {formatDT(item.montant)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand">
                          <div
                            className={cn("h-full rounded-full", COULEURS_STATUT[item.statut] ?? "bg-navy-300")}
                            style={{ width: `${part}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* TOP PRODUITS ET VENDEURS */}
          <section className="mt-6 grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-linen/70 px-5 py-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-navy-900">
                    Meilleurs produits
                  </h2>
                  <p className="text-xs text-navy-400">Classement par quantité livrée</p>
                </div>
                <Link
                  href="/products?tri=popularite"
                  className="flex items-center gap-1 text-xs font-semibold text-terracotta-600 hover:underline"
                >
                  Catalogue
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {produits.loading ? (
                <div className="p-5"><LoadingState label="Calcul du classement…" /></div>
              ) : produits.error ? (
                <div className="p-4"><ErrorState message={produits.error} onRetry={produits.reload} /></div>
              ) : (
                <div className="divide-y divide-linen/60">
                  {(produits.data ?? []).map((produit, index) => (
                    <div key={produit.produit_id ?? index} className="flex items-center gap-3 px-4 py-3">
                      <span className="w-5 shrink-0 text-center font-display text-lg font-semibold text-navy-300">
                        {index + 1}
                      </span>
                      <ProductImage
                        src={produit.images?.[0]}
                        alt={produit.nom}
                        categorie={produit.categorie}
                        className="h-11 w-11 shrink-0 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        {produit.produit_id ? (
                          <Link
                            href={`/products/${produit.produit_id}`}
                            className="block truncate text-xs font-semibold text-navy-900 hover:text-terracotta-700"
                          >
                            {produit.nom}
                          </Link>
                        ) : (
                          <p className="truncate text-xs font-semibold text-navy-900">{produit.nom}</p>
                        )}
                        <p className="text-[10px] text-navy-400">
                          {produit.categorie} · {produit.sku}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-navy-900">{formatDT(produit.chiffre_affaires)}</p>
                        <p className="text-[10px] text-navy-400">{formatNombre(produit.quantite_vendue)} vendus</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-linen/70 px-5 py-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-navy-900">
                    Meilleures boutiques
                  </h2>
                  <p className="text-xs text-navy-400">Chiffre d’affaires livré</p>
                </div>
                <Link
                  href="/sellers"
                  className="flex items-center gap-1 text-xs font-semibold text-terracotta-600 hover:underline"
                >
                  Artisans
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {vendeurs.loading ? (
                <div className="p-5"><LoadingState label="Classement des boutiques…" /></div>
              ) : vendeurs.error ? (
                <div className="p-4"><ErrorState message={vendeurs.error} onRetry={vendeurs.reload} /></div>
              ) : (
                <div className="divide-y divide-linen/60">
                  {(vendeurs.data ?? []).map((vendeur) => (
                    <Link
                      key={vendeur.vendeur_id}
                      href={`/sellers/${vendeur.vendeur_id}`}
                      className="flex items-start gap-3 px-4 py-3 transition hover:bg-sand/40"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900 font-display text-sm font-semibold text-gold-300">
                        {vendeur.nom_boutique?.slice(0, 1).toUpperCase() ?? "M"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 truncate text-xs font-semibold text-navy-900">
                          {vendeur.nom_boutique}
                          {vendeur.certifie && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-gold-600" />}
                        </p>
                        <p className="text-[10px] text-navy-400">
                          {formatNombre(vendeur.quantite_vendue)} articles ·{" "}
                          {formatNombre(vendeur.nombre_commandes)} commandes
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-navy-900">{formatDT(vendeur.chiffre_affaires)}</p>
                        <p className="text-[10px] text-emerald-600">
                          +{formatDT(vendeur.commission)} commission
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* AVIS ET COMMANDES RÉCENTES */}
          <section className="mt-6 grid gap-4 xl:grid-cols-[0.75fr_1.25fr]">
            <div className="surface-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold text-navy-900">
                    Qualité des avis
                  </h2>
                  <p className="text-xs text-navy-400">
                    {formatNombre(avis.data?.global.total_avis)} avis ·{" "}
                    {formatNombre(avis.data?.global.avis_verifies)} vérifiés
                  </p>
                </div>
                <div className="text-right">
                  <RatingStars note={avis.data?.global.note_moyenne ?? 0} size="sm" />
                  <p className="mt-0.5 font-display text-xl font-semibold text-navy-900">
                    {(avis.data?.global.note_moyenne ?? 0).toFixed(2)}/5
                  </p>
                </div>
              </div>

              {avis.loading ? (
                <div className="mt-4 h-48 animate-pulse rounded-xl bg-sand" />
              ) : avis.error ? (
                <ErrorState className="mt-4" message={avis.error} onRetry={avis.reload} />
              ) : (
                <>
                  <div className="mt-4 space-y-2">
                    {[5, 4, 3, 2, 1].map((note) => {
                      const ligne = avis.data?.distribution.find((item) => item.note === note);
                      const nombre = ligne?.nombre ?? 0;
                      return (
                        <div key={note} className="flex items-center gap-2">
                          <span className="w-8 shrink-0 text-[11px] font-medium text-navy-500">
                            {note} ★
                          </span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sand">
                            <div
                              className="h-full rounded-full bg-gold-400"
                              style={{ width: `${(nombre / maxDistribution) * 100}%` }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-right text-[10px] text-navy-400">
                            {formatNombre(nombre)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 border-t border-linen/70 pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-navy-400">
                      Notes par catégorie
                    </p>
                    <div className="mt-2 space-y-1.5">
                      {(avis.data?.par_categorie ?? []).map((categorie) => (
                        <div key={categorie.categorie} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate text-navy-600">{categorie.categorie}</span>
                          <span className="shrink-0 font-semibold text-navy-800">
                            {categorie.note_moyenne.toFixed(2)}/5
                            <span className="ml-1 font-normal text-navy-400">
                              ({formatNombre(categorie.total_avis)})
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-linen/70 px-5 py-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-navy-900">
                    Commandes récentes
                  </h2>
                  <p className="text-xs text-navy-400">8 dernières commandes enregistrées</p>
                </div>
                <Link
                  href="/account"
                  className="flex items-center gap-1 text-xs font-semibold text-terracotta-600 hover:underline"
                >
                  Espace client
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {commandes.loading ? (
                <div className="p-5"><LoadingState label="Chargement des commandes…" /></div>
              ) : commandes.error ? (
                <div className="p-4"><ErrorState message={commandes.error} onRetry={commandes.reload} /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-sand/50 text-[10px] uppercase tracking-wider text-navy-400">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Commande</th>
                        <th className="px-4 py-2.5 font-semibold">Client</th>
                        <th className="px-4 py-2.5 font-semibold">Date</th>
                        <th className="px-4 py-2.5 font-semibold">Statut</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Montant</th>
                        <th className="px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-linen/60">
                      {(commandes.data?.recentes ?? []).map((commande) => (
                        <tr key={commande._id ?? commande.numero} className="transition hover:bg-sand/30">
                          <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-navy-900">
                            {commande.numero}
                          </td>
                          <td className="px-4 py-2.5 text-navy-600">
                            {commande.client
                              ? `${commande.client.prenom} ${commande.client.nom}`
                              : commande.client_id}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-navy-500">
                            {formatDateCourte(commande.date_commande)}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                statutClasses(commande.statut)
                              )}
                            >
                              {statutLabel(commande.statut)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold text-navy-900">
                            {formatDT(commande.montant_total)}
                          </td>
                          <td className="px-2 py-2.5">
                            {commande._id && (
                              <Link
                                href={`/account/orders/${commande._id}`}
                                className="flex h-7 w-7 items-center justify-center rounded-full text-navy-400 transition hover:bg-sand hover:text-terracotta-600"
                                aria-label={`Voir la commande ${commande.numero}`}
                              >
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <p className="mt-6 flex items-center gap-1.5 text-[11px] text-navy-400">
            <Star className="h-3 w-3 text-gold-500" />
            Toutes les agrégations sont calculées à la volée depuis MongoDB, sans données codées en dur.
          </p>
        </>
      )}
    </div>
  );
}
