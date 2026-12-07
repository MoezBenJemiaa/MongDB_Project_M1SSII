import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Commande, ResultatPagine } from "../types/models";
import { construirePagination } from "../utils/pagination";

export class OrderRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Commande>("commandes");
  }

  async creer(commande: Commande): Promise<Commande> {
    await this.collection.insertOne(commande);
    return commande;
  }

  async parId(id: ObjectId): Promise<Commande | null> {
    return this.collection.findOne({ _id: id });
  }

  async parNumero(numero: string): Promise<Commande | null> {
    return this.collection.findOne({ numero });
  }

  async parClient(clientId: string, page = 1, limit = 10): Promise<ResultatPagine<Commande>> {
    const filtre = { client_id: clientId };
    const [items, total] = await Promise.all([
      this.collection
        .find(filtre)
        .sort({ date_commande: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filtre)
    ]);
    return { items, pagination: construirePagination(page, limit, total) };
  }

  async commandeContenantProduit(clientId: string, produitId: ObjectId): Promise<Commande | null> {
    return this.collection.findOne(
      { client_id: clientId, "lignes.produit_id": produitId },
      { sort: { date_commande: -1 } }
    );
  }

  async commandeDuClient(clientId: string, commandeId: ObjectId): Promise<Commande | null> {
    return this.collection.findOne({ _id: commandeId, client_id: clientId });
  }

  /** Numéro lisible et stable : CMD-ANNÉE-000123 (le compteur repart par année). */
  async genererNumero(annee: number): Promise<string> {
    const debut = new Date(Date.UTC(annee, 0, 1));
    const fin = new Date(Date.UTC(annee + 1, 0, 1));
    const total = await this.collection.countDocuments({
      date_commande: { $gte: debut, $lt: fin }
    });

    for (let essai = 0; essai < 5; essai += 1) {
      const sequence = total + 1 + essai;
      const numero = `CMD-${annee}-${String(sequence).padStart(6, "0")}`;
      const existe = await this.collection.findOne({ numero }, { projection: { _id: 1 } });
      if (!existe) return numero;
    }

    // Filet de sécurité en cas de concurrence : suffixe temporel.
    return `CMD-${annee}-${Date.now().toString().slice(-6)}`;
  }

  async recentes(limit = 8) {
    return this.collection.find({}).sort({ date_commande: -1 }).limit(limit).toArray();
  }
}
