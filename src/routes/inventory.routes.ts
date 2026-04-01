import { Router } from "express";
import * as controller from "../controllers/inventory.controller.js";
import * as analyticsController from "../controllers/inventoryAnalytics.controller.js";
import * as codeController from "../controllers/inventoryCode.controller.js";
import * as archiveController from "../controllers/inventoryArchive.controller.js";
 
const router = Router();

// Code generation
router.get("/generate-code", codeController.generateCode);
router.get("/check-code/:code", codeController.checkCodeAvailability);

// Routes spéciales avant /:id pour éviter les conflits
router.get("/deleted/list", archiveController.listDeletedInventories);
router.get("/archived/list", archiveController.listArchivedInventories);

// Archivage automatique (appelé par cron job)
router.post("/auto-archive", archiveController.autoArchiveCompletedInventories);

router.post("/", controller.createInventory);
router.get("/", controller.listInventories);
router.get("/:id", controller.getInventoryById);
router.get("/:id/details", controller.getInventoryWithDetails);
router.put("/:id", controller.updateInventory);
router.delete("/:id", controller.deleteInventory);
router.post("/:id/restore", archiveController.restoreInventory);
router.delete("/:id/permanent", archiveController.permanentlyDeleteInventory);

// ============================================
// ARCHIVAGE
// ============================================
router.post("/:id/archive", archiveController.archiveInventory);
router.post("/:id/unarchive", archiveController.unarchiveInventory);
router.post("/:id/complete-and-archive", archiveController.completeAndArchiveInventory);

router.get("/:id/analytics", analyticsController.getInventoryAnalytics);

export default router;
