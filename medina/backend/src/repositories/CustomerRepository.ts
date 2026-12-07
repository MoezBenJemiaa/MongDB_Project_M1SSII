import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Client } from "../types/models";
import { regexExacteInsensible } from "../utils/regex";

export class CustomerRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Client>("clients");
  }

  async parId(id: string): Promise<Client | null> {
    return this.collection.findOne({ _id: id });
  }

  async parEmail(email: string): Promise<Client | null> {
    return this.collection.findOne({ email: regexExacteInsensible(email) });
  }

  /** Recherche par identifiant métier ou e-mail (espace client sans mot de passe). */
  async rechercher(q: string): Promise<Client | null> {
    if (/^C\d+/i.test(q)) return this.parId(q.toUpperCase());
    return this.parEmail(q);
  }

  async plusieursParIds(ids: string[]): Promise<Client[]> {
    if (ids.length === 0) return [];
    return this.collection.find({ _id: { $in: ids } }).toArray();
  }

  async compter(): Promise<number> {
    return this.collection.countDocuments();
  }

  async sansCommande(): Promise<number> {
    const resultat = await this.collection
      .aggregate([
        {
          $lookup: {
            from: "commandes",
            localField: "_id",
            foreignField: "client_id",
            as: "commandes"
          }
        },
        { $match: { commandes: { $size: 0 } } },
        { $count: "total" }
      ])
      .toArray();
    return resultat[0]?.total ?? 0;
  }
}
