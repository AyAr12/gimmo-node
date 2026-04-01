// src/services/inventoryAnalytics.service.ts
import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";

/**
 * Service d'analytics détaillé pour un inventaire
 * Fournit toutes les métriques et comparaisons théorie vs réalité
 */

export interface InventoryAnalyticsDTO {
  // Infos de base
  inventory: {
    id: string;
    code: string;
    type: string;
    startDate: string;
    plannedEndDate: string | null;
    actualEndDate: string | null;
    createdBy: { id: string; name: string; email: string };
    createdAt: string;
    status: "PLANNED" | "IN_PROGRESS" | "COMPLETED";
    daysElapsed: number;
    daysRemaining: number | null;
  };

  // KPIs globaux
  summary: {
    totalExpectedAssets: number;
    totalDetectedAssets: number;
    totalDetections: number;
    coveragePercent: number;
    sitesCount: number;
    sitesCompleted: number;
    sitesInProgress: number;
    readersCount: number;
    activeReadersCount: number;
    lastActivityAt: string | null;
  };

  // Anomalies
  anomalies: {
    missingAssets: Array<{
      id: string;
      code: string;
      name: string | null;
      expectedSite: { id: string; code: string; name: string };
      family: { id: string; code: string; name: string } | null;
    }>;
    unexpectedAssets: Array<{
      id: string;
      code: string;
      name: string | null;
      detectedSite: { id: string; code: string; name: string };
      family: { id: string; code: string; name: string } | null;
      detectedAt: string;
    }>;
    movedAssets: Array<{
      id: string;
      code: string;
      name: string | null;
      expectedSite: { id: string; code: string; name: string };
      detectedSite: { id: string; code: string; name: string };
      family: { id: string; code: string; name: string } | null;
      detectedAt: string;
    }>;
    multipleDetections: Array<{
      asset: { id: string; code: string; name: string | null };
      detections: Array<{
        site: { id: string; code: string; name: string };
        detectedAt: string;
        reader: { id: string; code: string; name: string } | null;
      }>;
    }>;
  };

  // Détails par site
  siteDetails: Array<{
    site: { id: string; code: string; name: string };
    parentSite: { id: string; code: string; name: string } | null;
    expectedCount: number;
    detectedCount: number;
    missingCount: number;
    unexpectedCount: number;
    coveragePercent: number;
    lastActivityAt: string | null;
    readers: Array<{
      id: string;
      code: string;
      name: string;
      detectionsCount: number;
      lastActivityAt: string | null;
    }>;
  }>;

  // Détails par reader
  readerDetails: Array<{
    reader: {
      id: string;
      code: string;
      name: string;
      location: { id: string; code: string; name: string };
    };
    assignedSites: Array<{ id: string; code: string; name: string }>;
    totalDetections: number;
    uniqueAssetsDetected: number;
    lastActivityAt: string | null;
    activityByHour: Array<{ hour: number; count: number }>;
  }>;

  // Timeline d'activité
  activityTimeline: Array<{
    date: string;
    detectionsCount: number;
    uniqueAssets: number;
    activeSites: number;
    activeReaders: number;
  }>;

  // Distribution par famille
  familyDistribution: Array<{
    family: { id: string; code: string; name: string };
    expectedCount: number;
    detectedCount: number;
    coveragePercent: number;
  }>;
}

function getInventoryStatus(inv: {
  startDate: Date;
  actualEndDate: Date | null;
}): "PLANNED" | "IN_PROGRESS" | "COMPLETED" {
  if (inv.actualEndDate) return "COMPLETED";
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const start = new Date(inv.startDate);
  start.setHours(0, 0, 0, 0);
  return start > now ? "PLANNED" : "IN_PROGRESS";
}

function daysBetween(d1: Date, d2: Date): number {
  const diff = d2.getTime() - d1.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export async function getInventoryAnalytics(
  inventoryId: string
): Promise<InventoryAnalyticsDTO> {
  // 1. Récupérer l'inventaire avec toutes les relations
  const inventory = await prisma.inventory.findUnique({
    where: { id: inventoryId },
    include: {
      createdBy: true,
      readerSites: {
        include: {
          reader: { include: { location: true } },
          site: { include: { parent: true } },
        },
      },
      detections: {
        include: {
          asset: { include: { family: true } },
          site: { include: { parent: true } },
          reader: true,
        },
        orderBy: { detectedAt: "desc" },
      },
    },
  });

  if (!inventory) {
    throw new DomainError("INVENTORY_NOT_FOUND", 404);
  }

  // 2. Récupérer tous les sites feuilles impliqués
  const assignedSiteIds = [
    ...new Set(inventory.readerSites.map((rs) => rs.siteId)),
  ];

  // Récupérer les sites feuilles (récursif)
  async function getLeafSiteIds(siteId: string): Promise<string[]> {
    const children = await prisma.site.findMany({
      where: { parentId: siteId },
      select: { id: true },
    });
    if (children.length === 0) return [siteId];
    const results: string[] = [];
    for (const child of children) {
      results.push(...(await getLeafSiteIds(child.id)));
    }
    return results;
  }

  const allLeafSiteIds: string[] = [];
  for (const siteId of assignedSiteIds) {
    allLeafSiteIds.push(...(await getLeafSiteIds(siteId)));
  }
  const uniqueLeafSiteIds = [...new Set(allLeafSiteIds)];

  // 3. Récupérer les assignments actifs (assets attendus) pour ces sites
  const activeAssignments = await prisma.assignment.findMany({
    where: {
      siteId: { in: uniqueLeafSiteIds },
      endDate: null,
    },
    include: {
      asset: { include: { family: true } },
      site: { include: { parent: true } },
    },
  });

  // 4. Construire les maps pour analyse
  const expectedAssetsBySite = new Map<
    string,
    Array<{
      id: string;
      code: string;
      name: string | null;
      family: { id: string; code: string; name: string } | null;
    }>
  >();

  for (const assignment of activeAssignments) {
    const siteId = assignment.siteId;
    if (!expectedAssetsBySite.has(siteId)) {
      expectedAssetsBySite.set(siteId, []);
    }
    expectedAssetsBySite.get(siteId)!.push({
      id: assignment.asset.id,
      code: assignment.asset.code,
      name: assignment.asset.name,
      family: assignment.asset.family
        ? {
            id: assignment.asset.family.id,
            code: assignment.asset.family.code,
            name: assignment.asset.family.name,
          }
        : null,
    });
  }

  const detectionsBySite = new Map<string, typeof inventory.detections>();
  const detectionsByAsset = new Map<string, typeof inventory.detections>();
  const detectionsByReader = new Map<string, typeof inventory.detections>();

  for (const detection of inventory.detections) {
    // By site
    if (!detectionsBySite.has(detection.siteId)) {
      detectionsBySite.set(detection.siteId, []);
    }
    detectionsBySite.get(detection.siteId)!.push(detection);

    // By asset
    if (!detectionsByAsset.has(detection.assetId)) {
      detectionsByAsset.set(detection.assetId, []);
    }
    detectionsByAsset.get(detection.assetId)!.push(detection);

    // By reader
    if (detection.readerId) {
      if (!detectionsByReader.has(detection.readerId)) {
        detectionsByReader.set(detection.readerId, []);
      }
      detectionsByReader.get(detection.readerId)!.push(detection);
    }
  }

  // 5. Calculer les anomalies
  const allExpectedAssetIds = new Set(
    activeAssignments.map((a) => a.asset.id)
  );
  const allDetectedAssetIds = new Set(
    inventory.detections.map((d) => d.assetId)
  );

  // Assets manquants (attendus mais pas détectés)
  const missingAssets: InventoryAnalyticsDTO["anomalies"]["missingAssets"] = [];
  for (const assignment of activeAssignments) {
    if (!allDetectedAssetIds.has(assignment.asset.id)) {
      missingAssets.push({
        id: assignment.asset.id,
        code: assignment.asset.code,
        name: assignment.asset.name,
        expectedSite: {
          id: assignment.site.id,
          code: assignment.site.code,
          name: assignment.site.name,
        },
        family: assignment.asset.family
          ? {
              id: assignment.asset.family.id,
              code: assignment.asset.family.code,
              name: assignment.asset.family.name,
            }
          : null,
      });
    }
  }

  // Assets inattendus (détectés mais pas attendus sur aucun site)
  const unexpectedAssets: InventoryAnalyticsDTO["anomalies"]["unexpectedAssets"] =
    [];

  // Assets déplacés (détectés sur un site différent de l'attendu)
  const movedAssets: InventoryAnalyticsDTO["anomalies"]["movedAssets"] = [];

  // Map asset -> expected site
  const expectedSiteByAsset = new Map<string, typeof activeAssignments[0]>();
  for (const assignment of activeAssignments) {
    expectedSiteByAsset.set(assignment.asset.id, assignment);
  }

  const processedAssets = new Set<string>();
  for (const detection of inventory.detections) {
    if (processedAssets.has(detection.assetId)) continue;
    processedAssets.add(detection.assetId);

    const expectedAssignment = expectedSiteByAsset.get(detection.assetId);

    if (!expectedAssignment) {
      // Asset inattendu
      unexpectedAssets.push({
        id: detection.asset.id,
        code: detection.asset.code,
        name: detection.asset.name,
        detectedSite: {
          id: detection.site.id,
          code: detection.site.code,
          name: detection.site.name,
        },
        family: detection.asset.family
          ? {
              id: detection.asset.family.id,
              code: detection.asset.family.code,
              name: detection.asset.family.name,
            }
          : null,
        detectedAt: detection.detectedAt.toISOString(),
      });
    } else if (expectedAssignment.siteId !== detection.siteId) {
      // Asset déplacé
      movedAssets.push({
        id: detection.asset.id,
        code: detection.asset.code,
        name: detection.asset.name,
        expectedSite: {
          id: expectedAssignment.site.id,
          code: expectedAssignment.site.code,
          name: expectedAssignment.site.name,
        },
        detectedSite: {
          id: detection.site.id,
          code: detection.site.code,
          name: detection.site.name,
        },
        family: detection.asset.family
          ? {
              id: detection.asset.family.id,
              code: detection.asset.family.code,
              name: detection.asset.family.name,
            }
          : null,
        detectedAt: detection.detectedAt.toISOString(),
      });
    }
  }

  // Assets avec détections multiples
  const multipleDetections: InventoryAnalyticsDTO["anomalies"]["multipleDetections"] =
    [];
  for (const [assetId, detections] of detectionsByAsset) {
    if (detections.length > 1) {
      const asset = detections[0].asset;
      multipleDetections.push({
        asset: {
          id: asset.id,
          code: asset.code,
          name: asset.name,
        },
        detections: detections.map((d) => ({
          site: {
            id: d.site.id,
            code: d.site.code,
            name: d.site.name,
          },
          detectedAt: d.detectedAt.toISOString(),
          reader: d.reader
            ? {
                id: d.reader.id,
                code: d.reader.code,
                name: d.reader.name,
              }
            : null,
        })),
      });
    }
  }

  // 6. Détails par site
  const sites = await prisma.site.findMany({
    where: { id: { in: uniqueLeafSiteIds } },
    include: { parent: true },
  });

  const siteDetails: InventoryAnalyticsDTO["siteDetails"] = sites.map(
    (site) => {
      const expected = expectedAssetsBySite.get(site.id) ?? [];
      const detected = detectionsBySite.get(site.id) ?? [];
      const detectedAssetIds = new Set(detected.map((d) => d.assetId));
      const expectedAssetIds = new Set(expected.map((a) => a.id));

      const missing = expected.filter((a) => !detectedAssetIds.has(a.id));
      const unexpected = detected.filter(
        (d) => !expectedAssetIds.has(d.assetId)
      );

      // Readers qui ont détecté sur ce site
      const readersOnSite = new Map<
        string,
        { reader: typeof detected[0]["reader"]; count: number; lastAt: Date }
      >();
      for (const d of detected) {
        if (d.reader) {
          const existing = readersOnSite.get(d.reader.id);
          if (!existing) {
            readersOnSite.set(d.reader.id, {
              reader: d.reader,
              count: 1,
              lastAt: d.detectedAt,
            });
          } else {
            existing.count++;
            if (d.detectedAt > existing.lastAt) {
              existing.lastAt = d.detectedAt;
            }
          }
        }
      }

      return {
        site: {
          id: site.id,
          code: site.code,
          name: site.name,
        },
        parentSite: site.parent
          ? {
              id: site.parent.id,
              code: site.parent.code,
              name: site.parent.name,
            }
          : null,
        expectedCount: expected.length,
        detectedCount: detectedAssetIds.size,
        missingCount: missing.length,
        unexpectedCount: unexpected.length,
        coveragePercent:
          expected.length > 0
            ? Math.round((detectedAssetIds.size / expected.length) * 100)
            : 0,
        lastActivityAt:
          detected.length > 0 ? detected[0].detectedAt.toISOString() : null,
        readers: Array.from(readersOnSite.values()).map((r) => ({
          id: r.reader!.id,
          code: r.reader!.code,
          name: r.reader!.name,
          detectionsCount: r.count,
          lastActivityAt: r.lastAt.toISOString(),
        })),
      };
    }
  );

  // 7. Détails par reader
  const readers = inventory.readerSites.map((rs) => rs.reader);
  const uniqueReaders = [...new Map(readers.map((r) => [r.id, r])).values()];

  const readerDetails: InventoryAnalyticsDTO["readerDetails"] =
    uniqueReaders.map((reader) => {
      const detections = detectionsByReader.get(reader.id) ?? [];
      const uniqueAssets = new Set(detections.map((d) => d.assetId));

      // Sites assignés à ce reader
      const assignedSites = inventory.readerSites
        .filter((rs) => rs.readerId === reader.id)
        .map((rs) => ({
          id: rs.site.id,
          code: rs.site.code,
          name: rs.site.name,
        }));

      // Activité par heure
      const activityByHour = new Array(24).fill(0);
      for (const d of detections) {
        const hour = d.detectedAt.getHours();
        activityByHour[hour]++;
      }

      return {
        reader: {
          id: reader.id,
          code: reader.code,
          name: reader.name,
          location: {
            id: reader.location.id,
            code: reader.location.code,
            name: reader.location.name,
          },
        },
        assignedSites,
        totalDetections: detections.length,
        uniqueAssetsDetected: uniqueAssets.size,
        lastActivityAt:
          detections.length > 0 ? detections[0].detectedAt.toISOString() : null,
        activityByHour: activityByHour.map((count, hour) => ({ hour, count })),
      };
    });

  // 8. Timeline d'activité (par jour)
  const activityByDay = new Map<
    string,
    {
      count: number;
      assets: Set<string>;
      sites: Set<string>;
      readers: Set<string>;
    }
  >();
  for (const d of inventory.detections) {
    const dateKey = d.detectedAt.toISOString().split("T")[0];
    if (!activityByDay.has(dateKey)) {
      activityByDay.set(dateKey, {
        count: 0,
        assets: new Set(),
        sites: new Set(),
        readers: new Set(),
      });
    }
    const day = activityByDay.get(dateKey)!;
    day.count++;
    day.assets.add(d.assetId);
    day.sites.add(d.siteId);
    if (d.readerId) day.readers.add(d.readerId);
  }

  const activityTimeline = Array.from(activityByDay.entries())
    .map(([date, data]) => ({
      date,
      detectionsCount: data.count,
      uniqueAssets: data.assets.size,
      activeSites: data.sites.size,
      activeReaders: data.readers.size,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // 9. Distribution par famille
  const familyStats = new Map<
    string,
    {
      family: { id: string; code: string; name: string };
      expected: Set<string>;
      detected: Set<string>;
    }
  >();

  for (const assignment of activeAssignments) {
    if (assignment.asset.family) {
      const fam = assignment.asset.family;
      if (!familyStats.has(fam.id)) {
        familyStats.set(fam.id, {
          family: { id: fam.id, code: fam.code, name: fam.name },
          expected: new Set(),
          detected: new Set(),
        });
      }
      familyStats.get(fam.id)!.expected.add(assignment.asset.id);
    }
  }

  for (const detection of inventory.detections) {
    if (detection.asset.family) {
      const fam = detection.asset.family;
      if (!familyStats.has(fam.id)) {
        familyStats.set(fam.id, {
          family: { id: fam.id, code: fam.code, name: fam.name },
          expected: new Set(),
          detected: new Set(),
        });
      }
      familyStats.get(fam.id)!.detected.add(detection.asset.id);
    }
  }

  const familyDistribution = Array.from(familyStats.values()).map((stats) => ({
    family: stats.family,
    expectedCount: stats.expected.size,
    detectedCount: stats.detected.size,
    coveragePercent:
      stats.expected.size > 0
        ? Math.round((stats.detected.size / stats.expected.size) * 100)
        : 0,
  }));

  // 10. Calculer les KPIs globaux
  const now = new Date();
  const status = getInventoryStatus(inventory);
  const daysElapsed = daysBetween(inventory.startDate, now);
  const daysRemaining = inventory.plannedEndDate
    ? Math.max(0, daysBetween(now, inventory.plannedEndDate))
    : null;

  const sitesWithDetections = new Set(
    inventory.detections.map((d) => d.siteId)
  );
  const readersWithDetections = new Set(
    inventory.detections.filter((d) => d.readerId).map((d) => d.readerId!)
  );

  const summary: InventoryAnalyticsDTO["summary"] = {
    totalExpectedAssets: allExpectedAssetIds.size,
    totalDetectedAssets: allDetectedAssetIds.size,
    totalDetections: inventory.detections.length,
    coveragePercent:
      allExpectedAssetIds.size > 0
        ? Math.round((allDetectedAssetIds.size / allExpectedAssetIds.size) * 100)
        : 0,
    sitesCount: uniqueLeafSiteIds.length,
    sitesCompleted: siteDetails.filter((s) => s.coveragePercent >= 100).length,
    sitesInProgress: siteDetails.filter(
      (s) => s.coveragePercent > 0 && s.coveragePercent < 100
    ).length,
    readersCount: uniqueReaders.length,
    activeReadersCount: readersWithDetections.size,
    lastActivityAt:
      inventory.detections.length > 0
        ? inventory.detections[0].detectedAt.toISOString()
        : null,
  };

  return {
    inventory: {
      id: inventory.id,
      code: inventory.code,
      type: inventory.type,
      startDate: inventory.startDate.toISOString().split("T")[0],
      plannedEndDate: inventory.plannedEndDate
        ? inventory.plannedEndDate.toISOString().split("T")[0]
        : null,
      actualEndDate: inventory.actualEndDate
        ? inventory.actualEndDate.toISOString().split("T")[0]
        : null,
      createdBy: {
        id: inventory.createdBy.id,
        name: inventory.createdBy.name,
        email: inventory.createdBy.email,
      },
      createdAt: inventory.createdAt.toISOString(),
      status,
      daysElapsed,
      daysRemaining,
    },
    summary,
    anomalies: {
      missingAssets,
      unexpectedAssets,
      movedAssets,
      multipleDetections,
    },
    siteDetails: siteDetails.sort((a, b) =>
      a.site.name.localeCompare(b.site.name)
    ),
    readerDetails,
    activityTimeline,
    familyDistribution: familyDistribution.sort(
      (a, b) => b.expectedCount - a.expectedCount
    ),
  };
}