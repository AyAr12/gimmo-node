import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";
import * as repo from "../repositories/reader.repo.js";
import * as siteRepo from "../repositories/site.repo.js";
import {
  normalizeReaderInput,
  validateReaderCreate,
} from "../domain/reader.logic.js";

export async function createReader(input: {
  code: string;
  name: string;
  locationId: string;
}) {
  const normalized = normalizeReaderInput(input);
  validateReaderCreate(normalized);

  return prisma.$transaction(async (tx) => {
    const existing = await repo.findByCode(tx, normalized.code);
    if (existing) {
      throw new DomainError("READER_CODE_ALREADY_EXISTS");
    }

    const site = await siteRepo.findById(tx, normalized.locationId);
    if (!site) {
      throw new DomainError("SITE_NOT_FOUND");
    }

    const created = await repo.create(tx, normalized);

    return {
      id: created.id,
      code: created.code,
      name: created.name,
      location: { id: site.id, name: site.name, code: site.code },
      createdAt: created.createdAt.toISOString(),
    };
  });
}

export async function listReaders({ page = 1, perPage = 10 } = {}) {
  const skip = (page - 1) * perPage;
  const take = perPage;

  const [readers, total] = await Promise.all([
    repo.findAll(prisma, { skip, take }),
    prisma.reader.count(),
  ]);

  return {
    items: readers.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      location: r.location
        ? { id: r.location.id, name: r.location.name, code: r.location.code }
        : null,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    perPage,
  };
}

export async function getReaderById(id: string) {
  const reader = await repo.findById(prisma, id);
  if (!reader) throw new DomainError("READER_NOT_FOUND", 404);

  return {
    id: reader.id,
    code: reader.code,
    name: reader.name,
    location: reader.location
      ? {
          id: reader.location.id,
          name: reader.location.name,
          code: reader.location.code,
        }
      : null,
    createdAt: reader.createdAt.toISOString(),
  };
}
