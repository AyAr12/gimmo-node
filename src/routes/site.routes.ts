import express from "express";
import * as siteController from "../controllers/site.controller.js";

const router = express.Router();

router.post("/", siteController.createSite);
router.get("/", siteController.listSites);
router.get("/:id", siteController.getSiteById);

export default router;
