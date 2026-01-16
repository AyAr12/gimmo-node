import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: any,
  data: { code: string; name: string; parentId: string | null }
) {
  return prisma.assetFamily.create({ data });
}

export function findById(prisma: any, id: string) {
  return prisma.assetFamily.findUnique({ where: { id } });
}

export function findByCode(prisma: any, code: string) {
  return prisma.assetFamily.findUnique({ where: { code } });
}

export function findAll(prisma: PrismaClient) {
  return prisma.assetFamily.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      parentId: true,
      _count: {
        select: {
          assets: true,
        },
      },
    },
  });
}

export async function findParentId(
  prisma: any,
  id: string
): Promise<string | null> {
  const family = await prisma.assetFamily.findUnique({
    where: { id },
    select: { parentId: true },
  });

  return family?.parentId ?? null;
}
