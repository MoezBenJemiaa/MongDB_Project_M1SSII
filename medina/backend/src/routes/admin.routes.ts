import { Router } from "express";
import { AdminController } from "../controllers/AdminController";
import { exigerAdmin } from "../middlewares/auth";
import { validate } from "../middlewares/validate";
import { asyncHandler as h } from "../utils/asyncHandler";
import {
  adminAvisQuery,
  adminClientMaj,
  adminClientsQuery,
  adminCommandesQuery,
  adminProduitsQuery,
  adminVendeursQuery,
  auditQuery,
  clientParam,
  configurationSchema,
  moderationSchema,
  objectIdParam,
  produitCreationSchema,
  produitMajSchema,
  promotionMasseSchema,
  renommageSchema,
  statutCommandeSchema,
  tagSuppressionSchema,
  vendeurCreationSchema,
  vendeurMajSchema,
  vendeurParam
} from "../validators/adminSchemas";

/**
 * /api/admin — toutes les routes exigent une session dont le compte a le rôle
 * « admin » en base. Masquer un bouton côté frontend n'est pas une sécurité :
 * cette vérification serveur l'est.
 */
const router = Router();
const c = new AdminController();

router.use(exigerAdmin);

router.get("/overview", h(c.vueEnsemble));

router.get("/customers", validate(adminClientsQuery, "query"), h(c.listerClients));
router.get("/customers/loyalty-levels", h(c.niveauxFidelite));
router.get("/customers/:id", validate(clientParam, "params"), h(c.detailClient));
router.patch("/customers/:id", validate(clientParam, "params"), validate(adminClientMaj), h(c.modifierClient));
router.delete("/customers/:id", validate(clientParam, "params"), h(c.supprimerClient));
router.post("/customers/:id/reset-password", validate(clientParam, "params"), h(c.reinitialiserClient));

router.get("/sellers", validate(adminVendeursQuery, "query"), h(c.listerVendeurs));
router.post("/sellers", validate(vendeurCreationSchema), h(c.creerVendeur));
router.get("/sellers/:id", validate(vendeurParam, "params"), h(c.detailVendeur));
router.patch("/sellers/:id", validate(vendeurParam, "params"), validate(vendeurMajSchema), h(c.modifierVendeur));
router.delete("/sellers/:id", validate(vendeurParam, "params"), h(c.supprimerVendeur));
router.post("/sellers/:id/reset-password", validate(vendeurParam, "params"), h(c.reinitialiserVendeur));

router.get("/products", validate(adminProduitsQuery, "query"), h(c.listerProduits));
router.post("/products", validate(produitCreationSchema), h(c.creerProduit));
router.get("/products/:id", validate(objectIdParam, "params"), h(c.detailProduit));
router.patch("/products/:id", validate(objectIdParam, "params"), validate(produitMajSchema), h(c.modifierProduit));
router.delete("/products/:id", validate(objectIdParam, "params"), h(c.supprimerProduit));

router.get("/orders", validate(adminCommandesQuery, "query"), h(c.listerCommandes));
router.get("/orders/:id", validate(objectIdParam, "params"), h(c.detailCommande));
router.patch("/orders/:id/status", validate(objectIdParam, "params"), validate(statutCommandeSchema), h(c.changerStatutCommande));

router.get("/reviews", validate(adminAvisQuery, "query"), h(c.listerAvis));
router.patch("/reviews/:id/moderation", validate(objectIdParam, "params"), validate(moderationSchema), h(c.modererAvis));
router.delete("/reviews/:id", validate(objectIdParam, "params"), h(c.supprimerAvis));

router.get("/categories", h(c.categories));
router.post("/categories/rename", validate(renommageSchema), h(c.renommerCategorie));
router.get("/tags", h(c.tags));
router.post("/tags/rename", validate(renommageSchema), h(c.renommerTag));
router.post("/tags/remove", validate(tagSuppressionSchema), h(c.supprimerTag));
router.get("/promotions", h(c.promotions));
router.post("/promotions/bulk", validate(promotionMasseSchema), h(c.promotionEnMasse));
router.get("/config", h(c.configuration));
router.put("/config", validate(configurationSchema), h(c.majConfiguration));
router.get("/audit-logs", validate(auditQuery, "query"), h(c.journalAudit));

export default router;
