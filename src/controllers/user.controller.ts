import type { Request, Response, NextFunction } from "express";
import * as service from "../services/user.service.js";

export async function createUser(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const user = await service.createUser(req.body);
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
}

export async function listUsers(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const users = await service.listUsers();
    res.json(users);
  } catch (err) {
    next(err);
  }
}

export async function getUserById(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "User ID is required" });
      return;
    }
    const user = await service.getUserById(req.params.id);
    res.json(user);
  } catch (err) {
    next(err);
  }
}

export async function updateUser(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.params.id) {
      res.status(400).json({ error: "User ID is required" });
      return;
    }
    const user = await service.updateUser(req.params.id, req.body);
    res.json(user);
  } catch (err) {
    next(err);
  }
}
