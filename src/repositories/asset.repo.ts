import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: {
    code: string;
    name: string | null;
    familyId: string;
    status?: string;
    acquisitionDate?: Date | null;
    supplierId?: string | null;
    receptionLineId?: string | null;
    invoiceNumber?: string | null;
  }
) {
  return prisma.asset.create({
    data: {
      code: data.code,
      name: data.name,
      familyId: data.familyId,
      status: (data.status as any) ?? "GOOD",
      acquisitionDate: data.acquisitionDate ?? null,
      supplierId: data.supplierId ?? null,
      receptionLineId: data.receptionLineId ?? null,
      invoiceNumber: data.invoiceNumber ?? null,
    },
  });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.asset.findUnique({
    where: { id },
    include: {
      family: true,
      supplier: true,
      receptionLine: {
        include: {
          reception: {
            select: {
              id: true,
              code: true,
              supplierId: true,
              acquisitionDate: true,
              invoiceRef: true,
              supplier: { select: { id: true, name: true, code: true } },
            },
          },
        },
      },
    },
  });
}

export function findByIdWithAssignments(prisma: PrismaClient, id: string) {
  return prisma.asset.findUnique({
    where: { id },
    include: {
      family: true,
      supplier: true,
      receptionLine: {
        include: {
          reception: {
            select: {
              id: true,
              code: true,
              acquisitionDate: true,
              invoiceRef: true,
              supplier: { select: { id: true, name: true, code: true } },
            },
          },
        },
      },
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
    where: { deletedAt: null },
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
    status?: string;
    acquisitionDate?: Date | null;
    supplierId?: string | null;
  }
) {
  const updateData: any = {};
  if (data.code !== undefined) updateData.code = data.code;
  if (data.name !== undefined) updateData.name = data.name;
  if (data.familyId !== undefined) updateData.familyId = data.familyId;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.acquisitionDate !== undefined)
    updateData.acquisitionDate = data.acquisitionDate;
  if (data.supplierId !== undefined) updateData.supplierId = data.supplierId;

  return prisma.asset.update({ where: { id }, data: updateData });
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
