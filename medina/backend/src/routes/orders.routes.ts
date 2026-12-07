import { Router } from "express";
import { OrderController } from "../controllers/OrderController";
import { validate } from "../middlewares/validate";
import { writeLimiter } from "../middlewares/rateLimit";
import { exiger, exigerClient, proprietaireOuAdmin } from "../middlewares/auth";
import { asyncHandler } from "../utils/asyncHandler";
import {
  createOrderSchema,
  historyQuerySchema,
  orderClientParamSchema,
  orderIdParamSchema
} from "../validators/schemas";

const router = Router();
const controller = new OrderController();

router.post(
  "/",
  exigerClient,
  writeLimiter,
  validate(createOrderSchema, "body"),
  asyncHandler(controller.creer)
);
router.get(
  "/customer/:clientId",
  exiger(),
  validate(orderClientParamSchema, "params"),
  proprietaireOuAdmin("clientId"),
  validate(historyQuerySchema, "query"),
  asyncHandler(controller.parClient)
);
router.get("/:id", exiger(), validate(orderIdParamSchema, "params"), asyncHandler(controller.detail));

export default router;
