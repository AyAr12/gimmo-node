import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: {
    code: string;
    type: any;
    startDate: Date;
    plannedEndDate: Date | null;
    createdById: string;
  }
) {
  return prisma.inventory.create({ data });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.inventory.findUnique({
    where: { id },
    include: { createdBy: true },
  });
}

export function findAll(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.inventory.findMany({
    include: {
      createdBy: true,
      _count: { select: { detections: true, readerSites: true } },
    },
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });
}

export function findByIdWithDetails(prisma: PrismaClient, id: string) {
  return prisma.inventory.findUnique({
    where: { id },
    include: {
      createdBy: true,
      readerSites: {
        include: {
          reader: true,
          site: true,
        },
        orderBy: { id: "asc" },
      },
      detections: {
        include: {
          asset: true,
          site: true,
          reader: true,
        },
        orderBy: { detectedAt: "desc" },
        take: 500, // garde-fou (sinon inventory énorme)
      },
    },
  });
}
