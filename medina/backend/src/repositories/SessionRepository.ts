import { ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Session } from "../types/models";

export class SessionRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Session>("sessions");
  }

  async creer(session: Session) {
    await this.collection.insertOne(session);
  }

  /** Session valide (non expirée). L'index TTL purge aussi les sessions expirées. */
  async valide(idHash: string): Promise<Session | null> {
    return this.collection.findOne({ _id: idHash, expire_le: { $gt: new Date() } });
  }

  async toucher(idHash: string) {
    await this.collection.updateOne({ _id: idHash }, { $set: { derniere_activite: new Date() } });
  }

  async supprimer(idHash: string) {
    await this.collection.deleteOne({ _id: idHash });
  }

  /** Invalide toutes les sessions d'un compte (changement / réinitialisation de mot de passe). */
  async supprimerPourCompte(compteId: ObjectId, saufId?: string) {
    await this.collection.deleteMany({
      compte_id: compteId,
      ...(saufId ? { _id: { $ne: saufId } } : {})
    });
  }
}
