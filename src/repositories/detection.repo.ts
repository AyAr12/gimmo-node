import { PrismaClient } from "../../generated/prisma/client.js";

export function create(
  prisma: PrismaClient,
  data: {
    inventoryId: string;
    assetId: string;
    siteId: string;
    readerId?: string | null;
    mode: "RFID" | "BARCODE";
    condition?: number | null;
  }
) {
  return prisma.assetsDetection.create({
    data: {
      inventoryId: data.inventoryId,
      assetId: data.assetId,
      siteId: data.siteId,
      readerId: data.readerId,
      mode: data.mode,
      condition: data.condition,
    },
    include: {
      asset: true,
      site: true,
      reader: true,
    },
  });
}

export function createMany(
  prisma: PrismaClient,
  detections: Array<{
    inventoryId: string;
    assetId: string;
    siteId: string;
    readerId?: string | null;
    mode: "RFID" | "BARCODE";
    condition?: number | null;
    detectedAt?: Date;
  }>
) {
  return prisma.assetsDetection.createMany({
    data: detections.map((d) => ({
      inventoryId: d.inventoryId,
      assetId: d.assetId,
      siteId: d.siteId,
      readerId: d.readerId,
      mode: d.mode,
      condition: d.condition,
      detectedAt: d.detectedAt ?? new Date(),
    })),
  });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.assetsDetection.findUnique({
    where: { id },
    include: {
      asset: true,
      site: true,
      reader: true,
      images: true,
    },
  });
}

export function findByInventory(
  prisma: PrismaClient,
  inventoryId: string,
  { skip = 0, take = 100 } = {}
) {
  return prisma.assetsDetection.findMany({
    where: { inventoryId },
    include: {
      asset: true,
      site: true,
      reader: true,
      images: true,
    },
    orderBy: { detectedAt: "desc" },
    skip,
    take,
  });
}

export function findByInventoryAndSite(
  prisma: PrismaClient,
  inventoryId: string,
  siteId: string
) {
  return prisma.assetsDetection.findMany({
    where: { inventoryId, siteId },
    include: {
      asset: true,
      images: true,
    },
    orderBy: { detectedAt: "desc" },
  });
}

export function findByAsset(prisma: PrismaClient, assetId: string) {
  return prisma.assetsDetection.findMany({
    where: { assetId },
    include: {
      inventory: true,
      site: true,
      images: true,
    },
    orderBy: { detectedAt: "desc" },
  });
}

export function addImage(
  prisma: PrismaClient,
  data: {
    detectionId: string;
    path: string;
    filename: string;
    mimeType?: string;
    size?: number;
  }
) {
  return prisma.detectionImage.create({ data });
}

export function findImagesByDetection(
  prisma: PrismaClient,
  detectionId: string
) {
  return prisma.detectionImage.findMany({
    where: { detectionId },
    orderBy: { createdAt: "asc" },
  });
}

export function deleteImage(prisma: PrismaClient, imageId: string) {
  return prisma.detectionImage.delete({ where: { id: imageId } });
}

export function countByInventorySite(
  prisma: PrismaClient,
  inventoryId: string,
  siteId: string
) {
  return prisma.assetsDetection.count({
    where: { inventoryId, siteId },
  });
}

export function existsByInventorySiteAsset(
  prisma: PrismaClient,
  inventoryId: string,
  siteId: string,
  assetId: string
) {
  return prisma.assetsDetection.findFirst({
    where: { inventoryId, siteId, assetId },
    select: { id: true },
  });
}