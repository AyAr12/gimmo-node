import express from "express";
const router = express.Router();

router.get("/", (req, res) => {
  res.send("Get all inventoryReaderSites");
});

router.post("/", (req, res) => {
  res.send("Create a new inventoryReaderSite");
});

router.get("/:id", (req, res) => {
  res.send(`Get inventoryReaderSite with ID ${req.params.id}`);
});

router.put("/:id", (req, res) => {
  res.send(`Update inventoryReaderSite with ID ${req.params.id}`);
});

router.delete("/:id", (req, res) => {
  res.send(`Delete inventoryReaderSite with ID ${req.params.id}`);
});

export default router;
