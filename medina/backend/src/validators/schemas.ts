import { z } from "zod";

/** Convertit "" en undefined puis en nombre (query string). */
const nombreOptionnel = z.preprocess(
  (valeur) => (valeur === "" || valeur === undefined || valeur === null ? undefined : valeur),
  z.coerce.number().min(0).optional()
);

const boolOptionnel = z.preprocess((valeur) => {
  if (valeur === "" || valeur === undefined || valeur === null) return undefined;
  if (valeur === true || valeur === "true") return true;
  if (valeur === false || valeur === "false") return false;
  return valeur;
}, z.boolean().optional());

const texteOptionnel = (max = 100) =>
  z.preprocess(
    (valeur) => (valeur === "" || valeur === undefined || valeur === null ? undefined : valeur),
    z.string().trim().max(max).optional()
  );

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12)
});

export const productQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(12),
    categorie: texteOptionnel(80),
    sous_categorie: texteOptionnel(80),
    prix_min: nombreOptionnel,
    prix_max: nombreOptionnel,
    tag: texteOptionnel(60),
    stock: boolOptionnel,
    promotion: boolOptionnel,
    actif: boolOptionnel,
    tri: z
      .enum([
        "prix_asc",
        "prix_desc",
        "date_desc",
        "date_asc",
        "popularite",
        "note_desc",
        "nom_asc"
      ])
      .default("date_desc")
  })
  .refine(
    (data) => data.prix_min === undefined || data.prix_max === undefined || data.prix_min <= data.prix_max,
    { message: "prix_min doit être inférieur ou égal à prix_max", path: ["prix_min"] }
  );

export const productSearchSchema = productQuerySchema.and(
  z.object({
    q: z.string().trim().min(2, "La recherche doit contenir au moins 2 caractères").max(120)
  })
);

export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, "Identifiant produit invalide (ObjectId attendu)")
});

export const clientIdParamSchema = z.object({
  id: z.string().trim().min(3).max(40)
});

export const reviewProductParamSchema = z.object({
  productId: z.string().regex(/^[a-f0-9]{24}$/i, "Identifiant produit invalide")
});

export const orderClientParamSchema = z.object({
  clientId: z.string().trim().min(3).max(40)
});

export const sellerIdParamSchema = z.object({
  id: z.string().trim().min(2).max(20)
});

export const orderIdParamSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, "Identifiant de commande invalide")
});

export const reviewsProductParamSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/i, "Identifiant produit invalide")
});

export const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(5),
  tri: z.enum(["date_desc", "date_asc", "note_desc", "utile_desc"]).default("date_desc")
});

export const adresseSchema = z.object({
  rue: z.string().trim().min(2).max(160),
  ville: z.string().trim().min(2).max(80),
  gouvernorat: z.string().trim().min(2).max(80),
  code_postal: z.string().trim().min(2).max(10),
  libelle: z.string().trim().max(40).optional(),
  par_defaut: z.boolean().optional()
});

export const paymentModeSchema = z.enum([
  "carte_bancaire",
  "paiement_a_la_livraison",
  "virement",
  "e-dinar"
]);

export const createOrderSchema = z.object({
  // Ignoré côté serveur : le client est toujours celui de la session.
  client_id: z.string().trim().min(3).max(40).optional(),
  lignes: z
    .array(
      z.object({
        produit_id: z.string().regex(/^[a-f0-9]{24}$/i, "produit_id invalide"),
        quantite: z.coerce.number().int().min(1).max(20),
        taille: z.string().trim().max(10).optional()
      })
    )
    .min(1, "La commande doit contenir au moins un article")
    .max(20),
  adresse: adresseSchema.optional(),
  mode_paiement: paymentModeSchema.default("paiement_a_la_livraison"),
  code_promo: z.string().trim().max(40).optional()
});

export const createReviewSchema = z.object({
  produit_id: z.string().regex(/^[a-f0-9]{24}$/i, "produit_id invalide"),
  client_id: z.string().trim().min(3).max(40).optional(),
  commande_id: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  note: z.coerce.number().int().min(1).max(5),
  titre: z.string().trim().min(2).max(120),
  commentaire: z.string().trim().min(5).max(2000)
});

export const customerLookupSchema = z.object({
  q: z.string().trim().min(3, "Saisissez un identifiant client ou un e-mail").max(120)
});

export const dashboardPeriodSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).default(new Date().getUTCFullYear()),
  limit: z.coerce.number().int().min(1).max(50).default(10)
});

export const sellerQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  categorie: texteOptionnel(80),
  certifie: boolOptionnel,
  q: texteOptionnel(120)
});

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10)
});

export const simpleLimitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(6)
});

export const troisLimiteSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10)
});

export type ProductQuery = z.infer<typeof productQuerySchema>;
export type ProductSearchQuery = z.infer<typeof productSearchSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
