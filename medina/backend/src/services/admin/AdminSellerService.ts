import { Filter, ObjectId } from "mongodb";
import { DatabaseSingleton } from "../../patterns/DatabaseSingleton";
import { AccountRepository } from "../../repositories/AccountRepository";
import { SessionRepository } from "../../repositories/SessionRepository";
import { Compte, Vendeur } from "../../types/models";
import { ApiError } from "../../utils/ApiError";
import { construirePagination } from "../../utils/pagination";
import { hacherMotDePasse, motDePasseTemporaire } from "../../utils/password";
import { echapperRegex } from "../../utils/regex";
import { geocoderAdresse } from "../GeocodingService";

type VendeurDoc = Vendeur & { actif?: boolean };

interface AdresseSaisie {
  rue: string;
  ville: string;
  gouvernorat: string;
  code_postal: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Construit l'adresse stockée. Coordonnées : saisies par l'admin, sinon
 * géocodage Nominatim de l'adresse exacte, sinon AUCUNE coordonnée.
 */
async function construireAdresse(saisie: AdresseSaisie, ancienne?: Vendeur["adresse"]) {
  const { latitude, longitude, ...adresse } = saisie;
  const inchangee =
    ancienne &&
    ancienne.rue === adresse.rue &&
    ancienne.ville === adresse.ville &&
    ancienne.code_postal === adresse.code_postal;

  if (latitude !== undefined && longitude !== undefined) {
    return {
      ...adresse,
      localisation: { type: "Point" as const, coordinates: [longitude, latitude] as [number, number] },
      localisation_source: "saisie_administrateur",
      localisation_date: new Date()
    };
  }
  if (inchangee && ancienne?.localisation) {
    const { localisation, ...reste } = ancienne as Vendeur["adresse"] & Record<string, unknown>;
    return { ...reste, ...adresse, localisation };
  }
  const geo = await geocoderAdresse(adresse);
  if (geo) {
    return {
      ...adresse,
      localisation: { type: "Point" as const, coordinates: [geo.longitude, geo.latitude] as [number, number] },
      localisation_source: geo.source,
      adresse_formatee: geo.adresse_formatee,
      localisation_date: new Date()
    };
  }
  return { ...adresse, localisation_source: "non_resolue" };
}

export class AdminSellerService {
  private readonly comptes = new AccountRepository();
  private readonly sessions = new SessionRepository();

  private get db() {
    return DatabaseSingleton.getInstance().getDb();
  }

  private get vendeurs() {
    return this.db.collection<VendeurDoc>("vendeurs");
  }

  async lister(f: { q?: string; categorie?: string; ville?: string; certifie?: boolean; statut?: "actif" | "inactif"; page: number; limit: number }) {
    const filtre: Filter<VendeurDoc> = {};
    if (f.q) {
      const motif = new RegExp(echapperRegex(f.q), "i");
      filtre.$or = [{ nom_boutique: motif }, { _id: motif as never }, { "contact.email": motif }];
    }
    if (f.categorie) filtre.categories = f.categorie;
    if (f.ville) filtre["adresse.ville"] = f.ville;
    if (f.certifie !== undefined) filtre.certifie = f.certifie;
    if (f.statut === "inactif") filtre.actif = false;
    if (f.statut === "actif") filtre.actif = { $ne: false };

    const [items, total] = await Promise.all([
      this.vendeurs
        .find(filtre)
        .sort({ _id: 1 })
        .skip((f.page - 1) * f.limit)
        .limit(f.limit)
        .toArray(),
      this.vendeurs.countDocuments(filtre)
    ]);
    const ids = items.map((v) => v._id);
    const [produits, ventes, comptes] = await Promise.all([
      this.db
        .collection("produits")
        .aggregate([
          { $match: { vendeur_id: { $in: ids } } },
          { $group: { _id: "$vendeur_id", total: { $sum: 1 }, actifs: { $sum: { $cond: ["$actif", 1, 0] } } } }
        ])
        .toArray(),
      this.statistiquesVentes(ids),
      this.comptes.parReferences("vendeur", ids)
    ]);
    const indexProduits = new Map(produits.map((p) => [p._id, p]));
    const indexVentes = new Map(ventes.map((v) => [v._id, v]));
    const indexComptes = new Map(comptes.map((c) => [c.ref_id, c]));

    return {
      items: items.map((v) => ({
        ...v,
        produits_total: indexProduits.get(v._id)?.total ?? 0,
        produits_actifs: indexProduits.get(v._id)?.actifs ?? 0,
        chiffre_affaires: indexVentes.get(v._id)?.chiffre_affaires ?? 0,
        commandes: indexVentes.get(v._id)?.commandes ?? 0,
        compte: indexComptes.get(v._id)
          ? {
              actif: indexComptes.get(v._id)!.actif,
              mustChangePassword: indexComptes.get(v._id)!.mustChangePassword,
              derniere_connexion: indexComptes.get(v._id)!.derniere_connexion ?? null
            }
          : null
      })),
      pagination: construirePagination(f.page, f.limit, total)
    };
  }

  /** CA livré et commission plateforme par vendeur (lignes de commandes livrées). */
  async statistiquesVentes(ids: string[]) {
    if (!ids.length) return [];
    const resultats = await this.db
      .collection("commandes")
      .aggregate([
        { $match: { statut: "livree", "lignes.vendeur_id": { $in: ids } } },
        { $unwind: "$lignes" },
        { $match: { "lignes.vendeur_id": { $in: ids } } },
        {
          $group: {
            _id: "$lignes.vendeur_id",
            chiffre_affaires: { $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] } },
            quantite: { $sum: "$lignes.quantite" },
            commandes_set: { $addToSet: "$_id" }
          }
        },
        {
          $project: {
            chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
            quantite: 1,
            commandes: { $size: "$commandes_set" }
          }
        }
      ])
      .toArray();
    return resultats as Array<{ _id: string; chiffre_affaires: number; quantite: number; commandes: number }>;
  }

  async detail(id: string) {
    const vendeur = await this.vendeurs.findOne({ _id: id });
    if (!vendeur) throw ApiError.notFound("Vendeur introuvable");
    const [compte, ventes, produits, notes, mensuel] = await Promise.all([
      this.comptes.parReference("vendeur", id),
      this.statistiquesVentes([id]),
      this.db
        .collection("produits")
        .aggregate([
          { $match: { vendeur_id: id } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              actifs: { $sum: { $cond: ["$actif", 1, 0] } },
              rupture: { $sum: { $cond: [{ $lte: ["$stock", 0] }, 1, 0] } },
              stock: { $sum: "$stock" }
            }
          }
        ])
        .toArray(),
      this.db
        .collection("produits")
        .aggregate([
          { $match: { vendeur_id: id, "evaluation.nb_avis": { $gt: 0 } } },
          {
            $group: {
              _id: null,
              moyenne: { $avg: "$evaluation.moyenne" },
              avis: { $sum: "$evaluation.nb_avis" }
            }
          }
        ])
        .toArray(),
      this.ventesMensuelles(id)
    ]);
    const v = ventes[0];
    return {
      vendeur,
      compte,
      statistiques: {
        chiffre_affaires: v?.chiffre_affaires ?? 0,
        commission_plateforme: Math.round((v?.chiffre_affaires ?? 0) * (vendeur.taux_commission ?? 0) * 1000) / 1000,
        quantite_vendue: v?.quantite ?? 0,
        commandes_livrees: v?.commandes ?? 0,
        produits_total: produits[0]?.total ?? 0,
        produits_actifs: produits[0]?.actifs ?? 0,
        produits_rupture: produits[0]?.rupture ?? 0,
        stock_total: produits[0]?.stock ?? 0,
        note_moyenne: Math.round((notes[0]?.moyenne ?? 0) * 100) / 100,
        nombre_avis: notes[0]?.avis ?? 0
      },
      ventes_mensuelles: mensuel
    };
  }

  /** CA livré par mois pour un vendeur (12 derniers mois disponibles). */
  async ventesMensuelles(id: string) {
    return this.db
      .collection("commandes")
      .aggregate([
        { $match: { statut: "livree", "lignes.vendeur_id": id } },
        { $unwind: "$lignes" },
        { $match: { "lignes.vendeur_id": id } },
        {
          $group: {
            _id: { annee: { $year: "$date_commande" }, mois: { $month: "$date_commande" } },
            chiffre_affaires: { $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] } },
            quantite: { $sum: "$lignes.quantite" }
          }
        },
        { $sort: { "_id.annee": -1, "_id.mois": -1 } },
        { $limit: 12 },
        { $sort: { "_id.annee": 1, "_id.mois": 1 } },
        {
          $project: {
            _id: 0,
            periode: {
              $concat: [{ $toString: "$_id.annee" }, "-", { $cond: [{ $lt: ["$_id.mois", 10] }, "0", ""] }, { $toString: "$_id.mois" }]
            },
            chiffre_affaires: { $round: ["$chiffre_affaires", 3] },
            quantite: 1
          }
        }
      ])
      .toArray();
  }

  private async prochainId(): Promise<string> {
    const ids = (await this.vendeurs.distinct("_id")) as string[];
    const max = ids.reduce((m, id) => Math.max(m, /^V\d+$/.test(id) ? parseInt(id.slice(1), 10) : 0), 0);
    return `V${String(max + 1).padStart(3, "0")}`;
  }

  async creer(input: {
    nom_boutique: string;
    categories: string[];
    adresse: AdresseSaisie;
    contact: { email: string; telephone?: string };
    certifie: boolean;
    taux_commission: number;
    reseaux_sociaux?: Record<string, string>;
  }) {
    const email = input.contact.email.toLowerCase();
    if (await this.comptes.emailUtilise(email)) throw ApiError.conflict("Cette adresse e-mail est déjà utilisée par un compte.");

    const id = await this.prochainId();
    const vendeur: VendeurDoc = {
      _id: id,
      nom_boutique: input.nom_boutique,
      categories: input.categories,
      adresse: (await construireAdresse(input.adresse)) as Vendeur["adresse"],
      contact: { email, ...(input.contact.telephone ? { telephone: input.contact.telephone } : {}) },
      date_inscription: new Date(),
      certifie: input.certifie,
      taux_commission: input.taux_commission,
      ...(input.reseaux_sociaux ? { reseaux_sociaux: input.reseaux_sociaux } : {})
    };
    await this.vendeurs.insertOne(vendeur);

    // Compte vendeur avec mot de passe temporaire (affiché une fois à l'admin).
    const temporaire = motDePasseTemporaire();
    const compte: Compte = {
      _id: new ObjectId(),
      email,
      role: "vendeur",
      ref_id: id,
      password_hash: await hacherMotDePasse(temporaire),
      mustChangePassword: true,
      actif: true,
      date_creation: new Date(),
      derniere_connexion: null,
      origine: "admin"
    };
    try {
      await this.comptes.creer(compte);
    } catch (erreur) {
      await this.vendeurs.deleteOne({ _id: id });
      throw erreur;
    }
    return { vendeur, motDePasseTemporaire: temporaire };
  }

  async modifier(
    id: string,
    input: {
      nom_boutique?: string;
      categories?: string[];
      adresse?: AdresseSaisie;
      contact?: { email?: string; telephone?: string };
      certifie?: boolean;
      taux_commission?: number;
      reseaux_sociaux?: Record<string, string>;
      actif?: boolean;
    },
    parLeVendeur = false
  ) {
    const avant = await this.vendeurs.findOne({ _id: id });
    if (!avant) throw ApiError.notFound("Vendeur introuvable");
    const compte = await this.comptes.parReference("vendeur", id);

    const set: Record<string, unknown> = {};
    if (input.nom_boutique) set.nom_boutique = input.nom_boutique;
    if (!parLeVendeur) {
      if (input.categories) set.categories = input.categories;
      if (input.certifie !== undefined) set.certifie = input.certifie;
      if (input.taux_commission !== undefined) set.taux_commission = input.taux_commission;
    }
    if (input.reseaux_sociaux) set.reseaux_sociaux = input.reseaux_sociaux;
    if (input.adresse) set.adresse = await construireAdresse(input.adresse, avant.adresse);
    if (input.contact) {
      if (input.contact.telephone !== undefined) {
        if (input.contact.telephone) set["contact.telephone"] = input.contact.telephone;
      }
      if (!parLeVendeur && input.contact.email && input.contact.email !== avant.contact.email.toLowerCase()) {
        if (await this.comptes.emailUtilise(input.contact.email, compte?._id)) {
          throw ApiError.conflict("Cette adresse e-mail est déjà utilisée.");
        }
        set["contact.email"] = input.contact.email;
      }
    }

    if (!parLeVendeur && input.actif !== undefined && input.actif !== (avant.actif !== false)) {
      await this.changerStatut(id, input.actif, compte?._id);
      set.actif = input.actif;
    }

    if (Object.keys(set).length) await this.vendeurs.updateOne({ _id: id }, { $set: set });
    if (compte && set["contact.email"]) await this.comptes.majChamps(compte._id, { email: set["contact.email"] as string });

    const apres = await this.vendeurs.findOne({ _id: id });
    return { avant, apres };
  }

  /**
   * Désactivation réversible : la boutique, son compte et ses produits actifs
   * sont désactivés ; les produits sont marqués pour être réactivés ensemble.
   */
  private async changerStatut(id: string, actif: boolean, compteId?: ObjectId) {
    const produits = this.db.collection("produits");
    if (!actif) {
      await produits.updateMany({ vendeur_id: id, actif: true }, { $set: { actif: false, desactive_avec_vendeur: true } });
      if (compteId) {
        await this.comptes.majChamps(compteId, { actif: false });
        await this.sessions.supprimerPourCompte(compteId);
      }
    } else {
      await produits.updateMany({ vendeur_id: id, desactive_avec_vendeur: true }, { $set: { actif: true }, $unset: { desactive_avec_vendeur: "" } });
      if (compteId) await this.comptes.majChamps(compteId, { actif: true });
    }
  }

  /** Suppression définitive uniquement sans produit ni commande ; sinon désactivation. */
  async supprimer(id: string) {
    const vendeur = await this.vendeurs.findOne({ _id: id });
    if (!vendeur) throw ApiError.notFound("Vendeur introuvable");
    const [produits, commandes] = await Promise.all([
      this.db.collection("produits").countDocuments({ vendeur_id: id }, { limit: 1 }),
      this.db.collection("commandes").countDocuments({ "lignes.vendeur_id": id }, { limit: 1 })
    ]);
    if (produits || commandes) {
      throw ApiError.conflict("Ce vendeur possède des produits ou des ventes : désactivez-le plutôt que de le supprimer.");
    }
    const compte = await this.comptes.parReference("vendeur", id);
    if (compte) await this.sessions.supprimerPourCompte(compte._id);
    await this.comptes.supprimerParReference("vendeur", id);
    await this.vendeurs.deleteOne({ _id: id });
    return vendeur;
  }
}
