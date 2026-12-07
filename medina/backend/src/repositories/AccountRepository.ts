import { Filter, ObjectId } from "mongodb";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { Compte, ComptePublic, Role } from "../types/models";

/** Projection appliquée par défaut : le hash ne quitte jamais le repository. */
export const SANS_SECRET = { password_hash: 0 } as const;

export class AccountRepository {
  private get collection() {
    return DatabaseSingleton.getInstance().collection<Compte>("comptes");
  }

  /** Seule méthode qui lit le hash : réservée à la vérification du mot de passe. */
  async parEmailAvecSecret(email: string): Promise<Compte | null> {
    return this.collection.findOne({ email: email.trim().toLowerCase() });
  }

  async parIdAvecSecret(id: ObjectId): Promise<Compte | null> {
    return this.collection.findOne({ _id: id });
  }

  async parId(id: ObjectId): Promise<ComptePublic | null> {
    return this.collection.findOne({ _id: id }, { projection: SANS_SECRET });
  }

  async parReference(role: Role, refId: string): Promise<ComptePublic | null> {
    return this.collection.findOne({ role, ref_id: refId }, { projection: SANS_SECRET });
  }

  async parReferences(role: Role, refIds: string[]): Promise<ComptePublic[]> {
    if (refIds.length === 0) return [];
    return this.collection
      .find({ role, ref_id: { $in: refIds } }, { projection: SANS_SECRET })
      .toArray();
  }

  async emailUtilise(email: string, saufId?: ObjectId): Promise<boolean> {
    const filtre: Filter<Compte> = { email: email.trim().toLowerCase() };
    if (saufId) filtre._id = { $ne: saufId };
    return (await this.collection.countDocuments(filtre, { limit: 1 })) > 0;
  }

  async creer(compte: Compte): Promise<ComptePublic> {
    await this.collection.insertOne(compte);
    const { password_hash: _ignore, ...publicCompte } = compte;
    return publicCompte;
  }

  async definirMotDePasse(id: ObjectId, hash: string, mustChangePassword: boolean) {
    await this.collection.updateOne(
      { _id: id },
      {
        $set: {
          password_hash: hash,
          mustChangePassword,
          mot_de_passe_modifie_le: new Date()
        }
      }
    );
  }

  async majConnexion(id: ObjectId) {
    await this.collection.updateOne({ _id: id }, { $set: { derniere_connexion: new Date() } });
  }

  async majChamps(id: ObjectId, champs: Partial<Pick<Compte, "email" | "actif">>) {
    await this.collection.updateOne({ _id: id }, { $set: champs });
  }

  async majParReference(role: Role, refId: string, champs: Partial<Pick<Compte, "email" | "actif">>) {
    await this.collection.updateOne({ role, ref_id: refId }, { $set: champs });
  }

  async supprimerParReference(role: Role, refId: string) {
    return this.collection.deleteOne({ role, ref_id: refId });
  }
}
