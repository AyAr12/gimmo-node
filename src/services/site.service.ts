import * as logic from "../domain/site.logic.js";
import * as repo from "../repositories/site.repo.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";
import type { GeofenceType } from "../../generated/prisma/enums.js";

// Types for geofence input
interface GeofenceInput {
  type: "CIRCLE" | "POLYGON";
  geometry: {
    type: "Point" | "Polygon";
    coordinates: number[] | number[][][];
  };
  radiusMeters?: number | null;
  toleranceMeters?: number;
  minAccuracyMeters?: number;
  isEnabled?: boolean;
}

interface CreateSiteInput {
  name: string;
  code: string;
  parentId: string | null;
  geofence?: GeofenceInput;
}

export async function createSite(input: CreateSiteInput) {
  if (!input.name || !input.code) {
    throw new DomainError("INVALID_SITE_DATA");
  }

  return prisma.$transaction(async (tx) => {
    if (input.parentId) {
      const parent = await repo.findById(tx, input.parentId);
      if (!parent) {
        throw new DomainError("PARENT_SITE_NOT_FOUND");
      }

      await logic.ensureNoCycle(
        (siteId) => repo.findParentId(tx, siteId),
        input.parentId
      );
    }

    // Create site
    const site = await repo.create(tx, {
      name: input.name,
      code: input.code,
      parentId: input.parentId,
    });

    // Create geofence if provided
    if (input.geofence?.geometry) {
      // Validate geofence
      if (input.geofence.type === "CIRCLE" && !input.geofence.radiusMeters) {
        throw new DomainError("CIRCLE_REQUIRES_RADIUS");
      }

      validateGeoJson(input.geofence.type, input.geofence.geometry);

      await tx.siteGeofence.create({
        data: {
          siteId: site.id,
          type: input.geofence.type as GeofenceType,
          geometry: JSON.stringify(input.geofence.geometry),
          radiusMeters:
            input.geofence.type === "CIRCLE"
              ? input.geofence.radiusMeters
              : null,
          toleranceMeters: input.geofence.toleranceMeters ?? 10,
          minAccuracyMeters: input.geofence.minAccuracyMeters ?? 50,
          isEnabled: input.geofence.isEnabled ?? true,
        },
      });
    }

    return site;
  });
}

export async function listSites() {
  const sites = await repo.findAll(prisma);

  // Get geofences for all sites
  const siteIds = sites.map((s) => s.id);
  const geofences = await prisma.siteGeofence.findMany({
    where: { siteId: { in: siteIds } },
    select: {
      siteId: true,
      type: true,
      isEnabled: true,
      radiusMeters: true,
    },
  });

  const geofenceMap = new Map(geofences.map((g) => [g.siteId, g]));

  return sites.map((s) => {
    const geofence = geofenceMap.get(s.id);
    return {
      id: s.id,
      name: s.name,
      code: s.code,
      parentId: s.parentId,
      activeAssignmentsCount: s._count.assignments,
      childrenCount: s._count.children,
      hasChildren: s._count.children > 0,
      // Geofence info
      hasGeofence: !!geofence,
      geofenceType: geofence?.type ?? null,
      geofenceEnabled: geofence?.isEnabled ?? false,
    };
  });
}

export async function getSiteById(id: string) {
  const site = await repo.findById(prisma, id);
  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }
  return site;
}

export async function getSiteWithGeofence(id: string) {
  const site = await prisma.site.findUnique({
    where: { id },
    include: {
      parent: true,
      children: true,
      geofence: true,
    },
  });

  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }

  return {
    id: site.id,
    name: site.name,
    code: site.code,
    parentId: site.parentId,
    parent: site.parent
      ? {
          id: site.parent.id,
          code: site.parent.code,
          name: site.parent.name,
        }
      : null,
    children: site.children.map((c) => ({
      id: c.id,
      code: c.code,
      name: c.name,
    })),
    geofence: site.geofence
      ? {
          id: site.geofence.id,
          type: site.geofence.type,
          geometry: JSON.parse(site.geofence.geometry),
          radiusMeters: site.geofence.radiusMeters,
          toleranceMeters: site.geofence.toleranceMeters,
          minAccuracyMeters: site.geofence.minAccuracyMeters,
          isEnabled: site.geofence.isEnabled,
          createdAt: site.geofence.createdAt.toISOString(),
          updatedAt: site.geofence.updatedAt.toISOString(),
        }
      : null,
    createdAt: site.createdAt.toISOString(),
  };
}

export async function updateSiteGeofence(
  siteId: string,
  geofence: GeofenceInput | null
) {
  // Verify site exists
  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }

  // If geofence is null, delete existing
  if (!geofence || !geofence.geometry) {
    await prisma.siteGeofence.deleteMany({ where: { siteId } });
    return { success: true, message: "Geofence removed" };
  }

  // Validate
  if (geofence.type === "CIRCLE" && !geofence.radiusMeters) {
    throw new DomainError("CIRCLE_REQUIRES_RADIUS");
  }

  validateGeoJson(geofence.type, geofence.geometry);

  // Upsert geofence
  const result = await prisma.siteGeofence.upsert({
    where: { siteId },
    create: {
      siteId,
      type: geofence.type as GeofenceType,
      geometry: JSON.stringify(geofence.geometry),
      radiusMeters: geofence.type === "CIRCLE" ? geofence.radiusMeters : null,
      toleranceMeters: geofence.toleranceMeters ?? 10,
      minAccuracyMeters: geofence.minAccuracyMeters ?? 50,
      isEnabled: geofence.isEnabled ?? true,
    },
    update: {
      type: geofence.type as GeofenceType,
      geometry: JSON.stringify(geofence.geometry),
      radiusMeters: geofence.type === "CIRCLE" ? geofence.radiusMeters : null,
      toleranceMeters: geofence.toleranceMeters ?? 10,
      minAccuracyMeters: geofence.minAccuracyMeters ?? 50,
      isEnabled: geofence.isEnabled ?? true,
    },
  });

  return {
    id: result.id,
    siteId: result.siteId,
    type: result.type,
    geometry: JSON.parse(result.geometry),
    radiusMeters: result.radiusMeters,
    toleranceMeters: result.toleranceMeters,
    minAccuracyMeters: result.minAccuracyMeters,
    isEnabled: result.isEnabled,
    createdAt: result.createdAt.toISOString(),
    updatedAt: result.updatedAt.toISOString(),
  };
}

export async function deleteSiteGeofence(siteId: string) {
  const site = await prisma.site.findUnique({ where: { id: siteId } });
  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }

  const deleted = await prisma.siteGeofence.deleteMany({ where: { siteId } });

  return {
    success: deleted.count > 0,
    message: deleted.count > 0 ? "Geofence deleted" : "No geofence found",
  };
}

// Helper function to validate GeoJSON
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
    // Check if polygon is closed
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      throw new DomainError("POLYGON_NOT_CLOSED");
    }
  }
}
