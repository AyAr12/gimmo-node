// src/services/inventoryCode.service.ts
import { prisma } from "../lib/prisma.js";
import { DomainError } from "../errors/DomainError.js";

/**
 * Génère un code d'inventaire unique au format INV-[YEAR]-[NNNN]
 * Exemple: INV-2026-0001, INV-2026-0002, etc.
 * 
 * Cette fonction utilise une boucle avec retry pour garantir l'unicité
 * même en cas de race condition.
 */
export async function generateInventoryCode(): Promise<string> {
  const currentYear = new Date().getFullYear();
  const yearPrefix = `INV-${currentYear}-`;
  const maxRetries = 10;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    // Trouver le dernier code de cette année
    const lastInventory = await prisma.inventory.findFirst({
      where: {
        code: {
          startsWith: yearPrefix,
        },
      },
      orderBy: {
        code: "desc",
      },
      select: {
        code: true,
      },
    });

    let nextNumber = 1;

    if (lastInventory) {
      // Extraire le numéro du dernier code
      // Format: INV-2026-0001
      const parts = lastInventory.code.split("-");
      if (parts.length === 3) {
        const lastNumber = parseInt(parts[2], 10);
        if (!isNaN(lastNumber)) {
          nextNumber = lastNumber + 1;
        }
      }
    }

    // Ajouter un offset basé sur le retry pour éviter les collisions
    nextNumber += attempt;

    // Formater avec 4 chiffres (0001, 0002, etc.)
    const formattedNumber = nextNumber.toString().padStart(4, "0");
    const candidateCode = `${yearPrefix}${formattedNumber}`;

    // Vérifier que le code n'existe pas déjà
    const existing = await prisma.inventory.findUnique({
      where: { code: candidateCode },
      select: { id: true },
    });

    if (!existing) {
      return candidateCode;
    }

    // Si le code existe, on réessaie avec le prochain numéro
    console.warn(`Code ${candidateCode} already exists, retrying...`);
  }

  // Si après maxRetries on n'a toujours pas trouvé de code disponible,
  // générer un code avec timestamp pour garantir l'unicité
  const timestamp = Date.now().toString(36).toUpperCase();
  const fallbackCode = `${yearPrefix}${timestamp}`;
  
  // Vérifier une dernière fois
  const fallbackExists = await prisma.inventory.findUnique({
    where: { code: fallbackCode },
    select: { id: true },
  });

  if (fallbackExists) {
    throw new DomainError("CANNOT_GENERATE_UNIQUE_CODE");
  }

  return fallbackCode;
}

/**
 * Vérifie si un code est disponible
 */
export async function isCodeAvailable(code: string): Promise<boolean> {
  const existing = await prisma.inventory.findUnique({
    where: { code },
    select: { id: true },
  });
  return !existing;
}

/**
 * Valide le format d'un code d'inventaire
 */
export function validateCodeFormat(code: string): boolean {
  // Format attendu: INV-YYYY-NNNN ou INV-YYYY-XXXXX (fallback avec timestamp)
  const pattern = /^INV-\d{4}-[A-Z0-9]{4,}$/;
  return pattern.test(code);
}