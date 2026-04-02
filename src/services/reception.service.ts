import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as repo from "../repositories/reception.repo.js";
import * as userRepo from "../repositories/user.repo.js";
import * as supplierRepo from "../repositories/supplier.repo.js";
import * as familyRepo from "../repositories/assetFamily.repo.js";
import * as siteRepo from "../repositories/site.repo.js";
import * as logic from "../domain/reception.logic.js";

function toDateOnlyString(d: Date | null | undefined) {
  return d ? d.toISOString().split("T")[0] : null;
}

// ─── Types d'input ──────────────────────────────────────────

interface LineInput {
  familyId: string;
  designation: string;
  quantity: number;
  mode: string;
  unitCodes?: string[] | null;
  codePrefix?: string | null;
  allocations: Array<{ siteId: string; quantity: number }>;
}

interface CreateReceptionInput {
  supplierId: string;
  acquisitionDate: Date | null;
  invoiceRef?: string | null;
  deliveryNoteRef?: string | null;
  note?: string | null;
  createdById: string;
  lines: LineInput[];
}

// ─── Étape 1: Créer la réception en DRAFT ───────────────────

export async function createReception(input: CreateReceptionInput) {
  // 1. Validation métier
  logic.validateReceptionCreate({
    supplierId: input.supplierId,
    acquisitionDate: input.acquisitionDate,
    lines: input.lines,
    createdById: input.createdById,
  });

  // Vérifier les doublons de codes UNIT entre les lignes
  logic.validateNoDuplicateCodesAcrossLines(input.lines);

  return prisma.$transaction(async (tx) => {
    // 2. Vérifier que le user existe
    const user = await userRepo.findById(tx as any, input.createdById);
    if (!user) throw new DomainError("USER_NOT_FOUND");

    // 3. Vérifier que le fournisseur existe
    const supplier = await supplierRepo.findById(tx as any, input.supplierId);
    if (!supplier) throw new DomainError("SUPPLIER_NOT_FOUND");

    // 4. Vérifier que toutes les familles existent
    const familyIds = [...new Set(input.lines.map((l) => l.familyId))];
    for (const fId of familyIds) {
      const family = await familyRepo.findById(tx as any, fId);
      if (!family) throw new DomainError("ASSET_FAMILY_NOT_FOUND");
    }

    // 5. Vérifier que tous les sites existent
    const siteIds = [
      ...new Set(
        input.lines.flatMap((l) => l.allocations.map((a) => a.siteId))
      ),
    ];
    for (const sId of siteIds) {
      const site = await siteRepo.findById(tx as any, sId);
      if (!site) throw new DomainError("SITE_NOT_FOUND");
    }

    // 6. Vérifier que les codes UNIT n'existent pas déjà en base
    const allUnitCodes = input.lines
      .filter((l) => l.mode.toUpperCase() === "UNIT" && l.unitCodes)
      .flatMap((l) => l.unitCodes!.map((c) => c.trim()));

    if (allUnitCodes.length > 0) {
      const existingCodes = await repo.findExistingCodes(
        tx as any,
        allUnitCodes
      );
      if (existingCodes.length > 0) {
        throw new DomainError("ASSET_CODE_ALREADY_EXISTS");
      }
    }

    // 7. Générer le code de réception
    const count = await repo.countReceptions(tx as any);
    const year = input.acquisitionDate!.getFullYear();
    const receptionCode = logic.generateReceptionCode(count, year);

    // 8. Créer la réception
    const reception = await repo.create(tx as any, {
      code: receptionCode,
      supplierId: input.supplierId,
      acquisitionDate: input.acquisitionDate!,
      invoiceRef: input.invoiceRef ?? null,
      deliveryNoteRef: input.deliveryNoteRef ?? null,
      note: input.note ?? null,
      createdById: input.createdById,
    });

    // 9. Créer les lignes + allocations
    for (const lineInput of input.lines) {
      const mode = lineInput.mode.toUpperCase();

      const line = await repo.createLine(tx as any, {
        receptionId: reception.id,
        familyId: lineInput.familyId,
        designation: lineInput.designation.trim(),
        quantity: lineInput.quantity,
        mode,
        unitCodes:
          mode === "UNIT" && lineInput.unitCodes
            ? JSON.stringify(lineInput.unitCodes.map((c) => c.trim()))
            : null,
        codePrefix:
          mode === "SERIE" && lineInput.codePrefix
            ? lineInput.codePrefix.trim().toUpperCase()
            : null,
      });

      // Créer les allocations
      if (lineInput.allocations.length > 0) {
        await repo.createAllocations(
          tx as any,
          lineInput.allocations.map((a) => ({
            receptionLineId: line.id,
            siteId: a.siteId,
            quantity: a.quantity,
          }))
        );
      }
    }

    // 10. Retourner la réception complète
    const full = await repo.findById(tx as any, reception.id);
    return formatReception(full!);
  });
}

// ─── Étape 2: Générer les assets (DRAFT → COMPLETED) ───────

export async function generateReception(receptionId: string) {
  return prisma.$transaction(async (tx) => {
    // 1. Charger la réception
    const reception = await repo.findById(tx as any, receptionId);
    if (!reception) throw new DomainError("RECEPTION_NOT_FOUND", 404);

    if (reception.status !== "DRAFT") {
      throw new DomainError("RECEPTION_NOT_DRAFT");
    }

    const invoiceNumber = reception.invoiceRef ?? null;
    const acquisitionDate = reception.acquisitionDate;

    // 2. Pour chaque ligne, générer les codes et préparer les assets
    const allAssetsToCreate: Array<{
      code: string;
      name: string | null;
      familyId: string;
      receptionLineId: string;
      invoiceNumber: string | null;
    }> = [];

    // Map: lineId → liste de { code, siteId }
    const lineAssignments = new Map<
      string,
      Array<{ code: string; siteId: string }>
    >();

    for (const line of reception.lines) {
      let codes: string[];

      if (line.mode === "SERIE") {
        // Trouver le dernier numéro de séquence pour ce préfixe
        const maxSeq = await repo.findMaxCodeSequence(
          tx as any,
          line.codePrefix!
        );
        codes = logic.generateSerieCodes(
          line.codePrefix!,
          maxSeq,
          line.quantity
        );
      } else {
        // Mode UNIT: les codes sont déjà fournis
        codes = JSON.parse(line.unitCodes!) as string[];
      }

      // Vérifier une dernière fois que les codes n'existent pas
      const existingCodes = await repo.findExistingCodes(tx as any, codes);
      if (existingCodes.length > 0) {
        throw new DomainError("ASSET_CODE_ALREADY_EXISTS");
      }

      // Préparer les assets
      for (const code of codes) {
        allAssetsToCreate.push({
          code,
          name: line.designation,
          familyId: line.familyId,
          receptionLineId: line.id,
          invoiceNumber,
        });
      }

      // Distribuer les assets aux sites via les allocations
      const distribution = logic.distributeAssetsBySite(
        codes,
        line.allocations.map((a) => ({
          siteId: a.siteId,
          quantity: a.quantity,
        }))
      );
      lineAssignments.set(line.id, distribution);
    }

    // 3. Créer tous les assets en bulk
    await repo.createAssetsBulk(tx as any, allAssetsToCreate);

    // 4. Récupérer les IDs des assets créés (par code)
    const allCodes = allAssetsToCreate.map((a) => a.code);
    const createdAssets = await repo.findAssetsByCodes(tx as any, allCodes);
    const codeToId = new Map(createdAssets.map((a) => [a.code, a.id]));

    // 5. Créer les assignments en bulk
    const allAssignments: Array<{
      assetId: string;
      siteId: string;
      startDate: Date;
    }> = [];

    for (const [_lineId, distributions] of lineAssignments) {
      for (const dist of distributions) {
        const assetId = codeToId.get(dist.code);
        if (!assetId) {
          throw new DomainError("RECEPTION_GENERATE_INTERNAL_ERROR", 500);
        }
        allAssignments.push({
          assetId,
          siteId: dist.siteId,
          startDate: acquisitionDate,
        });
      }
    }

    await repo.createAssignmentsBulk(tx as any, allAssignments);

    // 6. Passer la réception en COMPLETED
    await repo.updateStatus(tx as any, receptionId, "COMPLETED", new Date());

    // 7. Retourner la réception mise à jour
    const updated = await repo.findById(tx as any, receptionId);
    return formatReception(updated!);
  });
}

// ─── Lecture ─────────────────────────────────────────────────

export async function listReceptions({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [receptions, total] = await Promise.all([
    repo.findAll(prisma, { skip, take }),
    repo.countAll(prisma),
  ]);

  return {
    items: receptions.map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      acquisitionDate: toDateOnlyString(r.acquisitionDate),
      invoiceRef: r.invoiceRef,
      deliveryNoteRef: r.deliveryNoteRef,
      supplier: r.supplier
        ? { id: r.supplier.id, name: r.supplier.name, code: r.supplier.code }
        : null,
      createdBy: r.createdBy
        ? { id: r.createdBy.id, name: r.createdBy.name }
        : null,
      linesCount: r._count?.lines ?? 0,
      createdAt: r.createdAt.toISOString(),
      generatedAt: r.generatedAt?.toISOString() ?? null,
    })),
    total,
    page,
    perPage,
  };
}

export async function getReceptionById(id: string) {
  const reception = await repo.findById(prisma, id);
  if (!reception) throw new DomainError("RECEPTION_NOT_FOUND", 404);

  return formatReception(reception);
}

// ─── Formatage ──────────────────────────────────────────────

function formatReception(
  r: NonNullable<Awaited<ReturnType<typeof repo.findById>>>
) {
  return {
    id: r.id,
    code: r.code,
    status: r.status,
    acquisitionDate: toDateOnlyString(r.acquisitionDate),
    invoiceRef: r.invoiceRef,
    deliveryNoteRef: r.deliveryNoteRef,
    note: r.note,
    supplier: {
      id: r.supplier.id,
      name: r.supplier.name,
    },
    createdBy: {
      id: r.createdBy.id,
      name: r.createdBy.name,
    },
    lines: r.lines.map((line) => ({
      id: line.id,
      familyId: line.familyId,
      familyName: line.family.name,
      familyCode: line.family.code,
      designation: line.designation,
      quantity: line.quantity,
      mode: line.mode,
      codePrefix: line.codePrefix,
      unitCodes: line.unitCodes ? JSON.parse(line.unitCodes) : null,
      allocations: line.allocations.map((a) => ({
        id: a.id,
        siteId: a.siteId,
        siteName: a.site.name,
        siteCode: a.site.code,
        quantity: a.quantity,
      })),
      generatedAssetsCount: line.assets.length,
    })),
    createdAt: r.createdAt.toISOString(),
    generatedAt: r.generatedAt?.toISOString() ?? null,
  };
}
