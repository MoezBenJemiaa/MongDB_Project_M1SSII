import { Router } from "express";
import productsRoutes from "./products.routes";
import catalogRoutes from "./catalog.routes";
import ordersRoutes from "./orders.routes";
import customersRoutes from "./customers.routes";
import sellersRoutes from "./sellers.routes";
import reviewsRoutes from "./reviews.routes";
import dashboardRoutes from "./dashboard.routes";
import authRoutes from "./auth.routes";
import adminRoutes from "./admin.routes";
import boutiquesRoutes from "./boutiques.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/products", productsRoutes);
router.use("/catalog", catalogRoutes);
router.use("/orders", ordersRoutes);
router.use("/customers", customersRoutes);
router.use("/sellers", sellersRoutes);
router.use("/reviews", reviewsRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/boutiques", boutiquesRoutes);
router.use("/admin", adminRoutes);

export default router;
