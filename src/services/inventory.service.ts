import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as repo from "../repositories/inventory.repo.js";
import * as userRepo from "../repositories/user.repo.js";
import {
  normalizeInventoryInput,
  validateInventoryCreate,
} from "../domain/inventory.logic.js";

function toDateOnlyString(d: Date | null) {
  return d ? d.toISOString().split("T")[0] : null;
}

export async function createInventory(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById: string;
}) {
  const normalized = normalizeInventoryInput(input);
  validateInventoryCreate(normalized);

  return prisma.$transaction(async (tx) => {
    const user = await userRepo.findById(tx, normalized.createdById);
    if (!user) throw new DomainError("USER_NOT_FOUND");

    const created = await repo.create(tx, {
      code: normalized.code,
      type: normalized.type as any,
      startDate: normalized.startDate!,
      plannedEndDate: normalized.plannedEndDate,
      createdById: normalized.createdById,
    });

    return {
      id: created.id,
      code: created.code,
      type: created.type,
      startDate: created.startDate.toISOString().split("T")[0],
      plannedEndDate: created.plannedEndDate
        ? created.plannedEndDate.toISOString().split("T")[0]
        : null,
      actualEndDate: created.actualEndDate
        ? created.actualEndDate.toISOString().split("T")[0]
        : null,
      createdBy: { id: user.id, name: user.name, email: user.email },
      createdAt: created.createdAt.toISOString(),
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
