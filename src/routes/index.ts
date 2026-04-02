import express from "express";

import assetRoutes from "./asset.routes.js";
import assetFamilyRoutes from "./assetFamily.routes.js";
import assetsDetectionRoutes from "./assetsDetection.routes.js";
import assignmentRoutes from "./assignment.routes.js";
import inventoryRoutes from "./inventory.routes.js";
import inventoryReaderSiteRoutes from "./inventoryReaderSite.routes.js";
import readerRoutes from "./reader.routes.js";
import siteRoutes from "./site.routes.js";
import supplierRoutes from "./supplier.routes.js";
import userRoutes from "./user.routes.js";
import mobileRoutes from "./mobile.routes.js";
import receptionRoutes from "./reception.routes.js";

const router = express.Router();

// Mount all resource-specific routers
router.use("/assets", assetRoutes);
router.use("/receptions", receptionRoutes);
router.use("/asset-families", assetFamilyRoutes);
router.use("/assets-detection", assetsDetectionRoutes);
router.use("/assignments", assignmentRoutes);
router.use("/inventories", inventoryRoutes);
router.use("/inventory-reader-sites", inventoryReaderSiteRoutes);
router.use("/readers", readerRoutes);
router.use("/sites", siteRoutes);
router.use("/suppliers", supplierRoutes);
router.use("/users", userRoutes);

router.use("/mobile", mobileRoutes);

export default router;
