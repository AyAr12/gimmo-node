import { DomainError } from "../errors/DomainError.js";

const INVENTORY_TYPES = new Set(["GLOBAL", "BY_SITE", "BY_FAMILY"]);

export function validateInventoryType(type: string) {
  if (!type || !INVENTORY_TYPES.has(type)) {
    throw new DomainError("INVALID_INVENTORY_TYPE");
  }
}

export function normalizeInventoryInput(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById: string;
}) {
  // Normalisations “soft” (sans toucher à Prisma)
  return {
    ...input,
    code: input.code?.trim(),
    type: input.type?.trim().toUpperCase(),
    createdById: input.createdById?.trim(),
  };
}

export function validateInventoryDates(input: {
  startDate: Date | null;
  plannedEndDate: Date | null;
}) {
  if (!input.startDate) {
    throw new DomainError("INVENTORY_START_DATE_REQUIRED");
  }

  if (input.plannedEndDate && input.plannedEndDate < input.startDate) {
    throw new DomainError("PLANNED_END_BEFORE_START");
  }
}

export function validateInventoryCreate(input: {
  code: string;
  type: string;
  startDate: Date | null;
  plannedEndDate: Date | null;
  createdById: string;
}) {
  if (!input.createdById) {
    throw new DomainError("INVENTORY_CREATED_BY_REQUIRED");
  }

  validateInventoryType(input.type);
  validateInventoryDates(input);
}
