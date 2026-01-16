import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: { assetId: string; siteId: string; startDate: Date }
) {
  return prisma.assignment.create({ data });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.assignment.findUnique({ where: { id } });
}

export function findActiveByAsset(prisma: PrismaClient, assetId: string) {
  return prisma.assignment.findFirst({
    where: {
      assetId,
      endDate: null,
    },
  });
}

export function endAssignment(
  prisma: PrismaClient,
  id: string,
  endDate: Date
) {
  return prisma.assignment.update({
    where: { id },
    data: { endDate },
  });
}

export function findByAsset(prisma: PrismaClient, assetId: string) {
  return prisma.assignment.findMany({
    where: { assetId },
    orderBy: { startDate: "desc" },
    include: { site: true },
  });
}
