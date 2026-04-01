import * as repo from "../repositories/user.repo.js";
import * as logic from "../domain/user.logic.js";
import { DomainError } from "../errors/DomainError.js";
import { prisma } from "../lib/prisma.js";

export function createUser(input: any) {
  logic.validateUser(input);

  return repo.create(prisma, input);
}

export async function listUsers() {
  const users = await repo.findAll(prisma);

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
  }));
}

export async function getUserById(id: string) {
  const user = await repo.findById(prisma, id);
  if (!user) throw new DomainError("USER_NOT_FOUND", 404);
  return user;
}

export async function updateUser(id: string, input: any) {
  logic.validateUser(input);

  const user = await repo.findById(prisma, id);
  if (!user) throw new DomainError("USER_NOT_FOUND", 404);

  return repo.update(prisma, id, input);
}
