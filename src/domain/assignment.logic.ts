import { DomainError } from "../errors/DomainError.js";

export function validateDates(startDate: Date, endDate: Date | null) {
  if (endDate && endDate <= startDate) {
    throw new DomainError("INVALID_ASSIGNMENT_DATES");
  }
}

