import { Router } from "express";
import { AuthController } from "../controllers/AuthController";
import { exiger } from "../middlewares/auth";
import { authLimiter } from "../middlewares/rateLimit";
import { validate } from "../middlewares/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { changePasswordSchema, loginSchema, registerSchema } from "../validators/authSchemas";

const router = Router();
const controller = new AuthController();

router.post("/login", authLimiter, validate(loginSchema), asyncHandler(controller.connexion));
router.post("/register", authLimiter, validate(registerSchema), asyncHandler(controller.inscription));
router.post("/logout", asyncHandler(controller.deconnexion));
router.get("/me", asyncHandler(controller.moi));
router.post(
  "/change-password",
  authLimiter,
  exiger([], { autoriserMotDePasseInitial: true }),
  validate(changePasswordSchema),
  asyncHandler(controller.changerMotDePasse)
);

export default router;
