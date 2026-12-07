import { Router } from "express";
import { z } from "zod";
import { SellerController } from "../controllers/SellerController";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { historyQuerySchema, sellerQuerySchema } from "../validators/schemas";
import { SellerSpaceController } from "../controllers/SellerSpaceController";
import { exigerVendeur } from "../middlewares/auth";
import {
  adminProduitsQuery,
  objectIdParam,
  produitCreationSchema,
  produitMajSchema,
  STATUTS_COMMANDE,
  vendeurSelfMajSchema
} from "../validators/adminSchemas";

const router = Router();
const controller = new SellerController();

// Paramètre vendeur : identifiant métier de type V001.
const vendeurParamSchema = z.object({
  id: z.string().trim().min(2).max(20)
});

// ---- Espace du vendeur connecté (avant /:id pour éviter les collisions) ----
const espace = new SellerSpaceController();
const commandesVendeurQuery = historyQuerySchema.extend({ statut: z.enum(STATUTS_COMMANDE).optional() });
router.get("/me", exigerVendeur, asyncHandler(espace.maBoutique));
router.patch("/me", exigerVendeur, validate(vendeurSelfMajSchema), asyncHandler(espace.modifierBoutique));
router.get("/me/products", exigerVendeur, validate(adminProduitsQuery, "query"), asyncHandler(espace.mesProduits));
router.post("/me/products", exigerVendeur, validate(produitCreationSchema), asyncHandler(espace.creerProduit));
router.get("/me/products/:id", exigerVendeur, validate(objectIdParam, "params"), asyncHandler(espace.detailProduit));
router.patch("/me/products/:id", exigerVendeur, validate(objectIdParam, "params"), validate(produitMajSchema), asyncHandler(espace.modifierProduit));
router.delete("/me/products/:id", exigerVendeur, validate(objectIdParam, "params"), asyncHandler(espace.supprimerProduit));
router.get("/me/orders", exigerVendeur, validate(commandesVendeurQuery, "query"), asyncHandler(espace.mesCommandes));

// ---- Annuaire public ----
router.get("/categories", asyncHandler(controller.categories));
router.get("/", validate(sellerQuerySchema, "query"), asyncHandler(controller.lister));
router.get(
  "/:id/products",
  validate(vendeurParamSchema, "params"),
  validate(historyQuerySchema, "query"),
  asyncHandler(controller.produits)
);
router.get("/:id", validate(vendeurParamSchema, "params"), asyncHandler(controller.detail));

export default router;
