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

// services/assetFamily.service.ts
export async function updateFamily(
  id: string,
  input: { code?: string; name?: string; parentId?: string | null }
) {
  return prisma.$transaction(async (tx) => {
    const existing = await repo.findById(tx, id);
    if (!existing) throw new DomainError("FAMILY_NOT_FOUND", 404);

    // 1) Validation basique (PATCH)
    if (input.code !== undefined && !input.code)
      throw new DomainError("INVALID_FAMILY_DATA");
    if (input.name !== undefined && !input.name)
      throw new DomainError("INVALID_FAMILY_DATA");

    // 2) Unicité du code si changement
    if (input.code !== undefined && input.code !== existing.code) {
      const byCode = await repo.findByCode(tx, input.code);
      if (byCode && byCode.id !== id)
        throw new DomainError("FAMILY_CODE_ALREADY_EXISTS");
    }

    // 3) parentId: règles d’arbre
    if (input.parentId !== undefined) {
      const newParentId = input.parentId; // string | null

      // 3.a) soi-même interdit
      if (newParentId === id) throw new DomainError("PARENT_FAMILY_INVALID");

      // 3.b) si non-null: parent doit exister
      if (newParentId) {
        const parent = await repo.findById(tx, newParentId);
        if (!parent) throw new DomainError("PARENT_FAMILY_NOT_FOUND");

        // 3.c) pas de cycle: si je mets mon parent à X,
        // alors en remontant depuis X, je ne dois jamais retomber sur moi.
        await logic.ensureNoCycle(
          (nodeId) => repo.findParentId(tx, nodeId),
          newParentId,
          id // 👈 si ta fonction ne le prend pas, je te montre juste après
        );
      }
    }

    const data: { code?: string; name?: string; parentId?: string | null } = {};

    if (input.code !== undefined) data.code = input.code;
    if (input.name !== undefined) data.name = input.name;
    if (input.parentId !== undefined) data.parentId = input.parentId;

    const updated = await repo.update(tx, id, data);

    return updated;
  });
}
