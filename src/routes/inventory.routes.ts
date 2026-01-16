import { Router } from "express";
import * as controller from "../controllers/inventory.controller.js";

const router = Router();

router.post("/", controller.createInventory);
router.get("/", controller.listInventories);
router.get("/:id", controller.getInventoryById);
router.get("/:id/details", controller.getInventoryWithDetails);

export default router;
