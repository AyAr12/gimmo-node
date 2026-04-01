// src/domain/inventory.logic.ts
import { PrismaClient } from "../../generated/prisma/client.js";
import * as siteRepo from "../repositories/site.repo.js";
import * as readerRepo from "../repositories/reader.repo.js";
import { DomainError } from "../errors/DomainError.js";

// ✅ Types corrects selon le schema Prisma
const INVENTORY_TYPES = new Set(["GLOBAL", "CYCLE", "PARTIAL"]);

export function validateInventoryType(type: string) {
  if (!type || !INVENTORY_TYPES.has(type)) {
    throw new DomainError("INVALID_INVENTORY_TYPE");
  }
}

export function normalizeInventoryInput(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById?: string;
  readerSites?: Array<{ readerId: string; siteId: string }>;
}) {
  return {
    ...input,
    code: input.code?.trim(),
    type: input.type?.trim().toUpperCase(),
    createdById: input.createdById?.trim() ?? "",
    readerSites: (input.readerSites || []).map((rs) => ({
      readerId: rs.readerId.trim(),
      siteId: rs.siteId.trim(),
    })),
  };
}

export function validateInventoryDates(input: {
  startDate: Date | null;
  plannedEndDate: Date | null;
}) {
  if (!input.startDate) {
    throw new DomainError("INVENTORY_START_DATE_REQUIRED");
  }

  if (input.plannedEndDate && input.plannedEndDate < input.startDate) {
    throw new DomainError("PLANNED_END_BEFORE_START");
  }
}

export function validateInventoryCode(code: string) {
  if (!code || code.length < 3) {
    throw new DomainError("INVALID_INVENTORY_CODE");
  }
}

export function validateInventoryCreate(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById: string;
}) {
  if (!input.createdById) {
    throw new DomainError("INVENTORY_CREATED_BY_REQUIRED");
  }

  validateInventoryCode(input.code);
  validateInventoryType(input.type);
  validateInventoryDates(input);
}

export function validateInventoryUpdate(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  actualEndDate: Date | null;
}) {
  validateInventoryCode(input.code);
  validateInventoryType(input.type);
  validateInventoryDates(input);

  // Validate actualEndDate if provided
  if (
    input.actualEndDate &&
    input.startDate &&
    input.actualEndDate < input.startDate
  ) {
    throw new DomainError("ACTUAL_END_BEFORE_START");
  }
}

/**
 * Vérifie si le code d'inventaire est unique
 */
export async function validateCodeUniqueness(
  prisma: PrismaClient,
  code: string,
  excludeId?: string
) {
  const whereClause: any = { code };

  if (excludeId) {
    whereClause.id = { not: excludeId };
  }

  const existing = await prisma.inventory.findFirst({
    where: whereClause,
    select: { id: true },
  });

  if (existing) {
    throw new DomainError("INVENTORY_CODE_ALREADY_EXISTS");
  }
}

/**
 * Valide les contraintes métier pour les affectations reader-site:
 * 1. Un reader ne peut être affecté qu'à son site d'origine ou ses sites enfants
 * 2. Un site ne peut avoir qu'un seul reader assigné
 */
export async function validateReaderSiteAssignments(
  prisma: PrismaClient,
  readerSites: Array<{ readerId: string; siteId: string }>
) {
  if (readerSites.length === 0) return;

  // Extraire les IDs uniques
  const readerIds = [...new Set(readerSites.map((rs) => rs.readerId))];
  const siteIds = [...new Set(readerSites.map((rs) => rs.siteId))];

  // 1. Vérifier que tous les readers existent
  const readers = await readerRepo.findByIds(prisma, readerIds);
  if (readers.length !== readerIds.length) {
    throw new DomainError("READER_NOT_FOUND");
  }

  // 2. Vérifier que tous les sites existent
  const sites = await siteRepo.findByIds(prisma, siteIds);
  if (sites.length !== siteIds.length) {
    throw new DomainError("SITE_NOT_FOUND");
  }

  // 3. Créer un map des readers par ID
  const readerMap = new Map(readers.map((r) => [r.id, r]));

  // 4. Pour chaque reader, calculer les sites autorisés (location + descendants)
  const readerAllowedSites = new Map<string, Set<string>>();

  for (const reader of readers) {
    const allowedSites = new Set<string>([reader.locationId]);
    const descendants = await siteRepo.getAllDescendantIds(
      prisma,
      reader.locationId
    );
    descendants.forEach((d) => allowedSites.add(d));
    readerAllowedSites.set(reader.id, allowedSites);
  }

  // 5. Valider chaque affectation
  const assignedSites = new Set<string>();

  for (const { readerId, siteId } of readerSites) {
    // Contrainte 1: Le reader peut-il être affecté à ce site?
    const allowedSites = readerAllowedSites.get(readerId);
    if (!allowedSites || !allowedSites.has(siteId)) {
      const reader = readerMap.get(readerId);
      throw new DomainError("READER_CANNOT_BE_ASSIGNED_TO_SITE");
    }

    // Contrainte 2: Le site a-t-il déjà un reader?
    if (assignedSites.has(siteId)) {
      throw new DomainError("SITE_ALREADY_HAS_READER");
    }

    assignedSites.add(siteId);
  }
}

/**
 * Vérifie s'il existe déjà un inventaire GLOBAL ou CYCLE actif.
 * Un inventaire est actif si actualEndDate est null.
 *
 * Règle métier:
 * - On ne peut pas créer plus d'un inventaire GLOBAL ou CYCLE actif en même temps
 * - Les inventaires PARTIAL peuvent avoir plusieurs actifs en même temps
 */
export async function validateNoActiveGlobalOrCycleInventory(
  prisma: PrismaClient,
  type: string,
  excludeId?: string
) {
  // Cette règle ne s'applique qu'aux GLOBAL et CYCLE
  if (type !== "GLOBAL" && type !== "CYCLE") {
    return;
  }

  const whereClause: any = {
    type: { in: ["GLOBAL", "CYCLE"] },
    actualEndDate: null, // Inventaire actif = pas de date de fin réelle
  };

  // Exclure l'inventaire courant en cas d'update
  if (excludeId) {
    whereClause.id = { not: excludeId };
  }

  const existingActive = await prisma.inventory.findFirst({
    where: whereClause,
    select: { id: true, code: true, type: true },
  });

  if (existingActive) {
    throw new DomainError("ACTIVE_GLOBAL_OR_CYCLE_EXISTS");
  }
}
