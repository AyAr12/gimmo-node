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

export function updateById(
  prisma: PrismaClient,
  id: string,
  data: {
    code?: string;
    name?: string | null;
    familyId?: string;
    acquisitionDate?: Date | null;
    supplierId?: string | null;
  }
) {
  return prisma.asset.update({ where: { id }, data });
}

export function deleteById(prisma: PrismaClient, id: string) {
  return prisma.asset.delete({ where: { id } });
}

// Images
export function listImages(prisma: PrismaClient, assetId: string) {
  return prisma.assetImage.findMany({
    where: { assetId },
    orderBy: { createdAt: "desc" },
  });
}

export function createImages(
  prisma: PrismaClient,
  assetId: string,
  images: Array<{
    path: string;
    filename: string;
    mimeType?: string | null;
    size?: number | null;
  }>
) {
  return prisma.assetImage.createMany({
    data: images.map((img) => ({
      assetId,
      path: img.path,
      filename: img.filename,
      mimeType: img.mimeType ?? null,
      size: img.size ?? null,
    })),
  });
}

export function findImageById(prisma: PrismaClient, imageId: string) {
  return prisma.assetImage.findUnique({ where: { id: imageId } });
}

export function deleteImageById(prisma: PrismaClient, imageId: string) {
  return prisma.assetImage.delete({ where: { id: imageId } });
}
