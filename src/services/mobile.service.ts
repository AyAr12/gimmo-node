import * as repo from "../repositories/mobile.repo.js";
import { toActiveInventoryDTO, toSiteDTO } from "../domain/mobile.logic.js";
import { prisma } from "../lib/prisma.js";

async function assertReaderExists(readerCode: string) {
  const reader = await prisma.reader.findUnique({
    where: { code: readerCode },
    select: { id: true },
  });
  if (!reader) throw new Error("Reader not found");
  return reader;
}

export async function getActiveInventories(readerCode: string) {
  await assertReaderExists(readerCode);

  const inventories = await repo.findActiveInventoriesByReader(
    prisma,
    readerCode
  );
  return inventories.map(toActiveInventoryDTO);
}

export async function getInventorySites(
  readerCode: string,
  inventoryId: string
) {
  await assertReaderExists(readerCode);

  const sites = await repo.findSitesByReaderAndInventory(
    prisma,
    readerCode,
    inventoryId
  );
  return sites.map(toSiteDTO);
}

// Récupérer les sites feuilles avec leurs assets pour un inventaire (legacy)
export async function getInventoryLeafSitesWithAssets(
  readerCode: string,
  inventoryId: string
) {
  await assertReaderExists(readerCode);

  const leafSites = await repo.findLeafSitesWithAssets(
    prisma,
    readerCode,
    inventoryId
  );

  return leafSites.map((site) => ({
    id: site.id,
    code: site.code,
    name: site.name,
    assets: site.assignments.map((a) => a.asset),
    assetsCount: site.assignments.length,
  }));
}

/**
 * Sync complet pour le mobile - NOUVEAU FORMAT
 *
 * Retourne:
 * - assets: Liste de TOUS les assets de la DB (pour validation)
 * - inventories: Liste des inventaires avec leurs sites et expectedAssetIds par site
 */
export async function getMobileSync(readerCode: string) {
  await assertReaderExists(readerCode);

  // 1. Récupérer TOUS les assets de la DB
  const allAssets = await repo.findAllAssets(prisma);

  // 2. Récupérer les inventaires actifs pour ce reader
  const inventories = await repo.findActiveInventoriesByReader(
    prisma,
    readerCode
  );

  // 3. Pour chaque inventaire, récupérer les sites et les expectedAssetIds
  const inventoriesWithSites = await Promise.all(
    inventories.map(async (inv) => {
      // Sites feuilles avec count
      const leafSites = await repo.findLeafSitesWithAssetCount(
        prisma,
        readerCode,
        inv.id
      );

      // Map des assetIds attendus par site
      const expectedAssetIdsBySite = await repo.findExpectedAssetIdsBySite(
        prisma,
        readerCode,
        inv.id
      );

      return {
        id: inv.id,
        code: inv.code,
        type: inv.type,
        startDate: inv.startDate,
        plannedEndDate: inv.plannedEndDate ?? null,
        sites: leafSites.map((site) => ({
          id: site.id,
          code: site.code,
          name: site.name,
          expectedAssetsCount: site.expectedAssetsCount,
          expectedAssetIds: expectedAssetIdsBySite[site.id] || [],
        })),
      };
    })
  );

  return {
    assets: allAssets.map((asset) => ({
      id: asset.id,
      code: asset.code,
      name: asset.name,
      family: asset.family
        ? {
            id: asset.family.id,
            code: asset.family.code,
            name: asset.family.name,
          }
        : null,
    })),
    inventories: inventoriesWithSites,
  };
}
