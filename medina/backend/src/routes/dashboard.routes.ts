import { Router } from "express";
import { DashboardController } from "../controllers/DashboardController";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { exigerAdmin } from "../middlewares/auth";
import { dashboardPeriodSchema, troisLimiteSchema } from "../validators/schemas";

const router = Router();
const controller = new DashboardController();

// Statistiques globales de la marketplace : administrateurs uniquement.
router.use(exigerAdmin);

router.get("/overview", asyncHandler(controller.vueEnsemble));
router.get(
  "/revenue",
  validate(dashboardPeriodSchema, "query"),
  asyncHandler(controller.chiffreAffaires)
);
router.get(
  "/top-products",
  validate(troisLimiteSchema, "query"),
  asyncHandler(controller.meilleursProduits)
);
router.get(
  "/top-sellers",
  validate(troisLimiteSchema, "query"),
  asyncHandler(controller.meilleursVendeurs)
);
router.get("/reviews", asyncHandler(controller.avis));
router.get("/orders", asyncHandler(controller.commandes));

export default router;
