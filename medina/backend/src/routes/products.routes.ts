import { Router } from "express";
import { ProductController } from "../controllers/ProductController";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  idParamSchema,
  productQuerySchema,
  productSearchSchema,
  reviewQuerySchema,
  reviewsProductParamSchema
} from "../validators/schemas";

const router = Router();
const controller = new ProductController();

// Routes spécifiques AVANT /:id pour éviter les collisions.
router.get("/filters/meta", asyncHandler(controller.metadonnees));
router.get(
  "/search",
  validate(productSearchSchema, "query"),
  asyncHandler(controller.rechercher)
);
router.get("/", validate(productQuerySchema, "query"), asyncHandler(controller.lister));
router.get(
  "/:id/reviews",
  validate(reviewsProductParamSchema, "params"),
  validate(reviewQuerySchema, "query"),
  asyncHandler(controller.avis)
);
router.get("/:id", validate(idParamSchema, "params"), asyncHandler(controller.detail));

export default router;
