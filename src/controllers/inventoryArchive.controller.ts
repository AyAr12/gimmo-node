// src/controllers/inventoryArchive.controller.ts
import type { Request, Response, NextFunction } from "express";
import * as service from "../services/inventoryArchive.service.js";

/**
 * POST /inventories/:id/archive
 * Archive un inventaire
 */
export async function archiveInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Inventory ID is required" });
    }

    const reason = req.body.reason as string | undefined;
    const result = await service.archiveInventory(id, reason);

    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /inventories/:id/unarchive
 * Désarchive un inventaire
 */
export async function unarchiveInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Inventory ID is required" });
    }

    const result = await service.unarchiveInventory(id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /inventories/:id/restore
 * Restaure un inventaire soft-deleted
 */
export async function restoreInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Inventory ID is required" });
    }

    const result = await service.restoreInventory(id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /inventories/:id/permanent
 * Hard delete un inventaire (doit être déjà soft-deleted)
 */
export async function permanentlyDeleteInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Inventory ID is required" });
    }

    const result = await service.hardDeleteInventory(id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /inventories/auto-archive
 * Déclenche l'auto-archivage des inventaires terminés
 * (Peut être appelé par un cron job)
 */
export async function autoArchiveCompletedInventories(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const gracePeriodDays = parseInt(req.body.gracePeriodDays as string) || 30;
    const result = await service.autoArchiveCompletedInventories(gracePeriodDays);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /inventories/deleted/list
 * Liste les inventaires supprimés
 */
export async function listDeletedInventories(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const result = await service.listDeletedInventories({ page, perPage });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /inventories/archived/list
 * Liste les inventaires archivés
 */
export async function listArchivedInventories(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const result = await service.listArchivedInventories({ page, perPage });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /inventories/:id/complete-and-archive
 * Complète et archive un inventaire en une seule opération
 */
export async function completeAndArchiveInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: "Inventory ID is required" });
    }

    const actualEndDate = req.body.actualEndDate 
      ? new Date(req.body.actualEndDate)
      : new Date();
    
    const result = await service.completeAndArchiveInventory(id, actualEndDate);
    res.json(result);
  } catch (err) {
    next(err);
  }
}