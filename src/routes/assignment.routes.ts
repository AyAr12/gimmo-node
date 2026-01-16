import { Router } from "express";
import * as controller from "../controllers/assignment.controller.js";

const router = Router();

router.post("/", controller.createAssignment);
router.post("/:id/end", controller.endAssignment);
router.get("/asset/:assetId", controller.getAssignmentsByAsset);

export default router;
