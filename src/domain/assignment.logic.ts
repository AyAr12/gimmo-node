import { DomainError } from "../errors/DomainError.js";

export function validateDates(startDate: Date, endDate: Date | null) {
  if (endDate && endDate <= startDate) {
    throw new DomainError("INVALID_ASSIGNMENT_DATES");
  }
}

// NOUVEAU: Vérifier que le site est une feuille (pas d'enfants)
export function validateSiteIsLeaf(hasChildren: boolean) {
  if (hasChildren) {
    throw new DomainError("SITE_HAS_CHILDREN");
  }
}
