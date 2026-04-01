import { DomainError } from "../errors/DomainError.js";

export async function ensureNoCycle(
  getParentId: (id: string) => Promise<string | null>,
  parentId: string,
  forbiddenId?: string
) {
  let current: string | null = parentId;
  const visited = new Set<string>();

  while (current) {
    // Empêche de créer un cycle du type: node -> ... -> forbiddenId
    if (forbiddenId && current === forbiddenId) {
      throw new DomainError("FAMILY_HIERARCHY_CYCLE");
    }

    // Détecte une DB déjà corrompue (cycle existant dans la chaîne)
    if (visited.has(current)) {
      throw new DomainError("FAMILY_HIERARCHY_CYCLE");
    }

    visited.add(current);
    current = await getParentId(current);
  }
}
