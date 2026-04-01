import { prisma } from "../lib/prisma.js";
import * as repo from "../repositories/detection.repo.js";
// import * as geofenceService from "./geofence.service.js";
import * as geofenceLogic from "../domain/geofence.logic.js";
// import * as logic from "../domain/detection.logic.js";
import { DomainError } from "../errors/DomainError.js";
import type {
  GeofenceValidationStatus,
  DetectionMode,
} from "../../generated/prisma/enums.js";

interface MobileScanGps {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude?: number;
  heading?: number;
  speed?: number;
}

interface MobileScan {
  assetId?: string;
  assetCode: string;
  condition?: number;
  scannedAt: string;
  gps?: MobileScanGps;
}

interface CreateDetectionsInput {
  inventoryId: string;
  siteId: string;
  readerId: string;
  mode: DetectionMode;
  scans: MobileScan[];
}

interface DetectionCreatedItem {
  assetCode: string;
  assetId: string;
  geoValidation: {
    status: GeofenceValidationStatus | null;
    distance: number | null;
    message: string | null;
  } | null;
}

interface CreateDetectionsResult {
  created: number;
  skipped: number;
  errors: Array<{ assetCode: string; error: string }>;
  // NOUVEAU: Détails des détections créées avec leur validation GPS
  detections: DetectionCreatedItem[];
  // NOUVEAU: Résumé de la validation géographique
  geoSummary: {
    inside: number;
    outside: number;
    borderline: number;
    unknown: number;
    noGps: number;
  };
}

/**
 * Crée les détections à partir des scans envoyés par le mobile
 */
export async function createDetectionsFromMobile(
  input: CreateDetectionsInput
): Promise<CreateDetectionsResult> {
  const { inventoryId, siteId, readerId, mode, scans } = input;

  // Vérifier que l'inventaire existe et est actif
  const inventory = await prisma.inventory.findUnique({
    where: { id: inventoryId },
    select: { id: true, actualEndDate: true },
  });

  if (!inventory) {
    throw new DomainError("INVENTORY_NOT_FOUND", 404);
  }

  if (inventory.actualEndDate) {
    throw new DomainError("INVENTORY_ALREADY_ENDED", 400);
  }

  // Vérifier que le site existe
  const site = await prisma.site.findUnique({
    where: { id: siteId },
    select: { id: true },
  });

  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }

  // Récupérer le geofence du site (une seule fois pour tous les scans)
  const geofence = await prisma.siteGeofence.findUnique({
    where: { siteId },
  });

  const result: CreateDetectionsResult = {
    created: 0,
    skipped: 0,
    errors: [],
    detections: [],
    geoSummary: {
      inside: 0,
      outside: 0,
      borderline: 0,
      unknown: 0,
      noGps: 0,
    },
  };

  // Récupérer tous les assets par code pour résolution rapide
  const assetCodes = scans.map((s) => s.assetCode.toUpperCase());
  const existingAssets = await prisma.asset.findMany({
    where: {
      code: { in: assetCodes },
    },
    select: { id: true, code: true },
  });

  const assetCodeToId = new Map(
    existingAssets.map((a) => [a.code.toUpperCase(), a.id])
  );

  // Récupérer les détections existantes pour éviter les doublons
  const existingDetections = await prisma.assetsDetection.findMany({
    where: {
      inventoryId,
      siteId,
    },
    select: { assetId: true },
  });

  const existingAssetIds = new Set(existingDetections.map((d) => d.assetId));

  // Préparer les détections à créer
  const detectionsToCreate: Array<{
    inventoryId: string;
    assetId: string;
    siteId: string;
    readerId: string;
    mode: DetectionMode;
    condition: number | null;
    detectedAt: Date;
    // GPS fields
    latitude: number | null;
    longitude: number | null;
    accuracyMeters: number | null;
    altitude: number | null;
    heading: number | null;
    speed: number | null;
    // Geo validation result
    geoValidationStatus: GeofenceValidationStatus | null;
    geoDistanceMeters: number | null;
    // Details for final result
    _assetCode: string;
    _geoMessage: string | null;
  }> = [];

  for (const scan of scans) {
    const normalizedCode = scan.assetCode.toUpperCase();

    // Résoudre l'assetId
    let assetId: string | null = scan.assetId ?? null;

    // Si pas d'assetId fourni ou si c'est un "unknown-*", chercher par code
    if (!assetId || assetId.startsWith("unknown-")) {
      assetId = assetCodeToId.get(normalizedCode) ?? null;
    }

    // Si l'asset n'existe pas dans la DB
    if (!assetId) {
      // Option 1: Créer l'asset automatiquement (si souhaité)
      // Option 2: Logger et skip
      result.errors.push({
        assetCode: scan.assetCode,
        error: "ASSET_NOT_FOUND",
      });
      continue;
    }

    // Vérifier si déjà détecté dans cet inventaire/site
    if (existingAssetIds.has(assetId)) {
      result.skipped++;
      continue;
    }

    // Valider la condition pour le mode BARCODE
    if (mode === "BARCODE") {
      if (
        scan.condition === undefined ||
        scan.condition === null ||
        ![1, 2, 3].includes(scan.condition)
      ) {
        result.errors.push({
          assetCode: scan.assetCode,
          error: "INVALID_CONDITION",
        });
        continue;
      }
    }

    // Valider la position GPS si disponible
    let geoValidation: {
      status: GeofenceValidationStatus | null;
      distanceMeters: number | null;
      message: string | null;
    } = {
      status: null,
      distanceMeters: null,
      message: null,
    };

    if (scan.gps && geofence) {
      // Effectuer la validation géographique
      const validationResult = geofenceLogic.validatePointAgainstGeofence(
        scan.gps.latitude,
        scan.gps.longitude,
        scan.gps.accuracy,
        geofence
      );

      geoValidation = {
        status: validationResult.status as GeofenceValidationStatus,
        distanceMeters: validationResult.distanceMeters,
        message: validationResult.message,
      };

      // Mettre à jour le résumé
      switch (validationResult.status) {
        case "INSIDE":
          result.geoSummary.inside++;
          break;
        case "OUTSIDE":
          result.geoSummary.outside++;
          break;
        case "BORDERLINE":
          result.geoSummary.borderline++;
          break;
        case "UNKNOWN":
          result.geoSummary.unknown++;
          break;
      }
    } else if (!scan.gps) {
      result.geoSummary.noGps++;
    } else if (!geofence) {
      result.geoSummary.unknown++;
    }

    // Ajouter à la liste des détections à créer
    detectionsToCreate.push({
      inventoryId,
      assetId,
      siteId,
      readerId,
      mode: mode as DetectionMode,
      condition: mode === "BARCODE" ? scan.condition! : null,
      detectedAt: scan.scannedAt ? new Date(scan.scannedAt) : new Date(),
      // GPS data
      latitude: scan.gps?.latitude ?? null,
      longitude: scan.gps?.longitude ?? null,
      accuracyMeters: scan.gps?.accuracy ?? null,
      altitude: scan.gps?.altitude ?? null,
      heading: scan.gps?.heading ?? null,
      speed: scan.gps?.speed ?? null,
      // Geo validation
      geoValidationStatus: geoValidation.status,
      geoDistanceMeters: geoValidation.distanceMeters,
      // Metadata for final result
      _assetCode: scan.assetCode,
      _geoMessage: geoValidation.message,
    });

    // Marquer comme existant pour éviter les doublons dans le même batch
    existingAssetIds.add(assetId);
  }

  // Créer toutes les détections en une seule transaction
  if (detectionsToCreate.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.assetsDetection.createMany({
        data: detectionsToCreate.map((d) => ({
          inventoryId: d.inventoryId,
          assetId: d.assetId,
          siteId: d.siteId,
          readerId: d.readerId,
          mode: d.mode,
          condition: d.condition,
          detectedAt: d.detectedAt,
          latitude: d.latitude,
          longitude: d.longitude,
          accuracyMeters: d.accuracyMeters,
          altitude: d.altitude,
          heading: d.heading,
          speed: d.speed,
          geoValidationStatus: d.geoValidationStatus,
          geoDistanceMeters: d.geoDistanceMeters,
        })),
      });
    });

    result.created = detectionsToCreate.length;

    // Construire la liste des détections créées
    result.detections = detectionsToCreate.map((d) => ({
      assetCode: d._assetCode,
      assetId: d.assetId,
      geoValidation: d.geoValidationStatus
        ? {
            status: d.geoValidationStatus,
            distance: d.geoDistanceMeters,
            message: d._geoMessage,
          }
        : null,
    }));
  }

  return result;
}

/**
 * Récupère les détections d'un inventaire pour un site
 */
export async function getDetectionsByInventorySite(
  inventoryId: string,
  siteId: string
) {
  const detections = await repo.findByInventoryAndSite(
    prisma,
    inventoryId,
    siteId
  );

  return detections.map((d) => ({
    id: d.id,
    asset: {
      id: d.asset.id,
      code: d.asset.code,
      name: d.asset.name,
    },
    mode: d.mode,
    condition: d.condition,
    detectedAt: d.detectedAt.toISOString(),
    gps: d.latitude
      ? {
          latitude: d.latitude,
          longitude: d.longitude,
          accuracy: d.accuracyMeters,
          altitude: d.altitude,
          heading: d.heading,
          speed: d.speed,
        }
      : null,
    geoValidation: d.geoValidationStatus
      ? {
          status: d.geoValidationStatus,
          distance: d.geoDistanceMeters,
        }
      : null,
    images: d.images.map((img) => ({
      id: img.id,
      path: img.path,
      filename: img.filename,
    })),
  }));
}

/**
 * Récupère les statistiques de détection pour un inventaire
 */
export async function getInventoryDetectionStats(inventoryId: string) {
  const stats = await prisma.assetsDetection.groupBy({
    by: ["siteId", "mode"],
    where: { inventoryId },
    _count: { id: true },
  });

  const bySite = new Map<
    string,
    { rfid: number; barcode: number; total: number }
  >();

  for (const stat of stats) {
    const current = bySite.get(stat.siteId) || {
      rfid: 0,
      barcode: 0,
      total: 0,
    };

    if (stat.mode === "RFID") {
      current.rfid = stat._count.id;
    } else {
      current.barcode = stat._count.id;
    }
    current.total = current.rfid + current.barcode;

    bySite.set(stat.siteId, current);
  }

  // Récupérer les noms des sites
  const siteIds = Array.from(bySite.keys());
  const sites = await prisma.site.findMany({
    where: { id: { in: siteIds } },
    select: { id: true, code: true, name: true },
  });

  const siteMap = new Map(sites.map((s) => [s.id, s]));

  return Array.from(bySite.entries()).map(([siteId, counts]) => ({
    site: siteMap.get(siteId) || {
      id: siteId,
      code: "Unknown",
      name: "Unknown",
    },
    ...counts,
  }));
}

/**
 * Récupère les statistiques de validation géographique pour un inventaire
 */
export async function getInventoryGeoStats(inventoryId: string) {
  const stats = await prisma.assetsDetection.groupBy({
    by: ["siteId", "geoValidationStatus"],
    where: { inventoryId },
    _count: { id: true },
  });

  const bySite = new Map<
    string,
    {
      inside: number;
      outside: number;
      borderline: number;
      unknown: number;
      noGps: number;
      total: number;
    }
  >();

  for (const stat of stats) {
    const current = bySite.get(stat.siteId) || {
      inside: 0,
      outside: 0,
      borderline: 0,
      unknown: 0,
      noGps: 0,
      total: 0,
    };

    switch (stat.geoValidationStatus) {
      case "INSIDE":
        current.inside = stat._count.id;
        break;
      case "OUTSIDE":
        current.outside = stat._count.id;
        break;
      case "BORDERLINE":
        current.borderline = stat._count.id;
        break;
      case "UNKNOWN":
        current.unknown = stat._count.id;
        break;
      default:
        current.noGps = stat._count.id;
        break;
    }

    current.total =
      current.inside +
      current.outside +
      current.borderline +
      current.unknown +
      current.noGps;

    bySite.set(stat.siteId, current);
  }

  // Récupérer les noms des sites
  const siteIds = Array.from(bySite.keys());
  const sites = await prisma.site.findMany({
    where: { id: { in: siteIds } },
    select: { id: true, code: true, name: true },
  });

  const siteMap = new Map(sites.map((s) => [s.id, s]));

  return Array.from(bySite.entries()).map(([siteId, counts]) => ({
    site: siteMap.get(siteId) || {
      id: siteId,
      code: "Unknown",
      name: "Unknown",
    },
    ...counts,
  }));
}

/**
 * Ajoute une image à une détection
 */
export async function addImageToDetection(
  detectionId: string,
  imageData: {
    path: string;
    filename: string;
    mimeType?: string;
    size?: number;
  }
) {
  const detection = await prisma.assetsDetection.findUnique({
    where: { id: detectionId },
    select: { id: true },
  });

  if (!detection) {
    throw new DomainError("DETECTION_NOT_FOUND", 404);
  }

  return repo.addImage(prisma, {
    detectionId,
    ...imageData,
  });
}
