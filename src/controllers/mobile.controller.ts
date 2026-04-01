import type { Request, Response } from "express";
import * as service from "../services/mobile.service.js";
import * as detectionService from "../services/detection.service.js";
import { prisma } from "../lib/prisma.js";

function getReaderCode(req: Request) {
  const code = req.header("x-reader-code");
  if (!code) throw new Error("Missing x-reader-code");
  return code;
}

export async function getActiveInventories(req: Request, res: Response) {
  try {
    const readerCode = getReaderCode(req);
    const items = await service.getActiveInventories(readerCode);
    res.json({ items });
  } catch (e: any) {
    res.status(401).json({ message: e?.message ?? "Unauthorized" });
  }
}

export async function getInventorySites(req: Request, res: Response) {
  try {
    const readerCode = getReaderCode(req);
    const { inventoryId } = req.params;
    if (!inventoryId) {
      res.status(400).json({ message: "Missing inventoryId parameter" });
      return;
    }

    const items = await service.getInventorySites(readerCode, inventoryId);
    res.json({ inventoryId, items });
  } catch (e: any) {
    res.status(401).json({ message: e?.message ?? "Unauthorized" });
  }
}

// NOUVEAU: Récupérer les sites feuilles avec assets pour un inventaire
export async function getInventoryLeafSites(req: Request, res: Response) {
  try {
    const readerCode = getReaderCode(req);
    const { inventoryId } = req.params;
    if (!inventoryId) {
      res.status(400).json({ message: "Missing inventoryId parameter" });
      return;
    }

    const items = await service.getInventoryLeafSitesWithAssets(
      readerCode,
      inventoryId
    );
    res.json({ inventoryId, items });
  } catch (e: any) {
    res.status(401).json({ message: e?.message ?? "Unauthorized" });
  }
}

// NOUVEAU: Sync complet - tout en une requête
export async function getMobileSync(req: Request, res: Response) {
  try {
    const readerCode = getReaderCode(req);
    const data = await service.getMobileSync(readerCode);

    res.json({
      syncedAt: new Date().toISOString(),
      assets: data.assets,
      inventories: data.inventories,
    });
  } catch (e: any) {
    res.status(401).json({ message: e?.message ?? "Unauthorized" });
  }
}

/**
 * POST /mobile/scans
 * Reçoit les scans du mobile (BARCODE ou RFID)
 */
export async function uploadScans(req: Request, res: Response) {
  try {
    const readerCode = getReaderCode(req);

    const { inventoryId, siteId, mode, scans } = req.body;

    // log data sent
    console.log("Received scans upload:", {
      readerCode,
      inventoryId,
      siteId,
      mode,
      scansCount: Array.isArray(scans) ? scans.length : "invalid",
      scans,
    });

    // Validation basique
    if (!inventoryId || !siteId || !mode || !Array.isArray(scans)) {
      return res.status(400).json({
        error: "INVALID_PAYLOAD",
        message: "inventoryId, siteId, mode and scans are required",
      });
    }

    if (!["RFID", "BARCODE"].includes(mode)) {
      return res.status(400).json({
        error: "INVALID_MODE",
        message: "mode must be RFID or BARCODE",
      });
    }

    if (scans.length === 0) {
      return res.status(400).json({
        error: "EMPTY_SCANS",
        message: "scans array cannot be empty",
      });
    }

    // Valider le reader
    const reader = await prisma.reader.findUnique({
      where: { code: readerCode },
      select: { id: true },
    });

    if (!reader) {
      return res.status(401).json({
        error: "READER_NOT_FOUND",
        message: "Reader not found",
      });
    }

    // Créer les détections
    const result = await detectionService.createDetectionsFromMobile({
      inventoryId,
      siteId,
      readerId: reader.id,
      mode,
      scans,
    });

    res.status(201).json({
      success: true,
      created: result.created,
      skipped: result.skipped,
      errors: result.errors,
    });
  } catch (e: any) {
    console.error("Error uploading scans:", e);
    res.status(500).json({
      error: "UPLOAD_FAILED",
      message: e?.message ?? "Failed to upload scans",
    });
  }
}
