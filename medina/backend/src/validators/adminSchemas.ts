import { z } from "zod";
import { adresseSchema, paginationSchema } from "./schemas";

const texteOpt = (max = 120) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().max(max).optional());

const boolOpt = z.preprocess((v) => {
  if (v === "" || v === undefined || v === null) return undefined;
  if (v === true || v === "true") return true;
  if (v === false || v === "false") return false;
  return v;
}, z.boolean().optional());

export const objectIdParam = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i, "Identifiant invalide") });
export const clientParam = z.object({ id: z.string().regex(/^C\d{3,8}$/, "Identifiant client invalide") });
export const vendeurParam = z.object({ id: z.string().regex(/^V\d{3,6}$/, "Identifiant vendeur invalide") });

// URL d'image : chemin local servi par le frontend ou URL https.
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^\/images\/[\w\-/.]+$/.test(v) || /^https:\/\/[^\s]+$/.test(v), "URL d'image invalide");

const imageMeta = z.object({
  url: imageUrl,
  alt: z.string().trim().max(160).optional(),
  source: z.string().trim().max(80).optional(),
  auteur: z.string().trim().max(300).optional(),
  licence: z.string().trim().max(80).optional(),
  page_source: z.string().trim().url().max(500).optional()
});

const caracteristiqueValeur = z.union([z.string().trim().max(200), z.number(), z.boolean()]);

export const promotionSchema = z.object({
  pourcentage: z.coerce.number().int().min(1).max(90),
  date_fin: z.coerce.date()
});

const varianteSchema = z.object({
  taille: z.string().trim().min(1).max(10),
  couleur: z.string().trim().max(40).optional(),
  stock: z.coerce.number().int().min(0).max(100000)
});

const produitBase = {
  nom: z.string().trim().min(2).max(160),
  description: z.string().trim().min(5).max(4000),
  categorie: z.string().trim().min(2).max(80),
  sous_categorie: z.string().trim().min(2).max(80),
  prix: z.coerce.number().positive().max(1_000_000),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  caracteristiques: z.record(z.string().trim().min(1).max(60), caracteristiqueValeur).default({}),
  actif: z.boolean().default(true),
  promotion: promotionSchema.nullable().optional(),
  variantes: z.array(varianteSchema).max(30).optional(),
  images: z.array(imageUrl).max(10).optional(),
  images_meta: z.array(imageMeta).max(10).optional()
};

export const produitCreationSchema = z.object({
  ...produitBase,
  vendeur_id: z.string().regex(/^V\d{3,6}$/).optional()
});

export const produitMajSchema = z
  .object({
    nom: produitBase.nom.optional(),
    description: produitBase.description.optional(),
    categorie: produitBase.categorie.optional(),
    sous_categorie: produitBase.sous_categorie.optional(),
    prix: produitBase.prix.optional(),
    stock: produitBase.stock.optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    caracteristiques: z.record(z.string().trim().min(1).max(60), caracteristiqueValeur).optional(),
    actif: z.boolean().optional(),
    promotion: promotionSchema.nullable().optional(),
    variantes: z.array(varianteSchema).max(30).nullable().optional(),
    images: z.array(imageUrl).max(10).optional(),
    images_meta: z.array(imageMeta).max(10).optional(),
    vendeur_id: z.string().regex(/^V\d{3,6}$/).optional()
  })
  .refine((v) => Object.keys(v).length > 0, "Aucune modification fournie");

export type ProduitCreation = z.infer<typeof produitCreationSchema>;
export type ProduitMaj = z.infer<typeof produitMajSchema>;

export const adminProduitsQuery = paginationSchema.extend({
  q: texteOpt(),
  categorie: texteOpt(80),
  vendeur_id: texteOpt(10),
  actif: boolOpt,
  stock: z.enum(["rupture", "faible", "disponible"]).optional(),
  promotion: boolOpt,
  tri: z.enum(["date_desc", "prix_asc", "prix_desc", "stock_asc", "nom_asc", "note_desc"]).default("date_desc"),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const adminClientsQuery = paginationSchema.extend({
  q: texteOpt(),
  niveau: texteOpt(20),
  ville: texteOpt(60),
  statut: z.enum(["actif", "inactif", "mot_de_passe_initial"]).optional(),
  newsletter: boolOpt,
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const adminClientMaj = z
  .object({
    prenom: z.string().trim().min(2).max(60).optional(),
    nom: z.string().trim().min(2).max(60).optional(),
    email: z.string().trim().toLowerCase().email().max(160).optional(),
    telephone: z.string().trim().regex(/^(\+?[0-9 ]{8,20})?$/).nullable().optional(),
    fidelite: z
      .object({
        niveau: z.enum(["bronze", "argent", "or", "platine"]),
        points: z.coerce.number().int().min(0).max(10_000_000)
      })
      .optional(),
    newsletter: z.boolean().optional(),
    adresses: z.array(adresseSchema).max(10).optional(),
    actif: z.boolean().optional()
  })
  .refine((v) => Object.keys(v).length > 0, "Aucune modification fournie");

export const adminVendeursQuery = paginationSchema.extend({
  q: texteOpt(),
  categorie: texteOpt(80),
  ville: texteOpt(60),
  certifie: boolOpt,
  statut: z.enum(["actif", "inactif"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

const adresseVendeur = adresseSchema.omit({ libelle: true, par_defaut: true }).extend({
  latitude: z.coerce.number().min(30).max(38).optional(),
  longitude: z.coerce.number().min(7).max(12).optional()
});

export const vendeurCreationSchema = z.object({
  nom_boutique: z.string().trim().min(2).max(120),
  categories: z.array(z.string().trim().min(2).max(80)).min(1).max(10),
  adresse: adresseVendeur,
  contact: z.object({
    email: z.string().trim().toLowerCase().email().max(160),
    telephone: z.string().trim().regex(/^\+?[0-9 ]{8,20}$/).optional()
  }),
  certifie: z.boolean().default(false),
  taux_commission: z.coerce.number().min(0).max(0.5).default(0.1),
  reseaux_sociaux: z.record(z.string().max(30), z.string().trim().max(200)).optional()
});

export const vendeurMajSchema = z
  .object({
    nom_boutique: z.string().trim().min(2).max(120).optional(),
    categories: z.array(z.string().trim().min(2).max(80)).min(1).max(10).optional(),
    adresse: adresseVendeur.optional(),
    contact: z
      .object({
        email: z.string().trim().toLowerCase().email().max(160),
        telephone: z.string().trim().regex(/^(\+?[0-9 ]{8,20})?$/).optional()
      })
      .optional(),
    certifie: z.boolean().optional(),
    taux_commission: z.coerce.number().min(0).max(0.5).optional(),
    reseaux_sociaux: z.record(z.string().max(30), z.string().trim().max(200)).optional(),
    actif: z.boolean().optional()
  })
  .refine((v) => Object.keys(v).length > 0, "Aucune modification fournie");

/** Ce qu'un vendeur peut modifier sur sa propre boutique (ni certification ni commission). */
export const vendeurSelfMajSchema = z
  .object({
    nom_boutique: z.string().trim().min(2).max(120).optional(),
    adresse: adresseVendeur.optional(),
    contact: z.object({ telephone: z.string().trim().regex(/^(\+?[0-9 ]{8,20})?$/).optional() }).optional(),
    reseaux_sociaux: z.record(z.string().max(30), z.string().trim().max(200)).optional()
  })
  .refine((v) => Object.keys(v).length > 0, "Aucune modification fournie");

export const STATUTS_COMMANDE = ["en_attente", "payee", "expediee", "livree", "annulee", "retournee"] as const;

export const adminCommandesQuery = paginationSchema.extend({
  q: texteOpt(),
  statut: z.enum(STATUTS_COMMANDE).optional(),
  paiement: texteOpt(40),
  client_id: texteOpt(12),
  du: z.coerce.date().optional(),
  au: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const statutCommandeSchema = z.object({
  statut: z.enum(STATUTS_COMMANDE),
  commentaire: z.string().trim().max(300).optional(),
  transporteur: z.string().trim().max(60).optional()
});

export const adminAvisQuery = paginationSchema.extend({
  q: texteOpt(),
  note: z.coerce.number().int().min(1).max(5).optional(),
  masque: boolOpt,
  produit_id: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const moderationSchema = z.object({
  masque: z.boolean(),
  motif: z.string().trim().max(300).optional()
});

export const renommageSchema = z.object({
  ancien: z.string().trim().min(1).max(80),
  nouveau: z.string().trim().min(1).max(80),
  categorie: z.string().trim().max(80).optional()
});

export const tagSuppressionSchema = z.object({ tag: z.string().trim().min(1).max(40) });

export const promotionMasseSchema = z.object({
  categorie: z.string().trim().max(80).optional(),
  sous_categorie: z.string().trim().max(80).optional(),
  vendeur_id: z.string().regex(/^V\d{3,6}$/).optional(),
  produit_ids: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).max(500).optional(),
  promotion: promotionSchema.nullable()
});

export const configurationSchema = z.object({
  produits_vedettes: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).max(24).optional(),
  boutiques_vedettes: z.array(z.string().regex(/^V\d{3,6}$/)).max(12).optional(),
  bandeau: z.string().trim().max(160).optional(),
  frais_livraison_affiches: z.coerce.number().min(0).max(100).optional()
});

export const auditQuery = paginationSchema.extend({
  type_ressource: texteOpt(40),
  action: texteOpt(60),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});
