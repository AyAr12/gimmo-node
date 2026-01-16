import { DomainError } from "../errors/DomainError.js";

export function normalizeReaderInput(input: {
  code: string;
  name: string;
  locationId: string;
}) {
  return {
    ...input,
    code: input.code?.trim().toUpperCase(),
    name: input.name?.trim(),
    locationId: input.locationId?.trim(),
  };
}

export function validateReaderCode(code: string) {
  if (!code || code.length < 2) {
    throw new DomainError("INVALID_READER_CODE");
  }
}

export function validateReaderName(name: string) {
  if (!name || name.length < 2) {
    throw new DomainError("INVALID_READER_NAME");
  }
}

export function validateReaderLocation(locationId: string) {
  if (!locationId) {
    throw new DomainError("READER_LOCATION_REQUIRED");
  }
}

export function validateReaderCreate(input: {
  code: string;
  name: string;
  locationId: string;
}) {
  validateReaderCode(input.code);
  validateReaderName(input.name);
  validateReaderLocation(input.locationId);
}
