import * as repo from "../repositories/assignment.repo.js";
import * as assetRepo from "../repositories/asset.repo.js";
import * as siteRepo from "../repositories/site.repo.js";
import * as logic from "../domain/assignment.logic.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export async function createAssignment(input: {
  assetId: string;
  siteId: string;
  startDate: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const asset = await assetRepo.findById(tx, input.assetId);
    if (!asset) throw new DomainError("ASSET_NOT_FOUND");

    const site = await siteRepo.findById(tx, input.siteId);
    if (!site) throw new DomainError("SITE_NOT_FOUND");

    // NOUVEAU: Vérifier que le site n'a pas d'enfants (site feuille uniquement)
    const siteHasChildren = await siteRepo.hasChildren(tx, input.siteId);
    logic.validateSiteIsLeaf(siteHasChildren);

    const active = await repo.findActiveByAsset(tx, input.assetId);

    // If there's an active assignment, end it the day before the new assignment starts
    if (active) {
      if (active.startDate >= input.startDate) {
        throw new DomainError("INVALID_ASSIGNMENT_DATE");
      }
      await repo.endAssignment(tx, active.id, input.startDate);
    }

    logic.validateDates(input.startDate, null);

    return repo.create(tx, input);
  });
}

export async function endAssignment(assignmentId: string, endDate: Date) {
  return prisma.$transaction(async (tx) => {
    const assignment = await repo.findById(tx, assignmentId);
    if (!assignment) {
      throw new DomainError("ASSIGNMENT_NOT_FOUND", 404);
    }

    if (assignment.endDate) {
      throw new DomainError("ASSIGNMENT_ALREADY_ENDED");
    }

    logic.validateDates(assignment.startDate, endDate);

    return repo.endAssignment(tx, assignmentId, endDate);
  });
}

export function getAssignmentsByAsset(assetId: string) {
  return repo.findByAsset(prisma, assetId);
}
