import express from "express";
import cors from "cors";
import morgan from "morgan";
import { errorMiddleware } from "./middlewares/error.middleware.js";

// Import all API routes
import apiRoutes from "./routes/index.js";

export function createApp() {
  const app = express();

  // Globals Middlewares
  app.use(cors({ origin: "*" }));
  app.use(express.json());
  app.use(morgan("dev"));

  // API Routes
  app.use("/api", apiRoutes);

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Errors Middleware (ALWAYS LAST)
  app.use(errorMiddleware);

  return app;
}
