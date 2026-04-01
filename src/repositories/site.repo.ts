import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: any,
  data: { name: string; code: string; parentId: string | null }
) {
  return prisma.site.create({ data });
}

export function findById(prisma: any, id: string) {
  return prisma.site.findUnique({
    where: { id },
    include: {
      parent: true,
      children: true,
    },
  });
}

export function findByIds(prisma: PrismaClient, ids: string[]) {
  return prisma.site.findMany({
    where: { id: { in: ids } },
    include: {
      parent: true,
    },
  });
}

export async function getAllDescendantIds(
  prisma: PrismaClient,
  siteId: string
): Promise<string[]> {
  const descendants: string[] = [];
  const queue = [siteId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const children = await prisma.site.findMany({
      where: { parentId: currentId },
      select: { id: true },
    });

    for (const child of children) {
      descendants.push(child.id);
      queue.push(child.id);
    }
  }

  return descendants;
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
          children: true,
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

export async function hasChildren(
  prisma: PrismaClient,
  siteId: string
): Promise<boolean> {
  const count = await prisma.site.count({
    where: { parentId: siteId },
  });
  return count > 0;
}

// Vérifier si un site est une feuille (pas d'enfants)
export async function isLeafSite(
  prisma: PrismaClient,
  siteId: string
): Promise<boolean> {
  return !(await hasChildren(prisma, siteId));
}
