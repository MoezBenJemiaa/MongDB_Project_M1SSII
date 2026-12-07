import { ObjectId } from "mongodb";
import { env } from "../config/env";
import { DatabaseSingleton } from "../patterns/DatabaseSingleton";
import { AccountRepository } from "../repositories/AccountRepository";
import { CustomerRepository } from "../repositories/CustomerRepository";
import { SellerRepository } from "../repositories/SellerRepository";
import { SessionRepository } from "../repositories/SessionRepository";
import { Client, Compte, ComptePublic } from "../types/models";
import { ApiError } from "../utils/ApiError";
import {
  comparaisonFactice,
  empreinteJeton,
  hacherMotDePasse,
  nouveauJetonSession,
  politiqueMotDePasse,
  verifierMotDePasse
} from "../utils/password";
import { RegisterInput } from "../validators/authSchemas";

export interface ResultatConnexion {
  jeton: string;
  expireLe: Date;
  persistant: boolean;
  utilisateur: Awaited<ReturnType<AuthService["profil"]>>;
}

/**
 * Authentification par e-mail + mot de passe et sessions côté serveur.
 *
 * - Le navigateur reçoit un jeton opaque dans un cookie HTTP-only.
 * - La base ne stocke que l'empreinte SHA-256 du jeton (collection `sessions`),
 *   ce qui permet la déconnexion réelle et l'invalidation de toutes les
 *   sessions après un changement de mot de passe.
 * - Le rôle est TOUJOURS lu en base, jamais fourni par le frontend.
 */
export class AuthService {
  private readonly comptes = new AccountRepository();
  private readonly sessions = new SessionRepository();
  private readonly clients = new CustomerRepository();
  private readonly vendeurs = new SellerRepository();

  async connexion(email: string, motDePasse: string, seSouvenir: boolean, userAgent?: string): Promise<ResultatConnexion> {
    const compte = await this.comptes.parEmailAvecSecret(email);
    if (!compte) {
      await comparaisonFactice(motDePasse);
      throw ApiError.unauthorized("E-mail ou mot de passe incorrect.");
    }

    const valide = await verifierMotDePasse(motDePasse, compte.password_hash);
    if (!valide) throw ApiError.unauthorized("E-mail ou mot de passe incorrect.");
    if (!compte.actif) throw ApiError.forbidden("Ce compte est désactivé. Contactez l'administration MEDINA.");

    const { jeton, empreinte } = nouveauJetonSession();
    const maintenant = new Date();
    const dureeMs = seSouvenir
      ? env.SESSION_REMEMBER_DAYS * 24 * 3600 * 1000
      : env.SESSION_TTL_HOURS * 3600 * 1000;
    const expireLe = new Date(maintenant.getTime() + dureeMs);

    await this.sessions.creer({
      _id: empreinte,
      compte_id: compte._id,
      role: compte.role,
      date_creation: maintenant,
      expire_le: expireLe,
      derniere_activite: maintenant,
      ...(userAgent ? { user_agent: userAgent.slice(0, 200) } : {})
    });
    await this.comptes.majConnexion(compte._id);

    const { password_hash: _secret, ...publicCompte } = compte;
    return { jeton, expireLe, persistant: seSouvenir, utilisateur: await this.profil(publicCompte) };
  }

  /** Retrouve la session et le compte associés à un jeton de cookie. */
  async sessionDepuisJeton(jeton: string): Promise<{ compte: ComptePublic; sessionId: string } | null> {
    if (!jeton || jeton.length > 200) return null;
    const sessionId = empreinteJeton(jeton);
    const session = await this.sessions.valide(sessionId);
    if (!session) return null;
    const compte = await this.comptes.parId(session.compte_id);
    if (!compte || !compte.actif) {
      await this.sessions.supprimer(sessionId);
      return null;
    }
    return { compte, sessionId };
  }

  async deconnexion(sessionId: string) {
    await this.sessions.supprimer(sessionId);
  }

  /** Profil renvoyé au frontend : compte public + document métier lié. */
  async profil(compte: ComptePublic) {
    const base = {
      id: compte._id.toHexString(),
      email: compte.email,
      role: compte.role,
      ref_id: compte.ref_id,
      mustChangePassword: compte.mustChangePassword,
      derniere_connexion: compte.derniere_connexion ?? null
    };

    if (compte.role === "client" && compte.ref_id) {
      const client = await this.clients.parId(compte.ref_id);
      return { ...base, nom_affiche: client ? `${client.prenom} ${client.nom}` : compte.email, client };
    }
    if (compte.role === "vendeur" && compte.ref_id) {
      const vendeur = await this.vendeurs.parId(compte.ref_id);
      return { ...base, nom_affiche: vendeur?.nom_boutique ?? compte.email, vendeur };
    }
    return { ...base, nom_affiche: "Administrateur MEDINA" };
  }

  async changerMotDePasse(compteId: ObjectId, sessionId: string, actuel: string, nouveau: string) {
    const compte = await this.comptes.parIdAvecSecret(compteId);
    if (!compte) throw ApiError.unauthorized("Session invalide.");

    if (!(await verifierMotDePasse(actuel, compte.password_hash))) {
      throw ApiError.badRequest("Le mot de passe actuel est incorrect.");
    }
    const erreur = politiqueMotDePasse(nouveau);
    if (erreur) throw ApiError.badRequest(erreur);
    if (await verifierMotDePasse(nouveau, compte.password_hash)) {
      throw ApiError.badRequest("Le nouveau mot de passe doit être différent de l'actuel.");
    }

    await this.comptes.definirMotDePasse(compte._id, await hacherMotDePasse(nouveau), false);
    // Les autres sessions (autres appareils) sont fermées ; la session courante est conservée.
    await this.sessions.supprimerPourCompte(compte._id, sessionId);
    const misAJour = await this.comptes.parId(compte._id);
    return this.profil(misAJour!);
  }

  /**
   * Inscription d'un nouveau client : crée le document métier `clients`
   * (même structure que les documents existants) puis le compte associé.
   */
  async inscription(input: RegisterInput) {
    const email = input.email.trim().toLowerCase();
    const erreur = politiqueMotDePasse(input.password);
    if (erreur) throw ApiError.badRequest(erreur);

    const db = DatabaseSingleton.getInstance().getDb();
    if (
      (await this.comptes.emailUtilise(email)) ||
      (await db.collection("clients").countDocuments({ email }, { limit: 1 })) > 0
    ) {
      throw ApiError.conflict("Un compte existe déjà avec cette adresse e-mail.");
    }

    const hash = await hacherMotDePasse(input.password);
    const maintenant = new Date();

    // Identifiant métier séquentiel au format existant (C00001…).
    for (let tentative = 0; tentative < 5; tentative += 1) {
      const id = await this.prochainIdClient(tentative);
      const client: Client = {
        _id: id,
        prenom: input.prenom.trim(),
        nom: input.nom.trim(),
        email,
        ...(input.telephone ? { telephone: input.telephone.trim() } : {}),
        ...(input.date_naissance ? { date_naissance: new Date(input.date_naissance) } : {}),
        adresses: input.adresse ? [{ ...input.adresse, libelle: "Domicile", par_defaut: true }] : [],
        date_inscription: maintenant,
        fidelite: { niveau: "bronze", points: 0 },
        preferences: { categories: [], newsletter: Boolean(input.newsletter) }
      } as Client;

      try {
        await db.collection<Client>("clients").insertOne(client);
      } catch (erreurInsertion) {
        if ((erreurInsertion as { code?: number }).code === 11000) continue;
        throw erreurInsertion;
      }

      const compte: Compte = {
        _id: new ObjectId(),
        email,
        role: "client",
        ref_id: id,
        password_hash: hash,
        mustChangePassword: false,
        actif: true,
        date_creation: maintenant,
        derniere_connexion: null,
        mot_de_passe_modifie_le: maintenant,
        origine: "inscription"
      };
      try {
        await this.comptes.creer(compte);
      } catch (erreurCompte) {
        // Compensation : pas de client orphelin sans compte.
        await db.collection<Client>("clients").deleteOne({ _id: id });
        throw erreurCompte;
      }
      return { client_id: id, email };
    }
    throw ApiError.internal("Impossible d'attribuer un identifiant client.");
  }

  private async prochainIdClient(decalage: number): Promise<string> {
    const [dernier] = await DatabaseSingleton.getInstance()
      .collection<Client>("clients")
      .find({ _id: { $regex: /^C\d+$/ } }, { projection: { _id: 1 } })
      .sort({ _id: -1 })
      .limit(1)
      .toArray();
    const numero = dernier ? parseInt(dernier._id.slice(1), 10) + 1 + decalage : 1;
    return `C${String(numero).padStart(5, "0")}`;
  }
}
