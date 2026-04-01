export function toActiveInventoryDTO(inv: any) {
  return {
    id: inv.id,
    code: inv.code,
    type: inv.type,
    startDate: inv.startDate,
    plannedEndDate: inv.plannedEndDate ?? null,
    actualEndDate: inv.actualEndDate ?? null,
    sitesCount: inv.readerSites?.length ?? 0,
  };
}

export function toSiteDTO(site: any) {
  return {
    id: site.id,
    code: site.code,
    name: site.name,
  };
}

// NOUVEAU: DTO pour site feuille avec assets
export function toLeafSiteWithAssetsDTO(site: any) {
  return {
    id: site.id,
    code: site.code,
    name: site.name,
    assets: site.assignments.map((assignment: any) => ({
      id: assignment.asset.id,
      code: assignment.asset.code,
      name: assignment.asset.name,
      family: assignment.asset.family
        ? {
            id: assignment.asset.family.id,
            code: assignment.asset.family.code,
            name: assignment.asset.family.name,
          }
        : null,
      imageUrl: assignment.asset.images?.[0]?.path ?? null,
    })),
    assetsCount: site.assignments.length,
  };
}
