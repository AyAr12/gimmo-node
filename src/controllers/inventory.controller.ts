import type { Request, Response, NextFunction } from "express";
import * as service from "../services/inventory.service.js";

export async function createInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const inventory = await service.createInventory({
      type: req.body.type,
      code: req.body.code,
      startDate: req.body.startDate ? new Date(req.body.startDate) : null,
      plannedEndDate: req.body.plannedEndDate
        ? new Date(req.body.plannedEndDate)
        : null,
      createdById: req.body.createdById,
    });

    res.status(201).json(inventory);
  } catch (err) {
    next(err);
  }
}

export async function listInventories(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const inventories = await service.listInventories({ page, perPage });
    res.json(inventories);
  } catch (err) {
    next(err);
  }
}

export async function getInventoryById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Inventory ID is required" });
      return;
    }
    const inventory = await service.getInventoryById(req.params.id);
    res.json(inventory);
  } catch (err) {
    next(err);
  }
}

export async function getInventoryWithDetails(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Inventory ID is required" });
      return;
    }
    const inventory = await service.getInventoryWithDetails(req.params.id);
    res.json(inventory);
  } catch (err) {
    next(err);
  }
}
