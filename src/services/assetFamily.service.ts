import * as repo from "../repositories/assetFamily.repo.js";
import * as logic from "../domain/assetFamily.logic.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export async function createFamily(input: {
  code: string;
  name: string;
  parentId: string | null;
}) {
  if (!input.code || !input.name) {
    throw new DomainError("INVALID_FAMILY_DATA");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findByCode(tx, input.code);
    if (existing) {
      throw new DomainError("FAMILY_CODE_ALREADY_EXISTS");
    }

    if (input.parentId) {
      const parent = await repo.findById(tx, input.parentId);
      if (!parent) {
        throw new DomainError("PARENT_FAMILY_NOT_FOUND");
      }

      await logic.ensureNoCycle(
        (id) => repo.findParentId(tx, id),
        input.parentId
      );
    }

    return repo.create(tx, input);
  });
}

export async function listFamilies() {
  const families = await repo.findAll(prisma);
  return families.map((f) => ({
    id: f.id,
    name: f.name,
    code: f.code,
    parentId: f.parentId,
    assetsCount: f._count.assets,
  }));
}

export async function getFamilyById(id: string) {
  const family = await repo.findById(prisma, id);
  if (!family) {
    throw new DomainError("FAMILY_NOT_FOUND", 404);
  }
  return family;
}
