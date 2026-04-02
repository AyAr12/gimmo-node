import { Router } from "express";
import * as controller from "../controllers/asset.controller.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = Router();

router.post("/", controller.createAsset);
router.get("/", controller.listAssets);
router.get("/:id", controller.getAssetById);
router.put("/:id", controller.updateAsset);
router.patch("/:id/status", controller.updateAssetStatus);
router.delete("/:id", controller.deleteAsset);
router.get("/:id/images", controller.listAssetImages);
router.post("/:id/images", upload.array("files", 10), controller.uploadAssetImages); // multipart
router.delete("/:id/images/:imageId", controller.deleteAssetImage);

export default router;
