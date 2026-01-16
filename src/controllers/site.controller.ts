import type { Request, Response, NextFunction } from "express";
import * as siteService from "../services/site.service.js";

export async function createSite(req: Request, res: Response, next: NextFunction) {
  try {
    const site = await siteService.createSite({
      name: req.body.name,
      code: req.body.code,
      parentId: req.body.parentId ?? null,
    });

    res.status(201).json(site);
  } catch (err) {
    next(err);
  }
}

export async function listSites(_req: Request, res: Response, next: NextFunction) {
  try {
    const sites = await siteService.listSites();
    res.json(sites);
  } catch (err) {
    next(err);
  }
}

export async function getSiteById(req: Request, res: Response, next: NextFunction) {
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
