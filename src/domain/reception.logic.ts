import { DomainError } from "../errors/DomainError.js";

// ─── Validation ─────────────────────────────────────────────

export function validateReceptionCreate(input: {
  supplierId: string;
  acquisitionDate: Date | null;
  lines: Array<{
    familyId: string;
    designation: string;
    quantity: number;
    mode: string;
    unitCodes?: string[] | null;
    codePrefix?: string | null;
    allocations: Array<{ siteId: string; quantity: number }>;
  }>;
  createdById: string;
}) {
  if (!input.supplierId) {
    throw new DomainError("RECEPTION_SUPPLIER_REQUIRED");
  }
  if (!input.acquisitionDate) {
    throw new DomainError("RECEPTION_ACQUISITION_DATE_REQUIRED");
  }
  if (!input.createdById) {
    throw new DomainError("RECEPTION_CREATED_BY_REQUIRED");
  }
  if (!input.lines || input.lines.length === 0) {
    throw new DomainError("RECEPTION_LINES_REQUIRED");
  }

  for (let i = 0; i < input.lines.length; i++) {
    validateLine(input.lines[i], i);
  }
}

function validateLine(
  line: {
    familyId: string;
    designation: string;
    quantity: number;
    mode: string;
    unitCodes?: string[] | null;
    codePrefix?: string | null;
    allocations: Array<{ siteId: string; quantity: number }>;
  },
  index: number
) {
  const label = `Line ${index + 1}`;

  if (!line.familyId) {
    throw new DomainError(`RECEPTION_LINE_FAMILY_REQUIRED`);
  }
  if (!line.designation || line.designation.trim().length < 2) {
    throw new DomainError(`RECEPTION_LINE_DESIGNATION_REQUIRED`);
  }
  if (!line.quantity || line.quantity < 1) {
    throw new DomainError(`RECEPTION_LINE_QUANTITY_INVALID`);
  }

  const mode = line.mode?.toUpperCase();
  if (mode !== "SERIE" && mode !== "UNIT") {
    throw new DomainError(`RECEPTION_LINE_MODE_INVALID`);
  }

  // Mode SERIE: codePrefix requis
  if (mode === "SERIE") {
    if (!line.codePrefix || line.codePrefix.trim().length < 2) {
      throw new DomainError(`RECEPTION_LINE_CODE_PREFIX_REQUIRED`);
    }
  }

  // Mode UNIT: unitCodes requis, et la taille doit matcher quantity
  if (mode === "UNIT") {
    if (!line.unitCodes || !Array.isArray(line.unitCodes)) {
      throw new DomainError(`RECEPTION_LINE_UNIT_CODES_REQUIRED`);
    }
    if (line.unitCodes.length !== line.quantity) {
      throw new DomainError(`RECEPTION_LINE_UNIT_CODES_COUNT_MISMATCH`);
    }
    // Vérifier que chaque code est non-vide
    for (const code of line.unitCodes) {
      if (!code || code.trim().length < 1) {
        throw new DomainError(`RECEPTION_LINE_UNIT_CODE_EMPTY`);
      }
    }
    // Vérifier les doublons dans les unitCodes de cette ligne
    const uniqueCodes = new Set(line.unitCodes.map((c) => c.trim()));
    if (uniqueCodes.size !== line.unitCodes.length) {
      throw new DomainError(`RECEPTION_LINE_UNIT_CODES_DUPLICATE`);
    }
  }

  // Allocations: la somme des quantités doit == quantity de la ligne
  validateAllocations(line.allocations, line.quantity);
}

function validateAllocations(
  allocations: Array<{ siteId: string; quantity: number }>,
  totalQuantity: number
) {
  if (!allocations || allocations.length === 0) {
    throw new DomainError("RECEPTION_LINE_ALLOCATIONS_REQUIRED");
  }

  let sum = 0;
  const seenSites = new Set<string>();

  for (const alloc of allocations) {
    if (!alloc.siteId) {
      throw new DomainError("RECEPTION_ALLOCATION_SITE_REQUIRED");
    }
    if (!alloc.quantity || alloc.quantity < 1) {
      throw new DomainError("RECEPTION_ALLOCATION_QUANTITY_INVALID");
    }
    if (seenSites.has(alloc.siteId)) {
      throw new DomainError("RECEPTION_ALLOCATION_DUPLICATE_SITE");
    }
    seenSites.add(alloc.siteId);
    sum += alloc.quantity;
  }

  if (sum !== totalQuantity) {
    throw new DomainError("RECEPTION_ALLOCATION_QUANTITY_MISMATCH");
  }
}

// ─── Code generation ────────────────────────────────────────

/**
 * Génère le code de réception: RCP-YYYY-NNN
 */
export function generateReceptionCode(
  existingCount: number,
  year: number = new Date().getFullYear()
): string {
  const seq = String(existingCount + 1).padStart(3, "0");
  return `RCP-${year}-${seq}`;
}

/**
 * Génère les codes pour les assets en mode SERIE.
 * Ex: prefix="LAPTOP", startSeq=4, quantity=3 → ["LAPTOP-004","LAPTOP-005","LAPTOP-006"]
 */
export function generateSerieCodes(
  prefix: string,
  startSequence: number,
  quantity: number
): string[] {
  const codes: string[] = [];
  for (let i = 0; i < quantity; i++) {
    const seq = String(startSequence + i + 1).padStart(3, "0");
    codes.push(`${prefix}-${seq}`);
  }
  return codes;
}

/**
 * Distribue les assets (par leurs codes) selon les allocations.
 * Retourne un tableau de { code, siteId }.
 */
export function distributeAssetsBySite(
  codes: string[],
  allocations: Array<{ siteId: string; quantity: number }>
): Array<{ code: string; siteId: string }> {
  const result: Array<{ code: string; siteId: string }> = [];
  let offset = 0;

  for (const alloc of allocations) {
    for (let i = 0; i < alloc.quantity; i++) {
      result.push({
        code: codes[offset],
        siteId: alloc.siteId,
      });
      offset++;
    }
  }

  return result;
}

// ─── Cross-line validation (doublons entre lignes UNIT) ─────

/**
 * Vérifie qu'il n'y a pas de doublons entre les unitCodes de toutes les lignes.
 */
export function validateNoDuplicateCodesAcrossLines(
  lines: Array<{
    mode: string;
    unitCodes?: string[] | null;
    codePrefix?: string | null;
  }>
) {
  const allCodes = new Set<string>();

  for (const line of lines) {
    if (line.mode?.toUpperCase() === "UNIT" && line.unitCodes) {
      for (const code of line.unitCodes) {
        const trimmed = code.trim();
        if (allCodes.has(trimmed)) {
          throw new DomainError("RECEPTION_DUPLICATE_ASSET_CODE_ACROSS_LINES");
        }
        allCodes.add(trimmed);
      }
    }
  }
}