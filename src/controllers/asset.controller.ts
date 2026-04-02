import type { Request, Response, NextFunction } from "express";
import * as service from "../services/asset.service.js";
import { parseDateOnly } from "../lib/utils.js";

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
        ? parseDateOnly(req.body.acquisitionDate)
        : null,

      supplierId: req.body.supplierId ?? null,
      status: req.body.status ?? undefined,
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

export async function updateAsset(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }

    const asset = await service.updateAsset(req.params.id, {
      code: req.body.code,
      name: req.body.name ?? null,
      familyId: req.body.familyId,
      acquisitionDate: req.body.acquisitionDate
        ? parseDateOnly(req.body.acquisitionDate)
        : null,
      supplierId: req.body.supplierId ?? null,
      status: req.body.status ?? undefined,
    });

    res.json(asset);
  } catch (err) {
    next(err);
  }
}

export async function updateAssetStatus(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }

    const result = await service.updateAssetStatus(
      req.params.id,
      req.body.status
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function deleteAsset(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }

    await service.deleteAsset(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Images
export async function listAssetImages(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }
    const images = await service.listAssetImages(req.params.id);
    res.json(images);
  } catch (err) {
    next(err);
  }
}

export async function uploadAssetImages(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Asset ID is required" });
      return;
    }

    // req.files fourni par multer
    const files = (req.files as Express.Multer.File[]) ?? [];
    const images = await service.addAssetImages(req.params.id, files);

    res.status(201).json(images);
  } catch (err) {
    next(err);
  }
}

export async function deleteAssetImage(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id, imageId } = req.params;
    if (!id || !imageId) {
      res.status(400).json({ error: "Asset ID and image ID are required" });
      return;
    }

    await service.deleteAssetImage(id, imageId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
