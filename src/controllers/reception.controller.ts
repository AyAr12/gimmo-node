import type { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import * as service from "../services/reception.service.js";
import { parseDateOnly } from "../lib/utils.js";

// ─── Template download ──────────────────────────────────────

const TEMPLATE_PATH = path.resolve(
  process.cwd(),
  "templates",
  "reception_import_template.xlsx"
);

export function downloadTemplate(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!fs.existsSync(TEMPLATE_PATH)) {
      res.status(404).json({ error: "TEMPLATE_NOT_FOUND" });
      return;
    }

    res.download(TEMPLATE_PATH, "reception_import_template.xlsx");
  } catch (err) {
    next(err);
  }
}

export async function createReception(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const reception = await service.createReception({
      supplierId: req.body.supplierId,
      acquisitionDate: req.body.acquisitionDate
        ? parseDateOnly(req.body.acquisitionDate)
        : null,
      invoiceRef: req.body.invoiceRef ?? null,
      deliveryNoteRef: req.body.deliveryNoteRef ?? null,
      note: req.body.note ?? null,
      createdById: req.body.createdById,
      lines: (req.body.lines || []).map((line: any) => ({
        familyId: line.familyId,
        designation: line.designation,
        quantity: Number(line.quantity),
        mode: line.mode,
        unitCodes: line.unitCodes ?? null,
        codePrefix: line.codePrefix ?? null,
        allocations: (line.allocations || []).map((a: any) => ({
          siteId: a.siteId,
          quantity: Number(a.quantity),
        })),
      })),
    });

    res.status(201).json(reception);
  } catch (err) {
    next(err);
  }
}

export async function generateReception(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Reception ID is required" });
      return;
    }

    const reception = await service.generateReception(req.params.id);
    res.json(reception);
  } catch (err) {
    next(err);
  }
}

export async function listReceptions(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const perPage = parseInt(req.query.perPage as string) || 10;

    const receptions = await service.listReceptions({ page, perPage });
    res.json(receptions);
  } catch (err) {
    next(err);
  }
}

export async function getReceptionById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Reception ID is required" });
      return;
    }

    const reception = await service.getReceptionById(req.params.id);
    res.json(reception);
  } catch (err) {
    next(err);
  }
}
