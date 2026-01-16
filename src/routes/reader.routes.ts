import { Router } from "express";
import * as controller from "../controllers/reader.controller.js";

const router = Router();

router.post("/", controller.createReader);
router.get("/", controller.listReaders);
router.get("/:id", controller.getReaderById);

export default router;
