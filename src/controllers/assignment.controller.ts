import type { Request, Response, NextFunction } from "express";
import * as service from "../services/assignment.service.js";

export async function createAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const assignment = await service.createAssignment({
      assetId: req.body.assetId,
      siteId: req.body.siteId,
      startDate: new Date(req.body.startDate),
    });

    res.status(201).json(assignment);
  } catch (err) {
    next(err);
  }
}

export async function endAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "Assignment ID is required" });
      return;
    }
    const assignment = await service.endAssignment(
      req.params.id,
      new Date(req.body.endDate)
    );

    res.json(assignment);
  } catch (err) {
    next(err);
  }
}

export async function getAssignmentsByAsset(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const assignments = await service.getAssignmentsByAsset(req.params.assetId!);
    res.json(assignments);
  } catch (err) {
    next(err);
  }
}
