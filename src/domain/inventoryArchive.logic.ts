// src/domain/inventoryArchive.logic.ts
import { DomainError } from "../errors/DomainError.js";

// Nombre de jours après actualEndDate pour auto-archiver
export const AUTO_ARCHIVE_DAYS = 30;

// Raisons d'archivage prédéfinies
export const ARCHIVE_REASONS = {
  COMPLETED: "Inventory completed successfully",
  CANCELLED: "Inventory cancelled",
  EXPIRED: "Inventory expired (past planned end date)",
  AUTO_ARCHIVED: "Automatically archived after completion",
  MANUAL: "Manually archived by user",
} as const;

export type ArchiveReason = keyof typeof ARCHIVE_REASONS;

/**
 * Valide qu'un inventaire peut être archivé
 */
export function validateCanArchive(inventory: {
  actualEndDate: Date | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
}) {
  if (inventory.deletedAt) {
    throw new DomainError("INVENTORY_ALREADY_DELETED");
  }

  if (inventory.archivedAt) {
    throw new DomainError("INVENTORY_ALREADY_ARCHIVED");
  }

  // Pour archiver, l'inventaire doit être terminé (avoir une actualEndDate)
  // OU on peut archiver un inventaire non terminé (annulation)
}

/**
 * Valide qu'un inventaire peut être désarchivé
 */
export function validateCanUnarchive(inventory: {
  archivedAt: Date | null;
  deletedAt: Date | null;
}) {
  if (inventory.deletedAt) {
    throw new DomainError("INVENTORY_ALREADY_DELETED");
  }

  if (!inventory.archivedAt) {
    throw new DomainError("INVENTORY_NOT_ARCHIVED");
  }
}

/**
 * Valide qu'un inventaire peut être soft-deleted
 */
export function validateCanSoftDelete(inventory: {
  deletedAt: Date | null;
}) {
  if (inventory.deletedAt) {
    throw new DomainError("INVENTORY_ALREADY_DELETED");
  }
}

/**
 * Valide qu'un inventaire peut être restauré
 */
export function validateCanRestore(inventory: {
  deletedAt: Date | null;
}) {
  if (!inventory.deletedAt) {
    throw new DomainError("INVENTORY_NOT_DELETED");
  }
}

/**
 * Détermine si un inventaire doit être auto-archivé
 */
export function shouldAutoArchive(inventory: {
  actualEndDate: Date | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
}): boolean {
  // Ne pas archiver si déjà archivé ou supprimé
  if (inventory.archivedAt || inventory.deletedAt) {
    return false;
  }

  // Ne pas archiver si pas encore terminé
  if (!inventory.actualEndDate) {
    return false;
  }

  // Calculer le nombre de jours depuis la fin
  const now = new Date();
  const endDate = new Date(inventory.actualEndDate);
  const diffTime = now.getTime() - endDate.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  return diffDays >= AUTO_ARCHIVE_DAYS;
}

/**
 * Statut d'un inventaire pour l'affichage
 */
export type InventoryStatus = 
  | "DRAFT"      // Pas encore commencé (startDate dans le futur)
  | "ACTIVE"     // En cours
  | "COMPLETED"  // Terminé mais pas archivé
  | "ARCHIVED"   // Archivé
  | "DELETED";   // Soft-deleted

/**
 * Détermine le statut d'un inventaire
 */
export function getInventoryStatus(inventory: {
  startDate: Date;
  actualEndDate: Date | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
}): InventoryStatus {
  if (inventory.deletedAt) {
    return "DELETED";
  }

  if (inventory.archivedAt) {
    return "ARCHIVED";
  }

  if (inventory.actualEndDate) {
    return "COMPLETED";
  }

  const now = new Date();
  const startDate = new Date(inventory.startDate);

  if (startDate > now) {
    return "DRAFT";
  }

  return "ACTIVE";
}

/**
 * Filtre les inventaires selon leur statut
 */
export interface InventoryFilters {
  includeArchived?: boolean;
  includeDeleted?: boolean;
  status?: InventoryStatus;
}

export function buildInventoryWhereClause(filters: InventoryFilters) {
  const where: any = {};

  // Par défaut, exclure les supprimés
  if (!filters.includeDeleted) {
    where.deletedAt = null;
  }

  // Par défaut, exclure les archivés
  if (!filters.includeArchived) {
    where.archivedAt = null;
  }

  // Filtre par statut spécifique
  if (filters.status) {
    switch (filters.status) {
      case "DRAFT":
        where.deletedAt = null;
        where.archivedAt = null;
        where.actualEndDate = null;
        where.startDate = { gt: new Date() };
        break;
      case "ACTIVE":
        where.deletedAt = null;
        where.archivedAt = null;
        where.actualEndDate = null;
        where.startDate = { lte: new Date() };
        break;
      case "COMPLETED":
        where.deletedAt = null;
        where.archivedAt = null;
        where.actualEndDate = { not: null };
        break;
      case "ARCHIVED":
        where.deletedAt = null;
        where.archivedAt = { not: null };
        break;
      case "DELETED":
        where.deletedAt = { not: null };
        break;
    }
  }

  return where;
}