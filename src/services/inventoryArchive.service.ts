// src/services/inventoryArchive.service.ts
import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as repo from "../repositories/inventory.repo.js";
import * as archiveRepo from "../repositories/inventoryArchive.repo.js";
import * as logic from "../domain/inventoryArchive.logic.js";

function toDateOnlyString(d: Date | null) {
  return d ? d.toISOString().split("T")[0] : null;
}

/**
 * Archive un inventaire manuellement
 */
export async function archiveInventory(
  id: string,
  reason?: string
) {
  return prisma.$transaction(async (tx) => {
    const inventory = await repo.findById(tx as any, id);
    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    logic.validateCanArchive({
      actualEndDate: inventory.actualEndDate,
      archivedAt: inventory.archivedAt,
      deletedAt: inventory.deletedAt,
    });

    const finalReason = reason ?? logic.ARCHIVE_REASONS.MANUAL;

    await archiveRepo.archiveById(tx as any, id, finalReason);

    return {
      id: inventory.id,
      code: inventory.code,
      archivedAt: new Date().toISOString(),
      archivedReason: finalReason,
    };
  });
}

/**
 * Désarchive un inventaire
 */
export async function unarchiveInventory(id: string) {
  return prisma.$transaction(async (tx) => {
    const inventory = await repo.findById(tx as any, id);
    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    logic.validateCanUnarchive({
      archivedAt: inventory.archivedAt,
      deletedAt: inventory.deletedAt,
    });

    await archiveRepo.unarchiveById(tx as any, id);

    return {
      id: inventory.id,
      code: inventory.code,
      archivedAt: null,
      archivedReason: null,
    };
  });
}

/**
 * Soft-delete un inventaire
 */
export async function softDeleteInventory(id: string) {
  return prisma.$transaction(async (tx) => {
    const inventory = await repo.findById(tx as any, id);
    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    logic.validateCanSoftDelete({
      deletedAt: inventory.deletedAt,
    });

    await archiveRepo.softDeleteById(tx as any, id);

    return {
      id: inventory.id,
      code: inventory.code,
      deletedAt: new Date().toISOString(),
    };
  });
}

/**
 * Restaure un inventaire soft-deleted
 */
export async function restoreInventory(id: string) {
  return prisma.$transaction(async (tx) => {
    // Pour restaurer, on doit chercher même les supprimés
    const inventory = await tx.inventory.findUnique({
      where: { id },
      select: { id: true, code: true, deletedAt: true },
    });

    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    logic.validateCanRestore({
      deletedAt: inventory.deletedAt,
    });

    await archiveRepo.restoreById(tx as any, id);

    return {
      id: inventory.id,
      code: inventory.code,
      deletedAt: null,
    };
  });
}

/**
 * Suppression définitive (hard delete)
 * Attention: à utiliser avec précaution, uniquement pour les inventaires déjà soft-deleted
 */
export async function hardDeleteInventory(id: string) {
  return prisma.$transaction(async (tx) => {
    // Chercher même les supprimés
    const inventory = await tx.inventory.findUnique({
      where: { id },
      select: { id: true, code: true, deletedAt: true },
    });

    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    // Sécurité: ne permettre le hard delete que si déjà soft-deleted
    if (!inventory.deletedAt) {
      throw new DomainError("INVENTORY_MUST_BE_SOFT_DELETED_FIRST");
    }

    // Vérifier qu'il n'y a pas de détections
    const detectionsCount = await tx.assetsDetection.count({
      where: { inventoryId: id },
    });

    if (detectionsCount > 0) {
      throw new DomainError("INVENTORY_HAS_DETECTIONS", 409);
    }

    // Supprimer les relations
    await tx.inventoryReaderSite.deleteMany({ where: { inventoryId: id } });
    await tx.inventoryFamily.deleteMany({ where: { inventoryId: id } });

    // Hard delete
    await archiveRepo.hardDeleteById(tx as any, id);

    return { id, deleted: true };
  });
}

/**
 * Récupère les statistiques par statut
 */
export async function getInventoryStatusCounts() {
  return archiveRepo.countByStatus(prisma);
}

/**
 * Liste les inventaires avec filtres avancés
 */
export async function listInventoriesWithFilters(options: {
  page?: number;
  perPage?: number;
  includeArchived?: boolean;
  includeDeleted?: boolean;
  status?: logic.InventoryStatus;
}) {
  const { page = 1, perPage = 10, ...filters } = options;
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [inventories, total] = await Promise.all([
    archiveRepo.findAllWithFilters(prisma, { skip, take, ...filters }),
    archiveRepo.countWithFilters(prisma, filters),
  ]);

  return {
    items: inventories.map((inv) => ({
      id: inv.id,
      code: inv.code,
      type: inv.type,
      startDate: toDateOnlyString(inv.startDate),
      plannedEndDate: toDateOnlyString(inv.plannedEndDate),
      actualEndDate: toDateOnlyString(inv.actualEndDate),
      archivedAt: inv.archivedAt?.toISOString() ?? null,
      archivedReason: inv.archivedReason ?? null,
      deletedAt: inv.deletedAt?.toISOString() ?? null,
      status: logic.getInventoryStatus({
        startDate: inv.startDate,
        actualEndDate: inv.actualEndDate,
        archivedAt: inv.archivedAt,
        deletedAt: inv.deletedAt,
      }),
      createdBy: inv.createdBy
        ? {
            id: inv.createdBy.id,
            name: inv.createdBy.name,
            email: inv.createdBy.email,
          }
        : null,
      detectionsCount: inv._count?.detections ?? 0,
      readerSitesCount: inv._count?.readerSites ?? 0,
      familiesCount: inv._count?.families ?? 0,
      createdAt: inv.createdAt.toISOString(),
    })),
    total,
    page,
    perPage,
  };
}

/**
 * Complète un inventaire (set actualEndDate) et optionnellement l'archive
 */
export async function completeInventory(
  id: string,
  options: { archiveImmediately?: boolean } = {}
) {
  return prisma.$transaction(async (tx) => {
    const inventory = await repo.findById(tx as any, id);
    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    if (inventory.deletedAt) {
      throw new DomainError("INVENTORY_ALREADY_DELETED");
    }

    if (inventory.actualEndDate) {
      throw new DomainError("INVENTORY_ALREADY_COMPLETED");
    }

    const now = new Date();

    // Mettre à jour actualEndDate
    await tx.inventory.update({
      where: { id },
      data: { actualEndDate: now },
    });

    // Si demandé, archiver immédiatement
    if (options.archiveImmediately) {
      await archiveRepo.archiveById(
        tx as any,
        id,
        logic.ARCHIVE_REASONS.COMPLETED
      );
    }

    const updated = await repo.findById(tx as any, id);

    return {
      id: updated!.id,
      code: updated!.code,
      actualEndDate: toDateOnlyString(updated!.actualEndDate),
      archivedAt: updated!.archivedAt?.toISOString() ?? null,
      status: logic.getInventoryStatus({
        startDate: updated!.startDate,
        actualEndDate: updated!.actualEndDate,
        archivedAt: updated!.archivedAt,
        deletedAt: updated!.deletedAt,
      }),
    };
  });
}

/**
 * Liste les inventaires supprimés
 */
export async function listDeletedInventories({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  
  const [inventories, total] = await Promise.all([
    prisma.inventory.findMany({
      where: { deletedAt: { not: null } },
      include: {
        createdBy: true,
        _count: { select: { detections: true, readerSites: true } },
      },
      orderBy: { deletedAt: "desc" },
      skip,
      take: perPage,
    }),
    prisma.inventory.count({ where: { deletedAt: { not: null } } }),
  ]);

  return {
    items: inventories.map((inv) => ({
      id: inv.id,
      code: inv.code,
      type: inv.type,
      startDate: toDateOnlyString(inv.startDate),
      actualEndDate: toDateOnlyString(inv.actualEndDate),
      deletedAt: inv.deletedAt?.toISOString(),
      createdBy: inv.createdBy
        ? { id: inv.createdBy.id, name: inv.createdBy.name, email: inv.createdBy.email }
        : null,
      detectionsCount: inv._count?.detections ?? 0,
    })),
    total,
    page,
    perPage,
  };
}

/**
 * Liste les inventaires archivés
 */
export async function listArchivedInventories({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  
  const [inventories, total] = await Promise.all([
    prisma.inventory.findMany({
      where: { 
        deletedAt: null,
        archivedAt: { not: null },
      },
      include: {
        createdBy: true,
        _count: { select: { detections: true, readerSites: true } },
      },
      orderBy: { archivedAt: "desc" },
      skip,
      take: perPage,
    }),
    prisma.inventory.count({ 
      where: { deletedAt: null, archivedAt: { not: null } } 
    }),
  ]);

  return {
    items: inventories.map((inv) => ({
      id: inv.id,
      code: inv.code,
      type: inv.type,
      startDate: toDateOnlyString(inv.startDate),
      actualEndDate: toDateOnlyString(inv.actualEndDate),
      archivedAt: inv.archivedAt?.toISOString(),
      archivedReason: inv.archivedReason,
      createdBy: inv.createdBy
        ? { id: inv.createdBy.id, name: inv.createdBy.name, email: inv.createdBy.email }
        : null,
      detectionsCount: inv._count?.detections ?? 0,
    })),
    total,
    page,
    perPage,
  };
}

/**
 * Complète et archive un inventaire en une seule opération
 */
export async function completeAndArchiveInventory(
  id: string,
  actualEndDate: Date = new Date()
) {
  return prisma.$transaction(async (tx) => {
    const inventory = await repo.findById(tx as any, id);
    if (!inventory) {
      throw new DomainError("INVENTORY_NOT_FOUND", 404);
    }

    if (inventory.deletedAt) {
      throw new DomainError("INVENTORY_ALREADY_DELETED");
    }

    if (inventory.archivedAt) {
      throw new DomainError("INVENTORY_ALREADY_ARCHIVED");
    }

    // Mettre à jour actualEndDate et archiver
    await tx.inventory.update({
      where: { id },
      data: { 
        actualEndDate,
        archivedAt: new Date(),
        archivedReason: logic.ARCHIVE_REASONS.COMPLETED,
      },
    });

    const updated = await repo.findById(tx as any, id);

    return {
      id: updated!.id,
      code: updated!.code,
      type: updated!.type,
      actualEndDate: toDateOnlyString(updated!.actualEndDate),
      archivedAt: updated!.archivedAt?.toISOString(),
      archivedReason: updated!.archivedReason,
    };
  });
}

/**
 * Auto-archive les inventaires complétés depuis X jours
 */
export async function autoArchiveCompletedInventories(gracePeriodDays: number = 30) {
  const inventoriesToArchive = await archiveRepo.findInventoriesToAutoArchive(
    prisma,
    gracePeriodDays
  );

  if (inventoriesToArchive.length === 0) {
    return { archived: 0, ids: [] };
  }

  const ids = inventoriesToArchive.map((inv) => inv.id);

  await archiveRepo.archiveManyByIds(
    prisma,
    ids,
    logic.ARCHIVE_REASONS.AUTO_ARCHIVED
  );

  return {
    archived: ids.length,
    ids,
    inventories: inventoriesToArchive.map((inv) => ({
      id: inv.id,
      code: inv.code,
      completedAt: inv.actualEndDate?.toISOString(),
    })),
  };
}