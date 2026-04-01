import { DomainError } from "../errors/DomainError.js";

const VALID_CONDITIONS = [1, 2, 3];
const VALID_MODES = ["RFID", "BARCODE"];

export function validateDetectionMode(mode: string) {
  if (!mode || !VALID_MODES.includes(mode.toUpperCase())) {
    throw new DomainError("INVALID_DETECTION_MODE");
  }
}

export function validateCondition(
  condition: number | null | undefined,
  mode: string
) {
  const normalizedMode = mode.toUpperCase();

  // En mode BARCODE, la condition est requise
  if (normalizedMode === "BARCODE") {
    if (condition === undefined || condition === null) {
      throw new DomainError("CONDITION_REQUIRED_FOR_BARCODE");
    }
    if (!VALID_CONDITIONS.includes(condition)) {
      throw new DomainError("INVALID_CONDITION_VALUE");
    }
  }
}

export function validateDetectionInput(input: {
  mode: string;
  condition?: number | null;
}) {
  validateDetectionMode(input.mode);
  validateCondition(input.condition, input.mode);
}

export function normalizeDetectionInput(input: {
  inventoryId: string;
  assetId: string;
  siteId: string;
  readerId?: string | null;
  mode: string;
  condition?: number | null;
}) {
  const normalizedMode = input.mode.toUpperCase().trim() as "RFID" | "BARCODE";

  return {
    ...input,
    mode: normalizedMode,
    // En mode RFID, forcer condition à null
    condition: normalizedMode === "RFID" ? null : input.condition,
  };
}
