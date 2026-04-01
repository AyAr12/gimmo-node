// src/repositories/inventoryArchive.repo.ts
import { PrismaClient } from "../../generated/prisma/client.js";

/**
 * Archive un inventaire
 */
export function archiveById(
  prisma: PrismaClient,
  id: string,
  reason?: string
) {
  return prisma.inventory.update({
    where: { id },
    data: {
      archivedAt: new Date(),
      archivedReason: reason ?? null,
    },
  });
}

/**
 * Désarchive un inventaire
 */
export function unarchiveById(prisma: PrismaClient, id: string) {
  return prisma.inventory.update({
    where: { id },
    data: {
      archivedAt: null,
      archivedReason: null,
    },
  });
}

/**
 * Soft-delete un inventaire
 */
export function softDeleteById(prisma: PrismaClient, id: string) {
  return prisma.inventory.update({
    where: { id },
    data: {
      deletedAt: new Date(),
    },
  });
}

/**
 * Restaure un inventaire soft-deleted
 */
export function restoreById(prisma: PrismaClient, id: string) {
  return prisma.inventory.update({
    where: { id },
    data: {
      deletedAt: null,
    },
  });
}

/**
 * Suppression définitive (hard delete)
 */
export function hardDeleteById(prisma: PrismaClient, id: string) {
  return prisma.inventory.delete({
    where: { id },
  });
}

/**
 * Trouve les inventaires à auto-archiver
 * (terminés depuis plus de X jours et pas encore archivés)
 */
export function findInventoriesToAutoArchive(
  prisma: PrismaClient,
  daysAfterCompletion: number
) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysAfterCompletion);

  return prisma.inventory.findMany({
    where: {
      deletedAt: null,
      archivedAt: null,
      actualEndDate: {
        not: null,
        lte: cutoffDate,
      },
    },
    select: {
      id: true,
      code: true,
      actualEndDate: true,
    },
  });
}

/**
 * Archive en masse plusieurs inventaires
 */
export function archiveManyByIds(
  prisma: PrismaClient,
  ids: string[],
  reason?: string
) {
  return prisma.inventory.updateMany({
    where: {
      id: { in: ids },
      archivedAt: null,
      deletedAt: null,
    },
    data: {
      archivedAt: new Date(),
      archivedReason: reason ?? null,
    },
  });
}

/**
 * Compte les inventaires par statut
 */
export async function countByStatus(prisma: PrismaClient) {
  const now = new Date();

  const [active, completed, archived, deleted, draft] = await Promise.all([
    // Active: pas terminé, pas archivé, pas supprimé, startDate passée
    prisma.inventory.count({
      where: {
        deletedAt: null,
        archivedAt: null,
        actualEndDate: null,
        startDate: { lte: now },
      },
    }),
    // Completed: terminé mais pas archivé
    prisma.inventory.count({
      where: {
        deletedAt: null,
        archivedAt: null,
        actualEndDate: { not: null },
      },
    }),
    // Archived
    prisma.inventory.count({
      where: {
        deletedAt: null,
        archivedAt: { not: null },
      },
    }),
    // Deleted (soft)
    prisma.inventory.count({
      where: {
        deletedAt: { not: null },
      },
    }),
    // Draft: pas encore commencé
    prisma.inventory.count({
      where: {
        deletedAt: null,
        archivedAt: null,
        actualEndDate: null,
        startDate: { gt: now },
      },
    }),
  ]);

  return { active, completed, archived, deleted, draft };
}

/**
 * Trouve les inventaires avec filtres avancés
 */
export function findAllWithFilters(
  prisma: PrismaClient,
  options: {
    skip?: number;
    take?: number;
    includeArchived?: boolean;
    includeDeleted?: boolean;
    status?: "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED" | "DELETED";
  }
) {
  const { skip = 0, take = 10, includeArchived, includeDeleted, status } = options;
  const now = new Date();

  // Construire le where clause
  let where: any = {};

  if (status) {
    switch (status) {
      case "DRAFT":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: null,
          startDate: { gt: now },
        };
        break;
      case "ACTIVE":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: null,
          startDate: { lte: now },
        };
        break;
      case "COMPLETED":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: { not: null },
        };
        break;
      case "ARCHIVED":
        where = {
          deletedAt: null,
          archivedAt: { not: null },
        };
        break;
      case "DELETED":
        where = {
          deletedAt: { not: null },
        };
        break;
    }
  } else {
    // Pas de statut spécifique, appliquer les filtres par défaut
    if (!includeDeleted) {
      where.deletedAt = null;
    }
    if (!includeArchived) {
      where.archivedAt = null;
    }
  }

  return prisma.inventory.findMany({
    where,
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

/**
 * Compte les inventaires avec les mêmes filtres
 */
export function countWithFilters(
  prisma: PrismaClient,
  options: {
    includeArchived?: boolean;
    includeDeleted?: boolean;
    status?: "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED" | "DELETED";
  }
) {
  const { includeArchived, includeDeleted, status } = options;
  const now = new Date();

  let where: any = {};

  if (status) {
    switch (status) {
      case "DRAFT":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: null,
          startDate: { gt: now },
        };
        break;
      case "ACTIVE":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: null,
          startDate: { lte: now },
        };
        break;
      case "COMPLETED":
        where = {
          deletedAt: null,
          archivedAt: null,
          actualEndDate: { not: null },
        };
        break;
      case "ARCHIVED":
        where = {
          deletedAt: null,
          archivedAt: { not: null },
        };
        break;
      case "DELETED":
        where = {
          deletedAt: { not: null },
        };
        break;
    }
  } else {
    if (!includeDeleted) {
      where.deletedAt = null;
    }
    if (!includeArchived) {
      where.archivedAt = null;
    }
  }

  return prisma.inventory.count({ where });
}