import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { CustomerRepository } from "../repositories/CustomerRepository";
import { OrderRepository } from "../repositories/OrderRepository";
import { ApiError } from "../utils/ApiError";

export class CustomerService {
  private readonly clients = new CustomerRepository();
  private readonly commandes = new OrderRepository();

  async profil(id: string) {
    const client = await this.clients.parId(id);
    if (!client) throw ApiError.notFound("Client introuvable");

    const statistiques = await DatabaseSingleton.getInstance()
      .collection("commandes")
      .aggregate([
        { $match: { client_id: id } },
        {
          $group: {
            _id: null,
            nombre_commandes: { $sum: 1 },
            total_depense: {
              $sum: { $cond: [{ $eq: ["$statut", "livree"] }, "$montant_total", 0] }
            },
            derniere_commande: { $max: "$date_commande" }
          }
        }
      ])
      .toArray();

    return {
      client,
      statistiques: {
        nombre_commandes: statistiques[0]?.nombre_commandes ?? 0,
        total_depense: Math.round((statistiques[0]?.total_depense ?? 0) * 1000) / 1000,
        derniere_commande: statistiques[0]?.derniere_commande ?? null
      }
    };
  }

  async commandesClient(id: string, page: number, limit: number) {
    const client = await this.clients.parId(id);
    if (!client) throw ApiError.notFound("Client introuvable");
    return this.commandes.parClient(id, page, limit);
  }

  async rechercher(q: string) {
    const client = await this.clients.rechercher(q);
    if (!client) throw ApiError.notFound("Aucun client ne correspond à cette recherche");
    return this.profil(client._id);
  }

  /** Champs modifiables par le client lui-même (jamais l'e-mail, la fidélité ou l'identifiant). */
  async majProfil(
    id: string,
    champs: { prenom?: string; nom?: string; telephone?: string | null; newsletter?: boolean; categories?: string[] }
  ) {
    const set: Record<string, unknown> = {};
    const unset: Record<string, ""> = {};
    if (champs.prenom) set.prenom = champs.prenom;
    if (champs.nom) set.nom = champs.nom;
    if (champs.telephone === null || champs.telephone === "") unset.telephone = "";
    else if (champs.telephone) set.telephone = champs.telephone;
    if (champs.newsletter !== undefined) set["preferences.newsletter"] = champs.newsletter;
    if (champs.categories) set["preferences.categories"] = champs.categories;

    const update: Record<string, unknown> = {};
    if (Object.keys(set).length) update.$set = set;
    if (Object.keys(unset).length) update.$unset = unset;
    if (Object.keys(update).length) {
      await DatabaseSingleton.getInstance().collection("clients").updateOne({ _id: id } as never, update);
    }
    return this.clients.parId(id);
  }

  /**
   * Remplace la liste d'adresses. Une seule adresse par défaut est conservée.
   * La géolocalisation existante d'une adresse inchangée est préservée.
   */
  async majAdresses(id: string, adresses: Array<{ rue: string; ville: string; gouvernorat: string; code_postal: string; libelle?: string; par_defaut?: boolean }>) {
    const client = await this.clients.parId(id);
    if (!client) throw ApiError.notFound("Client introuvable");
    const anciennes = client.adresses ?? [];
    let defautVu = false;
    const nouvelles = adresses.map((a, i) => {
      const identique = anciennes.find(
        (x) => x.rue === a.rue && x.ville === a.ville && x.code_postal === a.code_postal
      );
      const parDefaut = !defautVu && (a.par_defaut || (i === adresses.length - 1 && !adresses.some((b) => b.par_defaut)));
      if (parDefaut) defautVu = true;
      return {
        rue: a.rue,
        ville: a.ville,
        gouvernorat: a.gouvernorat,
        code_postal: a.code_postal,
        ...(identique?.localisation ? { localisation: identique.localisation } : {}),
        libelle: a.libelle || `Adresse ${i + 1}`,
        par_defaut: Boolean(parDefaut)
      };
    });
    await DatabaseSingleton.getInstance()
      .collection("clients")
      .updateOne({ _id: id } as never, { $set: { adresses: nouvelles } });
    return this.clients.parId(id);
  }

  async parId(id: string) {
    return this.clients.parId(id);
  }

  async parIds(ids: string[]) {
    return this.clients.plusieursParIds(ids);
  }
}

export const idClientValide = (valeur: string): boolean => /^C\d+$/i.test(valeur);

export const commandeIdValide = (valeur: string): ObjectId | null =>
  ObjectId.isValid(valeur) ? new ObjectId(valeur) : null;
