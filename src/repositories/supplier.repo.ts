import { PrismaClient } from "../../generated/prisma/client.js";

export function create(prisma: PrismaClient, data: any) {
  return prisma.supplier.create({ data });
}

export function findAll(prisma: PrismaClient) {
  return prisma.supplier.findMany({
    orderBy: { name: "asc" },
  });
}

export function findAllWithAssetsCount(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.supplier.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      contact: true,
      email: true,
      phone: true,
      address: true,
      createdAt: true,
      _count: {
        select: {
          assets: true,
        },
      },
    },
    skip,
    take,
  });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.supplier.findUnique({ where: { id } });
}

export function findByIdWithAssets(prisma: PrismaClient, id: string) {
    return prisma.supplier.findUnique({
      where: { id },
      include: {
        assets: true,
      },
    });
  }
  

export function update(prisma: PrismaClient, id: string, data: any) {
  return prisma.supplier.update({
    where: { id },
    data,
  });
}
