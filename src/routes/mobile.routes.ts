import express from "express";
import * as controller from "../controllers/mobile.controller.js";

const router = express.Router();

// ========== Sync & Data ==========

// Sync complet pour le mobile (offline-first)
router.get("/sync", controller.getMobileSync);

// Inventaires actifs
router.get("/inventories/active", controller.getActiveInventories);

// Sites d'un inventaire (legacy)
router.get("/inventories/:inventoryId/sites", controller.getInventorySites);

// Sites feuilles avec assets
router.get(
  "/inventories/:inventoryId/leaf-sites",
  controller.getInventoryLeafSites
);

// ========== Upload Scans ==========

// Recevoir les scans du mobile
router.post("/scans", controller.uploadScans);

export default router;
