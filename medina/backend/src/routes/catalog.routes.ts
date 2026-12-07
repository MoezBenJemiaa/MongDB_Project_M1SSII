import { Router } from "express";
import { CatalogController } from "../controllers/CatalogController";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();
const controller = new CatalogController();

router.get("/tree", asyncHandler(controller.arbre));
router.get("/featured", asyncHandler(controller.vitrine));

export default router;
