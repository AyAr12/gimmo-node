import { PrismaClient } from "../../generated/prisma/client.js";

// ─── Reception ───────────────────────────────────────────────

export function create(
  prisma: PrismaClient,
  data: {
    code: string;
    supplierId: string;
    acquisitionDate: Date;
    invoiceRef: string | null;
    deliveryNoteRef: string | null;
    note: string | null;
    createdById: string;
  }
) {
  return prisma.reception.create({ data });
}

export function findById(prisma: PrismaClient, id: string) {
  return prisma.reception.findUnique({
    where: { id },
    include: {
      supplier: true,
      createdBy: true,
      lines: {
        include: {
          family: true,
          allocations: {
            include: { site: true },
          },
          assets: true,
        },
        orderBy: { id: "asc" },
      },
    },
  });
}

export function findByCode(prisma: PrismaClient, code: string) {
  return prisma.reception.findUnique({ where: { code } });
}

export function findAll(prisma: PrismaClient, { skip = 0, take = 10 } = {}) {
  return prisma.reception.findMany({
    where: { deletedAt: null },
    include: {
      supplier: { select: { id: true, name: true, code: true } },
      createdBy: { select: { id: true, name: true } },
      _count: { select: { lines: true } },
    },
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });
}

export function countAll(prisma: PrismaClient) {
  return prisma.reception.count({ where: { deletedAt: null } });
}

export function updateStatus(
  prisma: PrismaClient,
  id: string,
  status: string,
  generatedAt?: Date
) {
  return prisma.reception.update({
    where: { id },
    data: {
      status: status as any,
      ...(generatedAt ? { generatedAt } : {}),
    },
  });
}

// ─── ReceptionLine ───────────────────────────────────────────

export function createLine(
  prisma: PrismaClient,
  data: {
    receptionId: string;
    familyId: string;
    designation: string;
    quantity: number;
    mode: string;
    unitCodes: string | null;
    codePrefix: string | null;
  }
) {
  return prisma.receptionLine.create({
    data: {
      receptionId: data.receptionId,
      familyId: data.familyId,
      designation: data.designation,
      quantity: data.quantity,
      mode: data.mode as any,
      unitCodes: data.unitCodes,
      codePrefix: data.codePrefix,
    },
  });
}

export function findLinesByReceptionId(prisma: PrismaClient, receptionId: string) {
  return prisma.receptionLine.findMany({
    where: { receptionId },
    include: {
      family: true,
      allocations: {
        include: { site: true },
      },
      assets: { select: { id: true, code: true } },
    },
    orderBy: { id: "asc" },
  });
}

// ─── ReceptionLineAllocation ────────────────────────────────

export function createAllocation(
  prisma: PrismaClient,
  data: {
    receptionLineId: string;
    siteId: string;
    quantity: number;
  }
) {
  return prisma.receptionLineAllocation.create({ data });
}

export function createAllocations(
  prisma: PrismaClient,
  allocations: Array<{
    receptionLineId: string;
    siteId: string;
    quantity: number;
  }>
) {
  return prisma.receptionLineAllocation.createMany({ data: allocations });
}

// ─── Asset bulk creation (used during generate) ─────────────

export function createAssetsBulk(
  prisma: PrismaClient,
  assets: Array<{
    code: string;
    name: string | null;
    familyId: string;
    receptionLineId: string;
    invoiceNumber: string | null;
    status?: string;
  }>
) {
  return prisma.asset.createMany({
    data: assets.map((a) => ({
      code: a.code,
      name: a.name,
      familyId: a.familyId,
      receptionLineId: a.receptionLineId,
      invoiceNumber: a.invoiceNumber,
      status: (a.status as any) ?? "GOOD",
    })),
  });
}

export function findAssetsByCodes(prisma: PrismaClient, codes: string[]) {
  return prisma.asset.findMany({
    where: { code: { in: codes } },
    select: { id: true, code: true },
    orderBy: { code: "asc" },
  });
}

// ─── Assignment bulk creation (used during generate) ────────

export function createAssignmentsBulk(
  prisma: PrismaClient,
  assignments: Array<{
    assetId: string;
    siteId: string;
    startDate: Date;
  }>
) {
  return prisma.assignment.createMany({ data: assignments });
}

// ─── Code generation helpers ────────────────────────────────

/**
 * Retourne le dernier numéro séquentiel utilisé pour un préfixe donné.
 * Ex: si "LAPTOP-007" existe, retourne 7.
 */
export async function findMaxCodeSequence(
  prisma: PrismaClient,
  prefix: string
): Promise<number> {
  const pattern = `${prefix}-%`;
  const assets = await prisma.asset.findMany({
    where: { code: { startsWith: `${prefix}-` } },
    select: { code: true },
    orderBy: { code: "desc" },
    take: 1,
  });

  if (assets.length === 0) return 0;

  const lastCode = assets[0].code;
  const suffix = lastCode.slice(prefix.length + 1); // après "PREFIX-"
  const num = parseInt(suffix, 10);
  return isNaN(num) ? 0 : num;
}

/**
 * Vérifie si des codes existent déjà dans la base.
 */
export async function findExistingCodes(
  prisma: PrismaClient,
  codes: string[]
): Promise<string[]> {
  const existing = await prisma.asset.findMany({
    where: { code: { in: codes } },
    select: { code: true },
  });
  return existing.map((a) => a.code);
}

/**
 * Compte le nombre total de réceptions (pour auto-gen du code RCP)
 */
export async function countReceptions(prisma: PrismaClient): Promise<number> {
  return prisma.reception.count();
}