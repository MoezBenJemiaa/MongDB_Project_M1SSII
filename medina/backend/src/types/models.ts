import { ObjectId } from "mongodb";

/** ====== Types BSON de la base existante « medina » ====== */

export interface Localisation {
  type: "Point";
  coordinates: [number, number];
}

export interface Adresse {
  rue: string;
  ville: string;
  gouvernorat: string;
  code_postal: string;
  localisation?: Localisation;
  libelle?: string;
  par_defaut?: boolean;
}

export interface Vendeur {
  _id: string;
  nom_boutique: string;
  categories: string[];
  adresse: Adresse;
  contact: { email: string; telephone?: string };
  date_inscription: Date;
  certifie: boolean;
  taux_commission: number;
  reseaux_sociaux?: Record<string, string>;
}

export interface Variante {
  taille: string;
  couleur?: string;
  stock: number;
}

export interface Promotion {
  pourcentage: number;
  date_fin: Date;
}

export interface Evaluation {
  moyenne: number;
  nb_avis: number;
}

export interface Produit {
  _id: ObjectId;
  sku: string;
  nom: string;
  description: string;
  categorie: string;
  sous_categorie: string;
  prix: number;
  stock: number;
  vendeur_id: string;
  tags: string[];
  caracteristiques: Record<string, unknown>;
  date_ajout: Date;
  actif: boolean;
  promotion?: Promotion;
  images?: string[];
  variantes?: Variante[];
  evaluation: Evaluation;
}

export interface Fidelite {
  niveau: "bronze" | "argent" | "or" | string;
  points: number;
}

export interface Preferences {
  categories: string[];
  newsletter: boolean;
}

export interface Client {
  _id: string;
  prenom: string;
  nom: string;
  email: string;
  telephone?: string;
  date_naissance: Date;
  adresses: Adresse[];
  date_inscription: Date;
  fidelite: Fidelite;
  preferences: Preferences;
}

export interface LigneCommande {
  produit_id: ObjectId | string;
  sku: string;
  nom: string;
  categorie: string;
  vendeur_id: string;
  quantite: number;
  prix_unitaire: number;
  taille?: string;
}

export interface HistoriqueStatut {
  statut: string;
  date: Date;
  commentaire?: string;
}

export interface Commande {
  _id: ObjectId;
  numero: string;
  client_id: string;
  date_commande: Date;
  lignes: LigneCommande[];
  sous_total: number;
  frais_livraison: number;
  montant_total: number;
  statut: string;
  historique_statuts: HistoriqueStatut[];
  paiement: { mode: string; date?: Date };
  livraison: {
    adresse: Adresse;
    transporteur?: string;
    date_expedition?: Date;
    date_livraison?: Date;
  };
  code_promo?: string;
  remise?: number;
}

export interface Avis {
  _id: ObjectId;
  produit_id: ObjectId;
  client_id: string;
  commande_id: ObjectId;
  note: number;
  titre: string;
  commentaire: string;
  date: Date;
  achat_verifie: boolean;
  votes_utiles: number;
  reponse_vendeur?: { texte: string; date: Date };
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ResultatPagine<T> {
  items: T[];
  pagination: Pagination;
}

/** ====== Collections ajoutées (authentification, administration) ====== */

export type Role = "client" | "vendeur" | "admin";

/**
 * Compte d'authentification. Séparé des documents métier `clients` / `vendeurs`
 * pour ne jamais exposer un hash via les endpoints existants.
 * `ref_id` relie le compte à son document métier (C00001, V001) ; null pour l'admin.
 */
export interface Compte {
  _id: ObjectId;
  email: string;
  role: Role;
  ref_id: string | null;
  password_hash: string;
  mustChangePassword: boolean;
  actif: boolean;
  date_creation: Date;
  derniere_connexion?: Date | null;
  mot_de_passe_modifie_le?: Date | null;
  origine: "migration_initiale" | "inscription" | "seed_admin" | "admin";
}

/** Compte sans aucune donnée secrète : seule forme renvoyée par l'API. */
export type ComptePublic = Omit<Compte, "password_hash">;

export interface Session {
  _id: string; // SHA-256 du jeton (le jeton brut n'est jamais stocké)
  compte_id: ObjectId;
  role: Role;
  date_creation: Date;
  expire_le: Date;
  derniere_activite: Date;
  user_agent?: string;
}

export interface JournalAudit {
  _id: ObjectId;
  admin_id: ObjectId;
  admin_email: string;
  action: string;
  type_ressource: string;
  ressource_id: string;
  date: Date;
  resume: Record<string, unknown>;
}
