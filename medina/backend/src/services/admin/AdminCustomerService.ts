import { Document, Filter } from "mongodb";
import { DatabaseSingleton } from "../../patterns/DatabaseSingleton";
import { AccountRepository } from "../../repositories/AccountRepository";
import { SessionRepository } from "../../repositories/SessionRepository";
import { Client } from "../../types/models";
import { ApiError } from "../../utils/ApiError";
import { construirePagination } from "../../utils/pagination";
import { hacherMotDePasse, motDePasseTemporaire } from "../../utils/password";
import { echapperRegex } from "../../utils/regex";

export interface FiltreClients {
  q?: string;
  niveau?: string;
  ville?: string;
  statut?: "actif" | "inactif" | "mot_de_passe_initial";
  newsletter?: boolean;
  page: number;
  limit: number;
}

/** Gestion des clients par l'administration (aucun hash n'est jamais renvoyé). */
export class AdminCustomerService {
  private readonly comptes = new AccountRepository();
  private readonly sessions = new SessionRepository();

  private get db() {
    return DatabaseSingleton.getInstance().getDb();
  }

  async lister(f: FiltreClients) {
    const filtre: Filter<Client> = {};
    if (f.q) {
      const motif = new RegExp(echapperRegex(f.q), "i");
      filtre.$or = [{ _id: motif as never }, { prenom: motif }, { nom: motif }, { email: motif }];
    }
    if (f.niveau) filtre["fidelite.niveau"] = f.niveau;
    if (f.ville) filtre["adresses.ville"] = f.ville;
    if (f.newsletter !== undefined) filtre["preferences.newsletter"] = f.newsletter;

    if (f.statut) {
      const critere = f.statut === "mot_de_passe_initial" ? { mustChangePassword: true } : { actif: false };
      const refs = await this.db
        .collection("comptes")
        .distinct("ref_id", { role: "client", ...critere });
      filtre._id = f.statut === "actif" ? { $nin: refs } : { $in: refs };
    }

    const collection = this.db.collection<Client>("clients");
    const [items, total] = await Promise.all([
      collection
        .aggregate([
          { $match: filtre },
          { $sort: { date_inscription: -1 } },
          { $skip: (f.page - 1) * f.limit },
          { $limit: f.limit },
          {
            $lookup: {
              from: "comptes",
              let: { id: "$_id" },
              pipeline: [
                { $match: { $expr: { $and: [{ $eq: ["$ref_id", "$$id"] }, { $eq: ["$role", "client"] }] } } },
                { $project: { _id: 0, actif: 1, mustChangePassword: 1, derniere_connexion: 1 } }
              ],
              as: "compte"
            }
          },
          {
            $lookup: {
              from: "commandes",
              let: { id: "$_id" },
              pipeline: [
                { $match: { $expr: { $eq: ["$client_id", "$$id"] } } },
                { $group: { _id: null, n: { $sum: 1 }, total: { $sum: { $cond: [{ $eq: ["$statut", "livree"] }, "$montant_total", 0] } } } }
              ],
              as: "stats"
            }
          },
          {
            $addFields: {
              compte: { $first: "$compte" },
              nombre_commandes: { $ifNull: [{ $first: "$stats.n" }, 0] },
              total_depense: { $round: [{ $ifNull: [{ $first: "$stats.total" }, 0] }, 3] }
            }
          },
          { $project: { stats: 0 } }
        ])
        .toArray(),
      collection.countDocuments(filtre)
    ]);
    return { items, pagination: construirePagination(f.page, f.limit, total) };
  }

  async detail(id: string) {
    const client = await this.db.collection<Client>("clients").findOne({ _id: id });
    if (!client) throw ApiError.notFound("Client introuvable");
    const [compte, commandes, stats, avis] = await Promise.all([
      this.comptes.parReference("client", id),
      this.db.collection("commandes").find({ client_id: id }).sort({ date_commande: -1 }).limit(10).toArray(),
      this.db
        .collection("commandes")
        .aggregate([
          { $match: { client_id: id } },
          {
            $group: {
              _id: "$statut",
              n: { $sum: 1 },
              montant: { $sum: "$montant_total" }
            }
          }
        ])
        .toArray(),
      this.db.collection("avis").countDocuments({ client_id: id })
    ]);
    return { client, compte, commandes_recentes: commandes, commandes_par_statut: stats, nombre_avis: avis };
  }

  async modifier(
    id: string,
    input: {
      prenom?: string;
      nom?: string;
      email?: string;
      telephone?: string | null;
      fidelite?: { niveau: string; points: number };
      newsletter?: boolean;
      adresses?: Client["adresses"];
      actif?: boolean;
    }
  ) {
    const collection = this.db.collection<Client>("clients");
    const avant = await collection.findOne({ _id: id });
    if (!avant) throw ApiError.notFound("Client introuvable");
    const compte = await this.comptes.parReference("client", id);

    const set: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    if (input.prenom) set.prenom = input.prenom;
    if (input.nom) set.nom = input.nom;
    if (input.fidelite) set.fidelite = input.fidelite;
    if (input.newsletter !== undefined) set["preferences.newsletter"] = input.newsletter;
    if (input.telephone === null || input.telephone === "") unset.telephone = "";
    else if (input.telephone) set.telephone = input.telephone;
    if (input.adresses) {
      let defaut = false;
      set.adresses = input.adresses.map((a) => {
        const ancienne = avant.adresses?.find((x) => x.rue === a.rue && x.ville === a.ville);
        const parDefaut = !defaut && Boolean(a.par_defaut);
        if (parDefaut) defaut = true;
        return { ...a, par_defaut: parDefaut, ...(ancienne?.localisation ? { localisation: ancienne.localisation } : {}) };
      });
    }
    if (input.email && input.email !== avant.email.toLowerCase()) {
      const pris =
        (await this.comptes.emailUtilise(input.email, compte?._id)) ||
        (await collection.countDocuments({ email: input.email, _id: { $ne: id } }, { limit: 1 })) > 0;
      if (pris) throw ApiError.conflict("Cette adresse e-mail est déjà utilisée.");
      set.email = input.email;
    }

    const update: Record<string, unknown> = {};
    if (Object.keys(set).length) update.$set = set;
    if (Object.keys(unset).length) update.$unset = unset;
    if (Object.keys(update).length) await collection.updateOne({ _id: id }, update);

    if (compte) {
      const champsCompte: { email?: string; actif?: boolean } = {};
      if (set.email) champsCompte.email = set.email as string;
      if (input.actif !== undefined) champsCompte.actif = input.actif;
      if (Object.keys(champsCompte).length) await this.comptes.majChamps(compte._id, champsCompte);
      if (input.actif === false) await this.sessions.supprimerPourCompte(compte._id);
    }

    const apres = await collection.findOne({ _id: id });
    return { avant, apres, actif: input.actif };
  }

  /**
   * Suppression définitive seulement pour un client sans commande ni avis.
   * Un client ayant un historique est désactivé (conservation des données comptables).
   */
  async supprimer(id: string) {
    const client = await this.db.collection<Client>("clients").findOne({ _id: id });
    if (!client) throw ApiError.notFound("Client introuvable");
    const [commandes, avis] = await Promise.all([
      this.db.collection("commandes").countDocuments({ client_id: id }, { limit: 1 }),
      this.db.collection("avis").countDocuments({ client_id: id }, { limit: 1 })
    ]);
    if (commandes || avis) {
      throw ApiError.conflict(
        "Ce client possède des commandes ou des avis : son compte ne peut pas être supprimé, désactivez-le à la place."
      );
    }
    const compte = await this.comptes.parReference("client", id);
    if (compte) await this.sessions.supprimerPourCompte(compte._id);
    await this.comptes.supprimerParReference("client", id);
    await this.db.collection<Client>("clients").deleteOne({ _id: id });
    return client;
  }

  /**
   * Réinitialisation : un mot de passe temporaire aléatoire est généré,
   * haché, et renvoyé UNE seule fois à l'administrateur. Toutes les sessions
   * du compte sont fermées et un changement est exigé à la connexion.
   */
  async reinitialiserMotDePasse(role: "client" | "vendeur", refId: string) {
    const compte = await this.comptes.parReference(role, refId);
    if (!compte) throw ApiError.notFound("Aucun compte d'authentification pour cet utilisateur.");
    const temporaire = motDePasseTemporaire();
    await this.comptes.definirMotDePasse(compte._id, await hacherMotDePasse(temporaire), true);
    await this.sessions.supprimerPourCompte(compte._id);
    return { email: compte.email, motDePasseTemporaire: temporaire };
  }

  async niveauxFidelite() {
    return this.db.collection("clients").distinct("fidelite.niveau", {} as unknown as Filter<Document>);
  }
}
