import { DomainError } from "../errors/DomainError.js";

export async function ensureNoCycle(
  getParentId: (siteId: string) => Promise<string | null>,
  parentId: string
) {
  let current: string | null = parentId;
  const visited = new Set<string>();

  while (current) {
    if (visited.has(current)) {
      throw new DomainError("SITE_HIERARCHY_CYCLE");
    }
    visited.add(current);
    current = await getParentId(current);
  }
}
