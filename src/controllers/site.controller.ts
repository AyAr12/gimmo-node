import type { Request, Response, NextFunction } from "express";
import * as siteService from "../services/site.service.js";

export async function createSite(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const site = await siteService.createSite({
      name: req.body.name,
      code: req.body.code,
      parentId: req.body.parentId ?? null,
      geofence: req.body.geofence ?? undefined,
    });

    res.status(201).json(site);
  } catch (err) {
    next(err);
  }
}

export async function listSites(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const sites = await siteService.listSites();
    res.json(sites);
  } catch (err) {
    next(err);
  }
}

export async function getSiteById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Site ID is required" });
      return;
    }
    const site = await siteService.getSiteById(req.params.id);
    res.json(site);
  } catch (err) {
    next(err);
  }
}

// Get site with full geofence details
export async function getSiteWithGeofence(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Site ID is required" });
      return;
    }
    const site = await siteService.getSiteWithGeofence(req.params.id);
    res.json(site);
  } catch (err) {
    next(err);
  }
}

// Update site geofence
export async function updateSiteGeofence(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Site ID is required" });
      return;
    }

    // Support both { geofence: {...} } and direct body
    const geofenceInput = req.body.geofence ?? req.body;

    const result = await siteService.updateSiteGeofence(
      req.params.id,
      geofenceInput
    );

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Delete site geofence
export async function deleteSiteGeofence(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Site ID is required" });
      return;
    }

    const result = await siteService.deleteSiteGeofence(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
