import express from "express";
const router = express.Router();

router.get("/", (req, res) => {
  res.send("Get all assetsDetections");
});

router.post("/", (req, res) => {
  res.send("Create a new assetsDetection");
});

router.get("/:id", (req, res) => {
  res.send(`Get assetsDetection with ID ${req.params.id}`);
});

router.put("/:id", (req, res) => {
  res.send(`Update assetsDetection with ID ${req.params.id}`);
});

router.delete("/:id", (req, res) => {
  res.send(`Delete assetsDetection with ID ${req.params.id}`);
});

export default router;
