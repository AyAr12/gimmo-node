import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: {
    code: string;
    name: string | null;
    familyId: string;
    acquisitionDate: Date | null;
    supplierId: string | null;
  }
) {
  return prisma.asset.create({ data });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.asset.findUnique({
    where: { id },
    include: { family: true, supplier: true },
  });
}

export function findByIdWithAssignments(prisma: PrismaClient, id: string) {
  return prisma.asset.findUnique({
    where: { id },
    include: {
      family: true,
      supplier: true,
      assignments: {
        orderBy: { startDate: "desc" },
        include: { site: true },
      },
    },
  });
}

export function findByCode(prisma: PrismaClient, code: string) {
  return prisma.asset.findUnique({ where: { code } });
}

export function findAll(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.asset.findMany({
    include: {
      family: true,
      supplier: true,
    },
    orderBy: { createdAt: "asc" },
    skip,
    take,
  });
}
