import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as repo from "../repositories/inventory.repo.js";
import * as userRepo from "../repositories/user.repo.js";
import * as familyRepo from "../repositories/assetFamily.repo.js";
import {
  normalizeInventoryInput,
  validateCodeUniqueness,
  validateInventoryCreate,
  validateInventoryUpdate,
  validateNoActiveGlobalOrCycleInventory,
  validateReaderSiteAssignments,
} from "../domain/inventory.logic.js";

function toDateOnlyString(d: Date | null) {
  return d ? d.toISOString().split("T")[0] : null;
}

/**
 * Format les familles pour la réponse API
 */
function formatFamilies(
  families: Array<{ family: { id: string; code: string; name: string } }>
) {
  return families.map((f) => ({
    id: f.family.id,
    code: f.family.code,
    name: f.family.name,
  }));
}

export async function createInventory(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById: string;
  readerSites: Array<{ readerId: string; siteId: string }>;
  // NOUVEAU: Familles ciblées (optionnel, seulement pour PARTIAL)
  familyIds?: string[];
}) {
  const normalized = normalizeInventoryInput(input);
  validateInventoryCreate(normalized);

  console.log("normalized: ", { normalized });

  return prisma.$transaction(async (tx) => {
    // Verify the user existance
    const user = await userRepo.findById(tx as any, normalized.createdById);
    if (!user) throw new DomainError("USER_NOT_FOUND");

    // 2. ✅ NOUVEAU: Vérifier que le code est unique
    await validateCodeUniqueness(tx as any, normalized.code);

    // ✅ NOUVELLE VALIDATION: Vérifier qu'il n'y a pas déjà un GLOBAL ou CYCLE actif
    await validateNoActiveGlobalOrCycleInventory(tx as any, normalized.type);

    // Validate the reader-sites affectations
    // 2. Valider les affectations reader-site
    if (normalized.readerSites.length > 0) {
      await validateReaderSiteAssignments(tx as any, normalized.readerSites);
    }

    // Validate families if provided and type is PARTIAL
    const familyIds = input.familyIds ?? [];
    if (familyIds.length > 0) {
      if (normalized.type !== "PARTIAL") {
        throw new DomainError("FAMILIES_ONLY_FOR_PARTIAL");
      }

      // Verify all families exist
      for (const familyId of familyIds) {
        const exists = await familyRepo.existsById(tx, familyId);
        if (!exists) {
          throw new DomainError("FAMILY_NOT_FOUND");
        }
      }
    }

    // Create inventory
    const created = await repo.create(tx as any, {
      code: normalized.code,
      type: normalized.type as any,
      startDate: normalized.startDate!,
      plannedEndDate: normalized.plannedEndDate,
      createdById: normalized.createdById,
    });

    // 4. Create affectations InventoryReaderSite
    if (normalized.readerSites.length > 0) {
      await repo.createReaderSites(
        tx as any,
        created.id,
        normalized.readerSites
      );
    }

    // Create family associations for PARTIAL inventories
    if (familyIds.length > 0 && normalized.type === "PARTIAL") {
      await repo.createInventoryFamilies(tx as any, created.id, familyIds);
    }

    // Fetch the complete inventory with relations
    const inventory = await repo.findById(tx as any, created.id);

    return {
      id: inventory!.id,
      code: inventory!.code,
      type: inventory!.type,
      startDate: inventory!.startDate.toISOString().split("T")[0],
      plannedEndDate: inventory!.plannedEndDate
        ? inventory!.plannedEndDate.toISOString().split("T")[0]
        : null,
      actualEndDate: inventory!.actualEndDate
        ? inventory!.actualEndDate.toISOString().split("T")[0]
        : null,
      createdBy: { id: user.id, name: user.name, email: user.email },
      readerSites: inventory!.readerSites.map((rs) => ({
        id: rs.id,
        reader: {
          id: rs.reader.id,
          code: rs.reader.code,
          name: rs.reader.name,
        },
        site: {
          id: rs.site.id,
          code: rs.site.code,
          name: rs.site.name,
        },
      })),
      // NOUVEAU: Inclure les familles ciblées
      families: formatFamilies(inventory!.families),
      // Indicateur: si vide et PARTIAL, ça signifie "toutes les familles"
      allFamilies:
        inventory!.type === "PARTIAL" && inventory!.families.length === 0,
      createdAt: inventory!.createdAt.toISOString(),
    };
  });
}

export async function listInventories({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [inventories, total] = await Promise.all([
    repo.findAll(prisma, { skip, take }),
    prisma.inventory.count(),
  ]);

  return {
    items: inventories.map((inv) => ({
      id: inv.id,
      code: inv.code,
      type: inv.type,
      startDate: toDateOnlyString(inv.startDate),
      plannedEndDate: toDateOnlyString(inv.plannedEndDate),
      actualEndDate: toDateOnlyString(inv.actualEndDate),
      createdBy: inv.createdBy
        ? {
            id: inv.createdBy.id,
            name: inv.createdBy.name,
            email: inv.createdBy.email,
          }
        : null,
      // mini KPIs utiles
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

export async function getInventoryById(id: string) {
  const inv = await repo.findById(prisma, id);
  if (!inv) throw new DomainError("INVENTORY_NOT_FOUND", 404);

  return {
    id: inv.id,
    code: inv.code,
    type: inv.type,
    startDate: toDateOnlyString(inv.startDate),
    plannedEndDate: toDateOnlyString(inv.plannedEndDate),
    actualEndDate: toDateOnlyString(inv.actualEndDate),
    createdBy: inv.createdBy
      ? {
          id: inv.createdBy.id,
          name: inv.createdBy.name,
          email: inv.createdBy.email,
        }
      : null,
    families: formatFamilies(inv.families),
    allFamilies: inv.type === "PARTIAL" && inv.families.length === 0,
    createdAt: inv.createdAt.toISOString(),
  };
}

/**
 * Détails: sites/lecteurs affectés + dernières détections (utile pour écran Inventory details)
 */
export async function getInventoryWithDetails(id: string) {
  const inv = await repo.findByIdWithDetails(prisma, id);
  if (!inv) throw new DomainError("INVENTORY_NOT_FOUND", 404);

  return {
    id: inv.id,
    code: inv.code,
    type: inv.type,
    startDate: toDateOnlyString(inv.startDate),
    plannedEndDate: toDateOnlyString(inv.plannedEndDate),
    actualEndDate: toDateOnlyString(inv.actualEndDate),
    createdBy: inv.createdBy
      ? {
          id: inv.createdBy.id,
          name: inv.createdBy.name,
          email: inv.createdBy.email,
        }
      : null,

    readerSites: inv.readerSites.map((rs) => ({
      id: rs.id,
      reader: {
        id: rs.reader.id,
        name: rs.reader.name,
        location: rs.reader.location,
      },
      site: { id: rs.site.id, name: rs.site.name, code: rs.site.code },
    })),

    // NOUVEAU: Familles ciblées
    families: formatFamilies(inv.families),
    allFamilies: inv.type === "PARTIAL" && inv.families.length === 0,

    // Attention: potentiellement volumineux, mais ok pour un écran détails
    detections: inv.detections.map((d) => ({
      id: d.id,
      detectedAt: d.detectedAt.toISOString(),
      asset: { id: d.asset.id, code: d.asset.code, name: d.asset.name },
      site: { id: d.site.id, name: d.site.name, code: d.site.code },
      reader: d.reader ? { id: d.reader.id, name: d.reader.name } : null,
    })),

    createdAt: inv.createdAt.toISOString(),
  };
}

export async function updateInventory(
  id: string,
  input: {
    code: string;
    type: string;
    startDate: Date | null;
    plannedEndDate: Date | null;
    actualEndDate: Date | null;
    readerSites: Array<{ readerId: string; siteId: string }>;
    familyIds?: string[];
  }
) {
  const normalized = normalizeInventoryInput(input);
  // normalizeInventoryInput doit garder actualEndDate si tu l’ajoutes, sinon adapte ici.
  validateInventoryUpdate({
    ...normalized,
    actualEndDate: input.actualEndDate ?? null,
  } as any);

  return prisma.$transaction(async (tx) => {
    // 1) check inventory exists
    const existing = await repo.findById(tx as any, id);
    if (!existing) throw new DomainError("INVENTORY_NOT_FOUND", 404);

    // 2. ✅ Vérifier que le code est unique (en excluant l'inventaire courant)
    if (normalized.code !== existing.code) {
      await validateCodeUniqueness(tx as any, normalized.code, id);
    }

    // ✅ NOUVELLE VALIDATION: Si on change le type vers GLOBAL/CYCLE, vérifier qu'il n'y en a pas déjà un actif
    // Exclure l'inventaire courant de la vérification
    if (input.actualEndDate === null) {
      await validateNoActiveGlobalOrCycleInventory(
        tx as any,
        normalized.type,
        id
      );
    }

    // 2) validate assignments
    if (normalized.readerSites?.length > 0) {
      await validateReaderSiteAssignments(tx as any, normalized.readerSites);
    }

    // Validate families if provided and type is PARTIAL
    const familyIds = input.familyIds ?? [];
    if (familyIds.length > 0 && normalized.type !== "PARTIAL") {
      throw new DomainError("FAMILIES_ONLY_FOR_PARTIAL");
    }

    if (familyIds.length > 0) {
      for (const familyId of familyIds) {
        const exists = await familyRepo.existsById(tx, familyId);
        if (!exists) {
          throw new DomainError("FAMILY_NOT_FOUND");
        }
      }
    }

    // 3) update inventory core
    await repo.updateById(tx as any, id, {
      code: normalized.code,
      type: normalized.type as any,
      startDate: normalized.startDate!,
      plannedEndDate: normalized.plannedEndDate,
      actualEndDate: input.actualEndDate ?? null,
    });

    // 4) replace readerSites
    await repo.deleteReaderSitesByInventoryId(tx as any, id);
    if (normalized.readerSites?.length > 0) {
      await repo.createReaderSites(tx as any, id, normalized.readerSites);
    }

    // 8. Replace families
    await repo.deleteInventoryFamilies(tx as any, id);
    if (familyIds.length > 0 && normalized.type === "PARTIAL") {
      await repo.createInventoryFamilies(tx as any, id, familyIds);
    }

    // 5) fetch + format response (same as create)
    const inv = await repo.findById(tx as any, id);
    const user = inv?.createdBy
      ? inv.createdBy
      : await userRepo.findById(tx as any, existing.createdById);

    return {
      id: inv!.id,
      code: inv!.code,
      type: inv!.type,
      startDate: toDateOnlyString(inv!.startDate),
      plannedEndDate: toDateOnlyString(inv!.plannedEndDate),
      actualEndDate: toDateOnlyString(inv!.actualEndDate),
      createdBy: user
        ? { id: user.id, name: user.name, email: user.email }
        : null,
      readerSites: inv!.readerSites.map((rs) => ({
        id: rs.id,
        reader: {
          id: rs.reader.id,
          code: rs.reader.code,
          name: rs.reader.name,
        },
        site: {
          id: rs.site.id,
          code: rs.site.code,
          name: rs.site.name,
        },
      })),
      families: formatFamilies(inv!.families),
      allFamilies: inv!.type === "PARTIAL" && inv!.families.length === 0,
      createdAt: inv!.createdAt.toISOString(),
    };
  });
}

export async function deleteInventory(id: string) {
  return prisma.$transaction(async (tx) => {
    // check exists
    const existing = await repo.findById(tx as any, id);
    if (!existing) throw new DomainError("INVENTORY_NOT_FOUND", 404);

    // IMPORTANT: SQLite + Prisma will block delete if AssetsDetection references inventoryId
    // because you did NOT set onDelete: Cascade on AssetsDetection.inventory
    const detectionsCount = await tx.assetsDetection.count({
      where: { inventoryId: id },
    });

    if (detectionsCount > 0) {
      // option A (safe): block deletion
      throw new DomainError("INVENTORY_HAS_DETECTIONS", 409);

      // option B (dangerous): delete detections first
      // await tx.assetsDetection.deleteMany({ where: { inventoryId: id } });
    }

    // readerSites can be deleted explicitly (or set cascade in schema)
    await repo.deleteReaderSitesByInventoryId(tx as any, id);
    await repo.deleteInventoryFamilies(tx as any, id);

    await repo.deleteById(tx as any, id);
  });
}
