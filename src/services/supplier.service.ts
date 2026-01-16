import * as repo from "../repositories/supplier.repo.js";
import * as logic from "../domain/supplier.logic.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export function createSupplier(input: any) {
  logic.validateSupplier(input);

  return repo.create(prisma, input);
}

export async function listSuppliers({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [suppliers, total] = await Promise.all([
    repo.findAllWithAssetsCount(prisma, { skip, take }),
    prisma.supplier.count(),
  ]);

  return {
    items: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      contact: s.contact,
      email: s.email,
      phone: s.phone,
      address: s.address,
      createdAt: s.createdAt,
      assetsCount: s._count.assets,
    })),
    total,
    page,
    perPage,
  };
}

export async function getSupplierById(id: string) {
  const supplier = await repo.findByIdWithAssets(prisma, id);
  if (!supplier) throw new DomainError("SUPPLIER_NOT_FOUND", 404);
  return supplier;
}

export async function updateSupplier(id: string, input: any) {
  logic.validateSupplier(input);

  const supplier = await repo.findById(prisma, id);
  if (!supplier) throw new DomainError("SUPPLIER_NOT_FOUND", 404);

  return repo.update(prisma, id, input);
}
