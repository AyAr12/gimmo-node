import { PrismaClient } from "../../generated/prisma/client.js";

export function create(prisma: PrismaClient, data: any) {
  return prisma.user.create({ data });
}

export function findAll(prisma: PrismaClient) {
  return prisma.user.findMany({
    orderBy: { name: "asc" },
  });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function update(prisma: PrismaClient, id: string, data: any) {
  return prisma.user.update({
    where: { id },
    data,
  });
}
