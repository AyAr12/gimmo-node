import type { Request, Response, NextFunction } from "express";
import { DomainError } from "../errors/DomainError.js";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // Erreur métier contrôlée
  if (err instanceof DomainError) {
    return res.status(err.status).json({
      error: err.code,
    });
  }

  // Erreur inconnue → log + 500
  console.error("Unhandled error:", err);

  return res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
  });
}
