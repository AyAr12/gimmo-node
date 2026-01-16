import { Router } from "express";
import * as controller from "../controllers/asset.controller.js";

const router = Router();

router.post("/", controller.createAsset);
router.get("/", controller.listAssets);
router.get("/:id", controller.getAssetById);

export default router;
