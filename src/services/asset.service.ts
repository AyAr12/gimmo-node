import * as repo from "../repositories/asset.repo.js";
import * as familyRepo from "../repositories/assetFamily.repo.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";
import path from "path";
import fs from "fs/promises";

function toDateOnlyString(d: Date | null) {
  return d ? d.toISOString().split("T")[0] : null;
}

const VALID_STATUSES = new Set([
  "GOOD",
  "AVERAGE",
  "IN_REPAIR",
  "DECOMMISSIONED",
]);

export async function createAsset(input: {
  code: string;
  name: string | null;
  familyId: string;
  acquisitionDate: Date | null;
  supplierId: string | null;
  status?: string;
}) {
  if (!input.code || !input.familyId) {
    throw new DomainError("INVALID_ASSET_DATA");
  }

  if (input.status && !VALID_STATUSES.has(input.status.toUpperCase())) {
    throw new DomainError("INVALID_ASSET_STATUS");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findByCode(tx as any, input.code);
    if (existing) {
      throw new DomainError("ASSET_CODE_ALREADY_EXISTS");
    }

    const family = await familyRepo.findById(tx as any, input.familyId);
    if (!family) {
      throw new DomainError("ASSET_FAMILY_NOT_FOUND");
    }

    console.log({ input });

    return repo.create(tx as any, {
      code: input.code,
      name: input.name,
      familyId: input.familyId,
      status: input.status?.toUpperCase() ?? "GOOD",
    });
  });
}

export async function listAssets({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [assets, total] = await Promise.all([
    repo.findAll(prisma, { skip, take }),
    prisma.asset.count({ where: { deletedAt: null } }),
  ]);

  return {
    items: assets.map((asset) => ({
      id: asset.id,
      code: asset.code,
      name: asset.name,
      status: asset.status,
      supplier: asset.supplier
        ? { id: asset.supplier.id, name: asset.supplier.name }
        : null,
      family: { id: asset.family.id, name: asset.family.name },
      createdAt: asset.createdAt.toISOString(),
    })),
    total,
    page,
    perPage,
  };
}

export async function getAssetById(id: string) {
  const asset = await repo.findById(prisma, id);
  if (!asset) {
    throw new DomainError("ASSET_NOT_FOUND", 404);
  }

  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    acquisitionDate: asset.acquisitionDate
      ? asset.acquisitionDate.toISOString().split("T")[0]
      : null,
    supplier: asset.supplier
      ? {
          id: asset.supplier.id,
          name: asset.supplier.name,
        }
      : null,
    family: {
      id: asset.family.id,
      name: asset.family.name,
    },
    createdAt: asset.createdAt.toISOString(),
  };
}

export async function getAssetWithAssignments(id: string) {
  const asset = await repo.findByIdWithAssignments(prisma, id);
  if (!asset) throw new DomainError("ASSET_NOT_FOUND", 404);

  // Séparer currentAssignment et history
  const currentAssignment = asset.assignments.find((a) => !a.endDate) ?? null;
  const assignmentHistory = asset.assignments
    .filter((a) => a.endDate)
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());

  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    status: asset.status,
    invoiceNumber: asset.invoiceNumber,
    reception: asset.receptionLine
      ? {
          id: asset.receptionLine.reception.id,
          code: asset.receptionLine.reception.code,
          acquisitionDate: toDateOnlyString(
            asset.receptionLine.reception.acquisitionDate
          ),
          invoiceRef: asset.receptionLine.reception.invoiceRef,
          supplier: asset.receptionLine.reception.supplier,
        }
      : null,
    acquisitionDate: toDateOnlyString(asset.acquisitionDate),
    supplier: asset.supplier
      ? {
          id: asset.supplier.id,
          code: asset.supplier.code,
          name: asset.supplier.name,
          contact: asset.supplier.contact,
          email: asset.supplier.email,
          phone: asset.supplier.phone,
        }
      : null,
    family: {
      id: asset.family.id,
      code: asset.family.code,
      name: asset.family.name,
    },
    currentAssignment,
    assignmentHistory,
    createdAt: asset.createdAt.toISOString(),
  };
}

export async function updateAsset(
  id: string,
  input: {
    code: string;
    name: string | null;
    familyId: string;
    acquisitionDate: Date | null;
    supplierId: string | null;
    status?: string;
  }
) {
  if (!id || !input.code || !input.familyId) {
    throw new DomainError("INVALID_ASSET_DATA");
  }

  if (input.status && !VALID_STATUSES.has(input.status.toUpperCase())) {
    throw new DomainError("INVALID_ASSET_STATUS");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findById(tx as any, id);
    if (!existing) throw new DomainError("ASSET_NOT_FOUND", 404);

    // code unique (si modifié)
    if (input.code && existing.code !== input.code) {
      const byCode = await repo.findByCode(tx as any, input.code);
      if (byCode) throw new DomainError("ASSET_CODE_ALREADY_EXISTS");
    }

    if (input.familyId) {
      const family = await familyRepo.findById(tx, input.familyId);
      if (!family) throw new DomainError("ASSET_FAMILY_NOT_FOUND");
    }

    const updated = await repo.updateById(tx as any, id, {
      code: input.code,
      name: input.name,
      familyId: input.familyId,
      acquisitionDate: input.acquisitionDate,
      supplierId: input.supplierId,
      ...(input.status !== undefined && {
        status: input.status.toUpperCase(),
      }),
    });

    // retourne format comme list/get
    const full = await repo.findById(tx as any, updated.id);

    return {
      id: full!.id,
      code: full!.code,
      name: full!.name,
      acquisitionDate: toDateOnlyString(full!.acquisitionDate),
      status: full!.status,
      supplier: full!.supplier
        ? { id: full!.supplier.id, name: full!.supplier.name }
        : null,
      family: { id: full!.family.id, name: full!.family.name },
      createdAt: full!.createdAt.toISOString(),
    };
  });
}

// ─── Update status only ─────────────────────────────────────

export async function updateAssetStatus(id: string, status: string) {
  if (!status || !VALID_STATUSES.has(status.toUpperCase())) {
    throw new DomainError("INVALID_ASSET_STATUS");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findById(tx as any, id);
    if (!existing) throw new DomainError("ASSET_NOT_FOUND", 404);

    await repo.updateById(tx as any, id, { status: status.toUpperCase() });

    return { id, status: status.toUpperCase() };
  });
}

export async function deleteAsset(id: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await repo.findById(tx as any, id);
    if (!existing) throw new DomainError("ASSET_NOT_FOUND", 404);

    // block if referenced (audit safety)
    const [assignmentsCount, detectionsCount] = await Promise.all([
      tx.assignment.count({ where: { assetId: id } }),
      tx.assetsDetection.count({ where: { assetId: id } }),
    ]);

    if (assignmentsCount > 0)
      throw new DomainError("ASSET_HAS_ASSIGNMENTS", 409);
    if (detectionsCount > 0) throw new DomainError("ASSET_HAS_DETECTIONS", 409);

    // remove images from disk + db
    const imgs = await repo.listImages(tx as any, id);
    for (const img of imgs) {
      await safeUnlink(img.path);
    }

    // db cascade will delete AssetImage because onDelete: Cascade (but we already removed files)
    await repo.deleteById(tx as any, id);
  });
}

// ---------- Images ----------

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "assets");

async function ensureUploadDir() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
}

async function safeUnlink(p: string) {
  try {
    // accept either absolute or relative stored paths
    const abs = path.isAbsolute(p) ? p : path.resolve(process.cwd(), p);
    await fs.unlink(abs);
  } catch {
    // ignore missing file
  }
}

export async function listAssetImages(assetId: string) {
  const asset = await repo.findById(prisma, assetId);
  if (!asset) throw new DomainError("ASSET_NOT_FOUND", 404);

  const imgs = await repo.listImages(prisma, assetId);
  return imgs.map((i) => ({
    id: i.id,
    path: i.path,
    filename: i.filename,
    mimeType: i.mimeType,
    size: i.size,
    createdAt: i.createdAt.toISOString(),
  }));
}

export async function addAssetImages(
  assetId: string,
  files: Express.Multer.File[]
) {
  if (!files || files.length === 0)
    throw new DomainError("NO_FILES_UPLOADED", 400);

  return prisma.$transaction(async (tx) => {
    const asset = await repo.findById(tx as any, assetId);
    if (!asset) throw new DomainError("ASSET_NOT_FOUND", 404);

    await ensureUploadDir();

    // move/rename files into uploads/assets/<assetId>/
    const assetDir = path.join(UPLOAD_DIR, assetId);
    await fs.mkdir(assetDir, { recursive: true });

    const prepared: Array<{
      path: string;
      filename: string;
      mimeType?: string | null;
      size?: number | null;
    }> = [];

    for (const f of files) {
      // f.path est déjà un fichier (multer disk storage), on le déplace dans assetDir
      const safeName = `${Date.now()}_${f.originalname}`.replaceAll(" ", "_");
      const dest = path.join(assetDir, safeName);
      await fs.rename(f.path, dest);

      // stocker un chemin relatif (portable)
      const rel = path.relative(process.cwd(), dest);

      prepared.push({
        path: rel,
        filename: f.originalname,
        mimeType: f.mimetype,
        size: f.size,
      });
    }

    await repo.createImages(tx as any, assetId, prepared);

    const imgs = await repo.listImages(tx as any, assetId);
    return imgs.map((i) => ({
      id: i.id,
      path: i.path,
      filename: i.filename,
      mimeType: i.mimeType,
      size: i.size,
      createdAt: i.createdAt.toISOString(),
    }));
  });
}

export async function deleteAssetImage(assetId: string, imageId: string) {
  return prisma.$transaction(async (tx) => {
    const asset = await repo.findById(tx as any, assetId);
    if (!asset) throw new DomainError("ASSET_NOT_FOUND", 404);

    const img = await repo.findImageById(tx as any, imageId);
    if (!img || img.assetId !== assetId)
      throw new DomainError("ASSET_IMAGE_NOT_FOUND", 404);

    await safeUnlink(img.path);
    await repo.deleteImageById(tx as any, imageId);
  });
}
