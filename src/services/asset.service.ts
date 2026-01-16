import * as repo from "../repositories/asset.repo.js";
import * as familyRepo from "../repositories/assetFamily.repo.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export async function createAsset(input: {
  code: string;
  name: string | null;
  familyId: string;
  acquisitionDate: Date | null;
  supplierId: string | null;
}) {
  if (!input.code || !input.familyId) {
    throw new DomainError("INVALID_ASSET_DATA");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findByCode(tx, input.code);
    if (existing) {
      throw new DomainError("ASSET_CODE_ALREADY_EXISTS");
    }

    const family = await familyRepo.findById(tx, input.familyId);
    if (!family) {
      throw new DomainError("ASSET_FAMILY_NOT_FOUND");
    }

    return repo.create(tx, input);
  });
}

export async function listAssets({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [assets, total] = await Promise.all([
    repo.findAll(prisma, { skip, take }),
    prisma.asset.count(),
  ]);

  return {
    items: assets.map((asset) => ({
      id: asset.id,
      code: asset.code,
      name: asset.name,
      acquisitionDate: asset.acquisitionDate
        ? asset.acquisitionDate.toISOString().split("T")[0]
        : null,
      supplier: asset.supplier
        ? {
            id: asset.supplier.id,
            name: asset.supplier.name,
          }
        : null,
      family: {
        id: asset.family.id,
        name: asset.family.name,
      },
      createdAt: asset.createdAt.toISOString(),
    })),
    total,
    page,
    perPage,
  };
}

export async function getAssetById(id: string) {
  const asset = await repo.findById(prisma, id);
  if (!asset) {
    throw new DomainError("ASSET_NOT_FOUND", 404);
  }

  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    acquisitionDate: asset.acquisitionDate
      ? asset.acquisitionDate.toISOString().split("T")[0]
      : null,
    supplier: asset.supplier
      ? {
          id: asset.supplier.id,
          name: asset.supplier.name,
        }
      : null,
    family: {
      id: asset.family.id,
      name: asset.family.name,
    },
    createdAt: asset.createdAt.toISOString(),
  };
}

export async function getAssetWithAssignments(id: string) {
  const asset = await repo.findByIdWithAssignments(prisma, id);
  if (!asset) throw new DomainError("ASSET_NOT_FOUND", 404);

  // Séparer currentAssignment et history
  const currentAssignment = asset.assignments.find((a) => !a.endDate) ?? null;
  const assignmentHistory = asset.assignments
    .filter((a) => a.endDate)
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());

  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    acquisitionDate: asset.acquisitionDate
      ? asset.acquisitionDate.toISOString().split("T")[0]
      : null,
    supplier: asset.supplier
      ? { id: asset.supplier.id, name: asset.supplier.name }
      : null,
    family: { id: asset.family.id, name: asset.family.name },
    currentAssignment,
    assignmentHistory,
    createdAt: asset.createdAt.toISOString(),
  };
}
