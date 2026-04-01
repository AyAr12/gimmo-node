import express from "express";
import * as siteController from "../controllers/site.controller.js";

const router = express.Router();

router.post("/", siteController.createSite);
router.get("/", siteController.listSites);
router.get("/:id", siteController.getSiteById);
// NEW: Geofence routes
router.get("/:id/details", siteController.getSiteWithGeofence); // GET site with geofence
router.put("/:id/geofence", siteController.updateSiteGeofence); // PUT create/update geofence
router.delete("/:id/geofence", siteController.deleteSiteGeofence); // DELETE remove geofence


export default router;
