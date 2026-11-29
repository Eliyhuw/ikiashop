import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { privacyPolicyHtml, supportPageHtml } from "../privacy-page";

export const app = express();

function setupApp() {
  app.use(createCorsMiddleware());

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));


  // Page publique exigée par l'App Store (URL de confidentialité) : https://<votre-api>/api/privacy
  app.get("/api/privacy", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("html").send(privacyPolicyHtml);
  });

  app.get("/api/support", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.type("html").send(supportPageHtml);
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );
}

setupApp();

async function startServer() {
  const server = createServer(app);
  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, () => {
    console.log("[api] server listening");
  });
}

if (!process.env.VERCEL) {
  startServer().catch(() => {
    console.error("[api] server failed to start");
  });
}

export default app;
