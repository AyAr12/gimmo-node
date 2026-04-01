// src/controllers/inventoryCode.controller.ts
import type { Request, Response, NextFunction } from "express";
import * as codeService from "../services/inventoryCode.service.js";

export async function generateCode(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const code = await codeService.generateInventoryCode();
    res.json({ code });
  } catch (err) {
    next(err);
  }
}

export async function checkCodeAvailability(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const { code } = req.params;
    if (!code) {
      res.status(400).json({ error: "Code is required" });
      return;
    }

    const available = await codeService.isCodeAvailable(code);
    res.json({ code, available });
  } catch (err) {
    next(err);
  }
}