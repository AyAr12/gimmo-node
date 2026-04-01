// src/controllers/inventoryAnalytics.controller.ts
import type { Request, Response, NextFunction } from "express";
import * as service from "../services/inventoryAnalytics.service.js";

export async function getInventoryAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Inventory ID is required" });
      return;
    }

    const analytics = await service.getInventoryAnalytics(id);
    res.json(analytics);
  } catch (err) {
    next(err);
  }
}
