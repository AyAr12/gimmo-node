import * as logic from "../domain/site.logic.js";
import * as repo from "../repositories/site.repo.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export async function createSite(input: {
  name: string;
  code: string;
  parentId: string | null;
}) {
  if (!input.name || !input.code) {
    throw new DomainError("INVALID_SITE_DATA");
  }

  return prisma.$transaction(async (tx) => {
    if (input.parentId) {
      const parent = await repo.findById(tx, input.parentId);
      if (!parent) {
        throw new DomainError("PARENT_SITE_NOT_FOUND");
      }

      await logic.ensureNoCycle(
        (siteId) => repo.findParentId(tx, siteId),
        input.parentId
      );
    }

    return repo.create(tx, input);
  });
}

export async function listSites() {
  const sites = await repo.findAll(prisma);
  return sites.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    parentId: s.parentId,
    activeAssignmentsCount: s._count.assignments,
  }))
}

export async function getSiteById(id: string) {
  const site = await repo.findById(prisma, id);
  if (!site) {
    throw new DomainError("SITE_NOT_FOUND", 404);
  }
  return site;
}
