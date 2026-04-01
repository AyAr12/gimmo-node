import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: { code: string; name: string; locationId: string }
) {
  return prisma.reader.create({ data });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.reader.findUnique({
    where: { id },
    include: { location: true },
  });
}

export function findByIds(prisma: PrismaClient, ids: string[]) {
  return prisma.reader.findMany({
    where: { id: { in: ids } },
    include: {
      location: true,
    },
  });
}

export function findByCode(prisma: PrismaClient, code: string) {
  return prisma.reader.findUnique({ where: { code } });
}

export function findAll(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.reader.findMany({
    include: { location: true },
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });
}
