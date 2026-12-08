import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import { createServer } from "http";
import { publicPlatformScript } from "./publicConfig";
import { serveStatic, setupVite } from "./vite";
import { loadAuth } from "../api/middleware";
import { createAuthRouter } from "../api/authRoutes";
import { createClinicalRouter } from "../api/clinicalRoutes";
import { createWorkspaceRouter } from "../api/workspaceRoutes";
import { createAdminRouter, createPublicRouter } from "../api/publicAndAdminRoutes";
import { createCompatRouter } from "../api/compatRoutes";
import { startScheduledJobs } from "../api/jobs";

export function createLipiApp() {
  const app = express();
  app.set("trust proxy", 1);

  // Request ID & Security headers (Preview iframe compatible: no X-Frame-Options DENY)
  app.use((req, res, next) => {
    req.reqId = crypto.randomUUID().slice(0, 12);
    res.setHeader("X-Request-Id", req.reqId);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "microphone=(self), camera=(self)");
    next();
  });

  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ limit: "25mb", extended: true }));

  // Health & Platform config
  app.get("/api/health", (_req, res) => res.json({ status: "ok", app: "Lipi" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  // Load session & tenant context
  app.use(loadAuth);

  // Lipi REST JSON API v1
  app.use("/api/v1/auth", createAuthRouter());
  app.use("/api/v1/public", createPublicRouter());
  app.use("/api/v1/admin", createAdminRouter());
  app.use("/api/v1", createClinicalRouter());
  app.use("/api/v1", createWorkspaceRouter());
  app.use("/api/v1", createCompatRouter());

  // 404 JSON for unknown /api routes
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "API route not found." } });
  });

  return app;
}

async function startServer() {
  const app = createLipiApp();
  const server = createServer(app);

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  startScheduledJobs();

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Lipi server listening on port ${port}`));
}

const isEntry =
  process.argv[1]?.endsWith("index.ts") ||
  process.argv[1]?.endsWith("index.js") ||
  process.env.LIPI_START_SERVER === "true";

if (isEntry) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
