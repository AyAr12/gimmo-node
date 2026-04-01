import express from "express";
import cors from "cors";
import morgan from "morgan";
import { errorMiddleware } from "./middlewares/error.middleware.js";

// Import all API routes
import apiRoutes from "./routes/index.js";
import path from "path";

export function createApp() {
  const app = express();

  // Globals Middlewares
  app.use(cors({ origin: "*" }));
  app.use(express.json());
  app.use(morgan("dev"));
  // Static uploads with explicit headers
  app.use(
    "/uploads",
    express.static(path.resolve(process.cwd(), "uploads"), {
      etag: false, // debug-friendly (tu peux remettre true après)
      lastModified: true,
      setHeaders(res, filePath) {
        // CORS for static files (safe)
        res.setHeader("Access-Control-Allow-Origin", "*");

        // Avoid weird caching while debugging mosaic issues
        res.setHeader("Cache-Control", "no-store");

        // (optionnel) empêche certains sniffing bizarres
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    })
  );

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
