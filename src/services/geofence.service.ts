// services/geofence.service.ts

import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as logic from "../domain/geofence.logic.js";
import { GeofenceType } from "../../generated/prisma/client.js";

// RE-EXPORT la fonction de validation depuis logic pour usage externe
export { validatePointAgainstGeofence } from "../domain/geofence.logic.js";
export type { GeofenceValidationResult } from "../domain/geofence.logic.js";

interface CreateGeofenceInput {
  siteId: string;
  type: "CIRCLE" | "POLYGON";
  geometry: object; // GeoJSON
  radiusMeters?: number;
  toleranceMeters?: number;
  minAccuracyMeters?: number;
  isEnabled?: boolean;
}

export async function createOrUpdateGeofence(input: CreateGeofenceInput) {
  // Validation
  if (!input.siteId || !input.type || !input.geometry) {
    throw new DomainError("INVALID_GEOFENCE_DATA");
  }

  if (input.type === "CIRCLE" && !input.radiusMeters) {
    throw new DomainError("CIRCLE_REQUIRES_RADIUS");
  }

  // Vérifier que le site existe
  const site = await prisma.site.findUnique({ where: { id: input.siteId } });
  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }

  // Valider le GeoJSON
  validateGeoJson(input.type, input.geometry);

  // Upsert le geofence
  const data = {
    type: input.type as GeofenceType,
    geometry: JSON.stringify(input.geometry),
    radiusMeters: input.type === "CIRCLE" ? input.radiusMeters : null,
    toleranceMeters: input.toleranceMeters ?? 10,
    minAccuracyMeters: input.minAccuracyMeters ?? 50,
    isEnabled: input.isEnabled ?? true,
  };

  const geofence = await prisma.siteGeofence.upsert({
    where: { siteId: input.siteId },
    create: { siteId: input.siteId, ...data },
    update: data,
  });

  return formatGeofenceResponse(geofence);
}

export async function getGeofenceBySite(siteId: string) {
  const geofence = await prisma.siteGeofence.findUnique({
    where: { siteId },
    include: { site: true },
  });

  if (!geofence) return null;

  return formatGeofenceResponse(geofence);
}

export async function deleteGeofence(siteId: string) {
  const existing = await prisma.siteGeofence.findUnique({
    where: { siteId },
  });

  if (!existing) {
    throw new DomainError("GEOFENCE_NOT_FOUND", 404);
  }

  await prisma.siteGeofence.delete({ where: { siteId } });
  return { success: true };
}

/**
 * Valide un scan et retourne le résultat
 */
export async function validateScanLocation(
  siteId: string,
  latitude: number,
  longitude: number,
  accuracyMeters: number | null
): Promise<logic.GeofenceValidationResult> {
  const geofence = await prisma.siteGeofence.findUnique({
    where: { siteId },
  });

  if (!geofence) {
    return {
      status: "UNKNOWN",
      distanceMeters: null,
      message: "No geofence configured for this site",
    };
  }

  return logic.validatePointAgainstGeofence(
    latitude,
    longitude,
    accuracyMeters,
    geofence
  );
}

function validateGeoJson(type: string, geometry: any) {
  if (type === "CIRCLE") {
    if (geometry.type !== "Point" || !Array.isArray(geometry.coordinates)) {
      throw new DomainError("INVALID_GEOJSON_POINT");
    }
    if (geometry.coordinates.length !== 2) {
      throw new DomainError("INVALID_GEOJSON_COORDINATES");
    }
  } else if (type === "POLYGON") {
    if (geometry.type !== "Polygon" || !Array.isArray(geometry.coordinates)) {
      throw new DomainError("INVALID_GEOJSON_POLYGON");
    }
    const ring = geometry.coordinates[0];
    if (!Array.isArray(ring) || ring.length < 4) {
      throw new DomainError("POLYGON_REQUIRES_AT_LEAST_3_POINTS");
    }
    // Vérifier fermeture
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      throw new DomainError("POLYGON_NOT_CLOSED");
    }
  }
}

function formatGeofenceResponse(geofence: any) {
  return {
    id: geofence.id,
    siteId: geofence.siteId,
    type: geofence.type,
    geometry: JSON.parse(geofence.geometry),
    radiusMeters: geofence.radiusMeters,
    toleranceMeters: geofence.toleranceMeters,
    minAccuracyMeters: geofence.minAccuracyMeters,
    isEnabled: geofence.isEnabled,
    createdAt: geofence.createdAt.toISOString(),
    updatedAt: geofence.updatedAt.toISOString(),
  };
}