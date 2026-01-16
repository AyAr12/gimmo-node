import { DomainError } from "../errors/DomainError.js";

export async function ensureNoCycle(
  getParentId: (id: string) => Promise<string | null>,
  parentId: string
) {
  let current: string | null = parentId;
  const visited = new Set<string>();

  while (current) {
    if (visited.has(current)) {
      throw new DomainError("FAMILY_HIERARCHY_CYCLE");
    }
    visited.add(current);
    current = await getParentId(current);
  }
}
