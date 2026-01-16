import type { Request, Response, NextFunction } from "express";
import * as service from "../services/asset.service.js";

export async function createAsset(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const asset = await service.createAsset({
      code: req.body.code,
      name: req.body.name ?? null,
      familyId: req.body.familyId,
      acquisitionDate: req.body.acquisitionDate
        ? new Date(req.body.acquisitionDate)
        : null,
      supplierId: req.body.supplierId ?? null,
    });

    res.status(201).json(asset);
  } catch (err) {
    next(err);
  }
}

export async function listAssets(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // Pagination parameters
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const assets = await service.listAssets({ page, perPage });
    res.json(assets);
  } catch (err) {
    next(err);
  }
}

export async function getAssetById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }
    const asset = await service.getAssetWithAssignments(req.params.id);
    res.json(asset);
  } catch (err) {
    next(err);
  }
}
