import { DomainError } from "../errors/DomainError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PHONE_REGEX = /^[+]?[\d\s().-]{6,20}$/;

export function validateSupplier(input: any) {
  if (!input || typeof input !== "object") {
    throw new DomainError("INVALID_PAYLOAD");
  }

  // NAME (required)
  if (
    !input.name ||
    typeof input.name !== "string" ||
    input.name.trim().length < 2
  ) {
    throw new DomainError("SUPPLIER_NAME_REQUIRED");
  }

  input.name = input.name.trim();

  // CODE (optional)
  if (input.code !== undefined) {
    if (typeof input.code !== "string" || input.code.trim().length < 2) {
      throw new DomainError("INVALID_SUPPLIER_CODE");
    }
    input.code = input.code.trim().toUpperCase();
  }

  // CONTACT (optional)
  if (input.contact !== undefined) {
    if (typeof input.contact !== "string" || input.contact.trim().length < 2) {
      throw new DomainError("INVALID_CONTACT");
    }
    input.contact = input.contact.trim();
  }

  // EMAIL (optional)
  if (input.email !== undefined) {
    if (typeof input.email !== "string" || !EMAIL_REGEX.test(input.email)) {
      throw new DomainError("INVALID_EMAIL");
    }
    input.email = input.email.toLowerCase().trim();
  }

  // PHONE (optional)
  if (input.phone !== undefined) {
    if (typeof input.phone !== "string" || !PHONE_REGEX.test(input.phone)) {
      throw new DomainError("INVALID_PHONE");
    }
    input.phone = input.phone.trim();
  }

  // ADDRESS (optional)
  if (input.address !== undefined) {
    if (typeof input.address !== "string" || input.address.trim().length < 5) {
      throw new DomainError("INVALID_ADDRESS");
    }
    input.address = input.address.trim();
  }

  return input; // input normalisé
}
