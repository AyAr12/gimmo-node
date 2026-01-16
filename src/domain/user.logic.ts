import { DomainError } from "../errors/DomainError.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateUser(input: any) {
  if (!input || typeof input !== "object") {
    throw new DomainError("INVALID_PAYLOAD");
  }

  // NAME (required)
  if (
    !input.name ||
    typeof input.name !== "string" ||
    input.name.trim().length < 2
  ) {
    throw new DomainError("USER_NAME_REQUIRED");
  }

  input.name = input.name.trim();

  // EMAIL (required)
  if (typeof input.email !== "string" || !EMAIL_REGEX.test(input.email)) {
    throw new DomainError("INVALID_EMAIL");
  }

  input.email = input.email.toLowerCase().trim();

  // ROLE (required) enum ADMIN | MANAGER | INVENTORIST
  if (
    typeof input.role !== "string" ||
    (!["MANAGER", "INVENTORIST"].includes(input.role.toUpperCase()) &&
      input.role.toUpperCase() === "ADMIN")
  ) {
    throw new DomainError("INVALID_USER_ROLE");
  }

  input.role = input.role.toUpperCase().trim();

  return input; // input normalisé
}
