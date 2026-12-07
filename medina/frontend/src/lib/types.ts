/** Types partagés avec l'API MEDINA (http://localhost:5000/api). */

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  pagination?: Pagination;
  message?: string;
  details?: unknown;
  debug?: string;
}

export interface Promotion {
  pourcentage: number;
  date_fin: string;
}

export interface Variante {
  taille: string;
  couleur?: string;
  stock: number;
}

export interface Evaluation {
  moyenne: number;
  nb_avis: number;
}

export interface Product {
  _id: string;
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
  date_ajout: string;
  actif: boolean;
  promotion?: Promotion;
  images?: string[];
  images_meta?: ImageMeta[];
  variantes?: Variante[];
  evaluation?: Evaluation;
}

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

export interface Seller {
  _id: string;
  nom_boutique: string;
  categories: string[];
  adresse: Adresse;
  contact: { email: string; telephone?: string };
  date_inscription: string;
  certifie: boolean;
  taux_commission: number;
  reseaux_sociaux?: Record<string, string>;
  nombre_produits?: number;
}

export interface Customer {
  _id: string;
  prenom: string;
  nom: string;
  email: string;
  telephone?: string;
  date_naissance: string;
  adresses: Adresse[];
  date_inscription: string;
  fidelite: { niveau: string; points: number };
  preferences: { categories: string[]; newsletter: boolean };
}

export interface CustomerStats {
  nombre_commandes: number;
  total_depense: number;
  derniere_commande: string | null;
}

export interface CustomerProfile {
  client: Customer;
  statistiques: CustomerStats;
}

export interface ReviewClient {
  prenom: string;
  nom: string;
}

export interface ReviewProduct {
  _id: string;
  nom: string;
  categorie?: string;
}

export interface Review {
  _id: string;
  produit_id: string;
  client_id: string;
  commande_id: string;
  note: number;
  titre: string;
  commentaire: string;
  date: string;
  achat_verifie: boolean;
  votes_utiles: number;
  reponse_vendeur?: { texte: string; date: string };
  client?: ReviewClient;
  produit?: ReviewProduct;
}

export interface OrderLine {
  produit_id: string;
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
  date: string;
  commentaire?: string;
}

export interface Order {
  _id: string;
  numero: string;
  client_id: string;
  date_commande: string;
  lignes: OrderLine[];
  sous_total: number;
  frais_livraison: number;
  montant_total: number;
  statut: string;
  historique_statuts: HistoriqueStatut[];
  paiement: { mode: string; date?: string };
  livraison: {
    adresse: Adresse;
    transporteur?: string;
    date_expedition?: string;
    date_livraison?: string;
  };
  code_promo?: string;
  remise?: number;
}

export interface ProductDetail {
  produit: Product;
  vendeur: Seller | null;
  derniers_avis: Review[];
  avis_total: number;
}

export interface CatalogNode {
  type: "categorie" | "produit";
  nom: string;
  nombre_produits: number;
  enfants?: CatalogNode[];
  id?: string;
  sku?: string;
  prix?: number;
  stock?: number;
  image?: string | null;
  evaluation?: Evaluation;
}

export interface SousCategorieMeta {
  _id: { categorie: string; sous_categorie: string };
  nombre: number;
}

export interface FiltersMeta {
  categories: Array<{ _id: string; nombre: number }>;
  sous_categories: SousCategorieMeta[];
  tags: string[];
  prix: { min: number; max: number };
  produits_en_stock: number;
}

export interface OrderResponse {
  commande: Order;
  client: Customer | null;
  /** Image principale de chaque produit commandé (clé : produit_id). */
  images?: Record<string, string | null>;
}

export interface CreateOrderPayload {
  client_id: string;
  lignes: Array<{ produit_id: string; quantite: number; taille?: string }>;
  adresse?: Adresse;
  mode_paiement: "carte_bancaire" | "paiement_a_la_livraison" | "virement" | "e-dinar";
}

export interface CreateReviewPayload {
  produit_id: string;
  client_id: string;
  commande_id?: string;
  note: number;
  titre: string;
  commentaire: string;
}

export interface CreateReviewResponse {
  avis: Review;
  evaluation: Evaluation;
}

export interface DashboardOverview {
  produits_total: number;
  produits_actifs: number;
  clients_total: number;
  commandes_total: number;
  commandes_livrees: number;
  commandes_en_attente: number;
  vendeurs_total: number;
  avis_total: number;
  chiffre_affaires_total: number;
  panier_moyen: number;
  note_moyenne: number;
}

export interface RevenueMonth {
  mois: number;
  nom: string;
  chiffre_affaires: number;
  commandes: number;
  panier_moyen: number;
}

export interface Revenue {
  annee: number;
  mensuel: RevenueMonth[];
  total: number;
  meilleur_mois: RevenueMonth;
}

export interface TopProduct {
  produit_id: string;
  nom: string;
  sku: string;
  categorie: string;
  quantite_vendue: number;
  chiffre_affaires: number;
  prix?: number;
  images?: string[];
  stock?: number;
  evaluation?: Evaluation;
}

export interface TopSeller {
  vendeur_id: string;
  nom_boutique: string;
  certifie: boolean;
  categories: string[];
  taux_commission: number;
  chiffre_affaires: number;
  commission: number;
  quantite_vendue: number;
  nombre_commandes: number;
}

export interface ReviewStats {
  global: { note_moyenne: number; total_avis: number; avis_verifies: number };
  distribution: Array<{ note: number; nombre: number }>;
  par_categorie: Array<{ categorie: string; note_moyenne: number; total_avis: number }>;
  derniers_avis: Review[];
}

export interface OrderStats {
  par_statut: Array<{ statut: string; nombre: number; montant: number }>;
  par_paiement: Array<{
    mode: string;
    nombre: number;
    annulees: number;
    taux_annulation: number;
  }>;
  recentes: Array<{
    _id?: string;
    numero: string;
    date_commande: string;
    statut: string;
    montant_total: number;
    client_id: string;
    client?: { prenom: string; nom: string; email: string };
  }>;
  par_mois: Array<{ annee: number; mois: number; nombre: number }>;
}

export interface LoginResult {
  client: Customer;
  statistiques: CustomerStats;
}

/** ====== Authentification ====== */
export type Role = "client" | "vendeur" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  ref_id: string | null;
  mustChangePassword: boolean;
  derniere_connexion: string | null;
  nom_affiche: string;
  client?: Customer | null;
  vendeur?: Seller | null;
}

export interface ImageMeta {
  url: string;
  alt?: string;
  source?: string;
  auteur?: string;
  licence?: string;
  licence_url?: string;
  page_source?: string;
}

export interface BoutiqueMap {
  _id: string;
  nom_boutique: string;
  categories: string[];
  certifie: boolean;
  contact?: { telephone?: string };
  adresse: { rue: string; ville: string; gouvernorat: string; code_postal: string };
  localisation: { latitude: number; longitude: number; source: string } | null;
  nombre_produits: number;
}
