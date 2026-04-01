import type { Request, Response, NextFunction } from "express";
import * as service from "../services/assetFamily.service.js";

export async function createFamily(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const family = await service.createFamily({
      code: req.body.code,
      name: req.body.name,
      parentId: req.body.parentId ?? null,
    });

    res.status(201).json(family);
  } catch (err) {
    next(err);
  }
}

export async function listFamilies(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const families = await service.listFamilies();
    res.json(families);
  } catch (err) {
    next(err);
  }
}

export async function getFamilyById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Family ID is required" });
      return;
    }
    const family = await service.getFamilyById(req.params.id);
    res.json(family);
  } catch (err) {
    next(err);
  }
}

// controllers/assetFamily.controller.ts
export async function updateFamily(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Family ID is required" });
      return;
    }

    const family = await service.updateFamily(id, {
      code: req.body.code,
      name: req.body.name,
      parentId: req.body.parentId ?? null,
    });

    res.json(family);
  } catch (err) {
    next(err);
  }
}
