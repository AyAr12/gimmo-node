import type { PrismaClient } from "../../generated/prisma/client.js";

export async function findActiveInventoriesByReader(
  prisma: PrismaClient,
  readerCode: string
) {
  const now = new Date();

  const inventories = await prisma.inventory.findMany({
    where: {
      actualEndDate: null,
      readerSites: {
        some: {
          reader: { code: readerCode },
        },
      },
    },
    orderBy: { startDate: "desc" },
    select: {
      id: true,
      code: true,
      type: true,
      startDate: true,
      plannedEndDate: true,
      actualEndDate: true,
      readerSites: {
        where: { reader: { code: readerCode } },
        select: {
          id: true,
          siteId: true,
          site: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      },
    },
  });

  // Filtrer ceux dont la startDate est dans le passé ou aujourd'hui
  const filtered = inventories.filter((inv) => {
    const startDateOnly = new Date(inv.startDate);
    startDateOnly.setHours(0, 0, 0, 0);

    const nowDateOnly = new Date(now);
    nowDateOnly.setHours(0, 0, 0, 0);

    return startDateOnly <= nowDateOnly;
  });

  console.log(
    `📦 Found ${inventories.length} inventories, ${filtered.length} active`
  );

  return filtered;
}

/**
 * Récupère tous les sites feuilles (sans enfants) pour un site donné
 * Si le site n'a pas d'enfants, retourne le site lui-même
 */
export async function getLeafSiteIds(
  prisma: PrismaClient,
  siteId: string
): Promise<string[]> {
  // Vérifier si le site a des enfants
  const children = await prisma.site.findMany({
    where: { parentId: siteId },
    select: { id: true },
  });

  // Si pas d'enfants, c'est une feuille
  if (children.length === 0) {
    return [siteId];
  }

  // Sinon, récursivement chercher les feuilles dans les enfants
  const leafIds: string[] = [];
  for (const child of children) {
    const childLeaves = await getLeafSiteIds(prisma, child.id);
    leafIds.push(...childLeaves);
  }

  return leafIds;
}

/**
 * Récupère les sites feuilles avec le nombre d'assets attendus par site
 * (sans inclure les assets eux-mêmes - ils sont envoyés séparément)
 */
export async function findLeafSitesWithAssetCount(
  prisma: PrismaClient,
  readerCode: string,
  inventoryId: string
) {
  // 1. Récupérer les sites assignés au reader pour cet inventaire
  const assignments = await prisma.inventoryReaderSite.findMany({
    where: {
      inventoryId,
      reader: { code: readerCode },
    },
    select: {
      siteId: true,
    },
  });

  const assignedSiteIds = assignments.map((a) => a.siteId);

  // 2. Pour chaque site assigné, récupérer ses sites feuilles
  const allLeafSiteIds = new Set<string>();
  for (const siteId of assignedSiteIds) {
    const leafIds = await getLeafSiteIds(prisma, siteId);
    leafIds.forEach((id) => allLeafSiteIds.add(id));
  }

  // 3. Récupérer les détails des sites feuilles avec le COUNT des assets
  const leafSites = await prisma.site.findMany({
    where: {
      id: { in: Array.from(allLeafSiteIds) },
    },
    select: {
      id: true,
      code: true,
      name: true,
      _count: {
        select: {
          assignments: {
            where: {
              endDate: null, // Seulement les assignments actifs
            },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return leafSites.map((site) => ({
    id: site.id,
    code: site.code,
    name: site.name,
    expectedAssetsCount: site._count.assignments,
  }));
}

/**
 * Récupère les IDs des assets attendus par site (pour la map expectedAssetIds)
 */
export async function findExpectedAssetIdsBySite(
  prisma: PrismaClient,
  readerCode: string,
  inventoryId: string
): Promise<Record<string, string[]>> {
  // 1. Récupérer les sites assignés au reader pour cet inventaire
  const assignments = await prisma.inventoryReaderSite.findMany({
    where: {
      inventoryId,
      reader: { code: readerCode },
    },
    select: {
      siteId: true,
    },
  });

  const assignedSiteIds = assignments.map((a) => a.siteId);

  // 2. Pour chaque site assigné, récupérer ses sites feuilles
  const allLeafSiteIds = new Set<string>();
  for (const siteId of assignedSiteIds) {
    const leafIds = await getLeafSiteIds(prisma, siteId);
    leafIds.forEach((id) => allLeafSiteIds.add(id));
  }

  // 3. Récupérer les assignments actifs pour ces sites
  const activeAssignments = await prisma.assignment.findMany({
    where: {
      siteId: { in: Array.from(allLeafSiteIds) },
      endDate: null,
    },
    select: {
      siteId: true,
      assetId: true,
    },
  });

  // 4. Grouper par site
  const result: Record<string, string[]> = {};
  for (const assignment of activeAssignments) {
    if (!result[assignment.siteId]) {
      result[assignment.siteId] = [];
    }
    result[assignment.siteId].push(assignment.assetId);
  }

  return result;
}

/**
 * Récupère TOUS les assets de la base de données
 * Pour validation côté mobile
 */
export async function findAllAssets(prisma: PrismaClient) {
  return prisma.asset.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      family: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
    orderBy: { code: "asc" },
  });
}

// ========== Legacy - pour compatibilité ==========

export async function findLeafSitesWithAssets(
  prisma: PrismaClient,
  readerCode: string,
  inventoryId: string
) {
  const assignments = await prisma.inventoryReaderSite.findMany({
    where: {
      inventoryId,
      reader: { code: readerCode },
    },
    select: {
      siteId: true,
    },
  });

  const assignedSiteIds = assignments.map((a) => a.siteId);

  const allLeafSiteIds = new Set<string>();
  for (const siteId of assignedSiteIds) {
    const leafIds = await getLeafSiteIds(prisma, siteId);
    leafIds.forEach((id) => allLeafSiteIds.add(id));
  }

  const leafSites = await prisma.site.findMany({
    where: {
      id: { in: Array.from(allLeafSiteIds) },
    },
    select: {
      id: true,
      code: true,
      name: true,
      assignments: {
        where: {
          endDate: null,
        },
        select: {
          asset: {
            select: {
              id: true,
              code: true,
              name: true,
              family: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return leafSites;
}

export async function findSitesByReaderAndInventory(
  prisma: PrismaClient,
  readerCode: string,
  inventoryId: string
) {
  const rows = await prisma.inventoryReaderSite.findMany({
    where: { inventoryId, reader: { code: readerCode } },
    include: {
      site: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ site: { name: "asc" } }],
  });

  return rows.map((r) => r.site);
}