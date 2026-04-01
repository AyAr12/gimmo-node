import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: {
    code: string;
    type: any;
    startDate: Date;
    plannedEndDate: Date | null;
    createdById: string;
  }
) {
  return prisma.inventory.create({ data });
}

export function createReaderSites(
  prisma: PrismaClient,
  inventoryId: string,
  readerSites: Array<{ readerId: string; siteId: string }>
) {
  return prisma.inventoryReaderSite.createMany({
    data: readerSites.map((rs) => ({
      inventoryId,
      readerId: rs.readerId,
      siteId: rs.siteId,
    })),
  });
}

// NOUVEAU: Créer les associations famille-inventaire
export function createInventoryFamilies(
  prisma: PrismaClient,
  inventoryId: string,
  familyIds: string[]
) {
  return prisma.inventoryFamily.createMany({
    data: familyIds.map((familyId) => ({
      inventoryId,
      familyId,
    })),
  });
}

// NOUVEAU: Supprimer les associations famille-inventaire
export function deleteInventoryFamilies(
  prisma: PrismaClient,
  inventoryId: string
) {
  return prisma.inventoryFamily.deleteMany({
    where: { inventoryId },
  });
}

// NOUVEAU: Récupérer les familles d'un inventaire
export function findInventoryFamilies(
  prisma: PrismaClient,
  inventoryId: string
) {
  return prisma.inventoryFamily.findMany({
    where: { inventoryId },
    include: {
      family: true,
    },
  });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.inventory.findUnique({
    where: { id },
    include: {
      createdBy: true,
      readerSites: {
        include: {
          reader: true,
          site: true,
        },
      },
      // ✅ AJOUTÉ: Include des familles
      families: {
        include: {
          family: true,
        },
      },
    },
  });
}

export function findAll(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.inventory.findMany({
    include: {
      createdBy: true,
      _count: {
        select: { detections: true, readerSites: true, families: true },
      },
    },
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });
}

export function findByIdWithDetails(prisma: PrismaClient, id: string) {
  return prisma.inventory.findUnique({
    where: { id },
    include: {
      createdBy: true,
      readerSites: {
        include: {
          reader: {
            include: {
              location: true,
            },
          },
          site: true,
        },
        orderBy: { id: "asc" },
      },
      // ✅ AJOUTÉ: Include des familles
      families: {
        include: {
          family: true,
        },
      },
      detections: {
        include: {
          asset: true,
          site: true,
          reader: true,
        },
        orderBy: { detectedAt: "desc" },
        take: 500, // garde-fou (sinon inventory énorme)
      },
    },
  });
}

export function updateById(
  prisma: PrismaClient,
  id: string,
  data: {
    code?: string;
    type?: any;
    startDate?: Date;
    plannedEndDate?: Date | null;
    actualEndDate?: Date | null;
  }
) {
  return prisma.inventory.update({
    where: { id },
    data,
  });
}

export function deleteReaderSitesByInventoryId(
  prisma: PrismaClient,
  inventoryId: string
) {
  return prisma.inventoryReaderSite.deleteMany({
    where: { inventoryId },
  });
}

export function deleteById(prisma: PrismaClient, id: string) {
  return prisma.inventory.delete({
    where: { id },
  });
}

// Trouver les inventaires actifs (sans date de fin réelle)
export function findActiveInventories(prisma: PrismaClient) {
  return prisma.inventory.findMany({
    where: {
      actualEndDate: null,
    },
    include: {
      createdBy: true,
      _count: {
        select: { detections: true, readerSites: true, families: true },
      },
    },
    orderBy: { startDate: "desc" },
  });
}
