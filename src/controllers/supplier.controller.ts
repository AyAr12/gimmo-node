import type { Request, Response, NextFunction } from "express";
import * as service from "../services/supplier.service.js";

export async function createSupplier(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const supplier = await service.createSupplier(req.body);
    res.status(201).json(supplier);
  } catch (err) {
    next(err);
  }
}

export async function listSuppliers(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // Pagination parameters
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const suppliers = await service.listSuppliers({ page, perPage });
    res.json(suppliers);
  } catch (err) {
    next(err);
  }
}

export async function getSupplierById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Supplier ID is required" });
      return;
    }
    const supplier = await service.getSupplierById(req.params.id);
    res.json(supplier);
  } catch (err) {
    next(err);
  }
}

export async function updateSupplier(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Supplier ID is required" });
      return;
    }
    const supplier = await service.updateSupplier(req.params.id, req.body);
    res.json(supplier);
  } catch (err) {
    next(err);
  }
}
