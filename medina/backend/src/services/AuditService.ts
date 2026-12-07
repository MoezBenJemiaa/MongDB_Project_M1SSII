import { ObjectId } from "mongodb";
import { AuditRepository } from "../repositories/AuditRepository";
import { ComptePublic } from "../types/models";

// Clés jamais recopiées dans le journal, même si elles figurent dans un résumé.
const CLES_SENSIBLES = /pass|hash|token|jeton|secret|cookie/i;

const nettoyer = (valeur: unknown, profondeur = 0): unknown => {
  if (profondeur > 4) return "[…]";
  if (Array.isArray(valeur)) return valeur.slice(0, 20).map((v) => nettoyer(v, profondeur + 1));
  if (valeur && typeof valeur === "object" && !(valeur instanceof Date) && !(valeur instanceof ObjectId)) {
    const sortie: Record<string, unknown> = {};
    for (const [cle, val] of Object.entries(valeur as Record<string, unknown>)) {
      sortie[cle] = CLES_SENSIBLES.test(cle) ? "[masqué]" : nettoyer(val, profondeur + 1);
    }
    return sortie;
  }
  if (typeof valeur === "string" && valeur.length > 300) return `${valeur.slice(0, 300)}…`;
  return valeur;
};

/**
 * Journal d'audit des opérations d'administration (collection `journal_audit`).
 * Enregistre qui, quoi, sur quelle ressource et quand, avec un résumé des
 * changements. Ne contient jamais de mot de passe, de hash ni de jeton.
 */
export class AuditService {
  private readonly repo = new AuditRepository();

  async journaliser(
    admin: ComptePublic,
    action: string,
    typeRessource: string,
    ressourceId: string,
    resume: Record<string, unknown> = {}
  ) {
    try {
      await this.repo.ajouter({
        _id: new ObjectId(),
        admin_id: admin._id,
        admin_email: admin.email,
        action,
        type_ressource: typeRessource,
        ressource_id: ressourceId,
        date: new Date(),
        resume: nettoyer(resume) as Record<string, unknown>
      });
    } catch (erreur) {
      // Un échec de journalisation ne doit pas annuler l'opération, mais reste visible.
      console.error("⚠️ Journal d'audit indisponible :", (erreur as Error).message);
    }
  }

  lister(filtre: { type_ressource?: string; action?: string }, page: number, limit: number) {
    return this.repo.lister(filtre, page, limit);
  }
}

/** Différence champ par champ (valeurs avant/après) pour le résumé d'audit. */
export const difference = (avant: Record<string, unknown>, apres: Record<string, unknown>) => {
  const changements: Record<string, { avant: unknown; apres: unknown }> = {};
  for (const cle of Object.keys(apres)) {
    if (JSON.stringify(avant[cle]) !== JSON.stringify(apres[cle])) {
      changements[cle] = { avant: avant[cle], apres: apres[cle] };
    }
  }
  return changements;
};
