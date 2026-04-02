import { Router } from "express";
import * as controller from "../controllers/reception.controller.js";

const router = Router();

router.post("/", controller.createReception);
router.get("/", controller.listReceptions);
router.get("/template", controller.downloadTemplate);
router.get("/:id", controller.getReceptionById);
router.post("/:id/generate", controller.generateReception);

export default router;