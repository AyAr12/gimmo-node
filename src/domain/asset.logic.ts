import { DomainError } from "../errors/DomainError.js";

export function validateAssetCode(code: string) {
  if (!code || code.length < 3) {
    throw new DomainError("INVALID_ASSET_CODE");
  }
}
