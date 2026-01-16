import type { Request, Response, NextFunction } from "express";
import * as service from "../services/reader.service.js";

export async function createReader(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const reader = await service.createReader({
      code: req.body.code,
      name: req.body.name,
      locationId: req.body.locationId,
    });

    res.status(201).json(reader);
  } catch (err) {
    next(err);
  }
}

export async function listReaders(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const readers = await service.listReaders({ page, perPage });
    res.json(readers);
  } catch (err) {
    next(err);
  }
}

export async function getReaderById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Reader ID is required" });
      return;
    }
    const reader = await service.getReaderById(req.params.id);
    res.json(reader);
  } catch (err) {
    next(err);
  }
}
