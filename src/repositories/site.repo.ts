import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: any,
  data: { name: string; code: string; parentId: string | null }
) {
  return prisma.site.create({ data });
}

export function findById(prisma: any, id: string) {
  return prisma.site.findUnique({ where: { id } });
}

export function findAll(prisma: PrismaClient) {
  return prisma.site.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      parentId: true,
      _count: {
        select: {
          assignments: {
            where: {
              endDate: null,
            },
          },
        },
      },
    },
  });
}

export async function findParentId(
  prisma: any,
  siteId: string
): Promise<string | null> {
  const site = await prisma.site.findUnique({
    where: { id: siteId },
    select: { parentId: true },
  });

  return site?.parentId ?? null;
}
