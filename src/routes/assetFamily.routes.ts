import express from "express";
import * as controller from "../controllers/assetFamily.controller.js";

const router = express.Router();

router.post("/", controller.createFamily);
router.get("/", controller.listFamilies);
router.get("/:id", controller.getFamilyById);
router.patch("/:id", controller.updateFamily);

export default router;
