import { Router } from "express";
import { ReviewController } from "../controllers/ReviewController";
import { validate } from "../middlewares/validate";
import { writeLimiter } from "../middlewares/rateLimit";
import { exigerClient } from "../middlewares/auth";
import { asyncHandler } from "../utils/asyncHandler";
import {
  createReviewSchema,
  reviewProductParamSchema,
  reviewQuerySchema,
  simpleLimitQuerySchema
} from "../validators/schemas";

const router = Router();
const controller = new ReviewController();

router.get("/latest", validate(simpleLimitQuerySchema, "query"), asyncHandler(controller.derniers));
router.get(
  "/product/:productId",
  validate(reviewProductParamSchema, "params"),
  validate(reviewQuerySchema, "query"),
  asyncHandler(controller.parProduit)
);
router.post(
  "/",
  exigerClient,
  writeLimiter,
  validate(createReviewSchema, "body"),
  asyncHandler(controller.creer)
);

export default router;
