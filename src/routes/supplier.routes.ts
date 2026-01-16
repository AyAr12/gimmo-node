import { Router } from "express";
import * as controller from "../controllers/supplier.controller.js";

const router = Router();

router.post("/", controller.createSupplier);
router.get("/", controller.listSuppliers);
router.get("/:id", controller.getSupplierById);
router.put("/:id", controller.updateSupplier);

export default router;
