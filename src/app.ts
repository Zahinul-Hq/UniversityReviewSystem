import express from "express";
import session from "express-session";

import { middlewareErrorHandler, middlewareLogResponse } from "./api/middleware.js";
import { PostgresSessionStore } from "./api/postgres-session-store.js";
import { config } from "./config.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { requireCompleteProfileForApi } from "./modules/auth/auth.session.js";
import { postsRouter } from "./modules/posts/posts.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { reviewsRouter } from "./modules/reviews/reviews.routes.js";
import { scoreSystemRouter } from "./modules/scoreSystem/scoreSystem.routes.js";
import { votesRouter } from "./modules/votes/votes.routes.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
export function createApp(options?: { publicDirectory?: string }) {
  const app = express();

  app.set("trust proxy", 1);

  app.use(middlewareLogResponse);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(
    session({
      store: new PostgresSessionStore(),
      name: config.session.name,
      secret: config.session.secret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: config.api.platform === "prod",
        maxAge: config.session.maxAge,
      },
    }),
  );

  app.use("/api", requireCompleteProfileForApi);

  app.get("/api", (_req, res) => {
    res.json({ status: "ok", service: "UniOpinion API" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/posts", postsRouter);
  app.use("/api/votes", votesRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/reviews", reviewsRouter);
  app.use("/api/scores", scoreSystemRouter);
  const publicDirectory =
    options?.publicDirectory ?? path.resolve(process.cwd(), "public");
  const reactIndexPath = path.join(publicDirectory, "spa", "index.html");
  const spaAssetsDirectory = path.join(publicDirectory, "spa", "assets");

  const sendSpaIndex = async (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    try {
      // Vercel pins packaged file mtimes, and Express 5's res.sendFile() forces
      // size+mtime ETags that collide across deploys when Vite emits same-length
      // hashed bundle names. Send the HTML directly without validators.
      const html = await readFile(reactIndexPath, "utf8");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.status(200).end(html);
    } catch (error) {
      next(error);
    }
  };

  const spaRoutes = [
    "/",
    "/posts",
    "/profile",
    "/write-review",
    "/university-reviews",
    "/rate-university",
    "/admin",
    "/check-email",
    "/check-reset-email",
    "/forgot-password",
    "/reset-password",
    "/complete-profile",
    "/verify-edu",
    "/about",
    "/rules",
    "/privacy",
    "/terms",
  ];

  const legacyHtmlRedirects: Record<string, string> = {
    "/index.html": "/",
    "/posts.html": "/posts",
    "/university-reviews.html": "/university-reviews",
    "/rate-university.html": "/rate-university",
    "/admin.html": "/admin",
    "/check-email.html": "/check-email",
    "/check-reset-email.html": "/check-reset-email",
    "/forgot-password.html": "/forgot-password",
    "/reset-password.html": "/reset-password",
    "/complete-profile.html": "/complete-profile",
    "/verify-edu.html": "/verify-edu",
  };

  for (const [legacyPath, cleanPath] of Object.entries(legacyHtmlRedirects)) {
    app.get(legacyPath, (req, res) => {
      const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      res.redirect(302, `${cleanPath}${query}`);
    });
  }

  for (const spaPath of spaRoutes) {
    app.get(spaPath, sendSpaIndex);
  }
  app.get("/spa/index.html", sendSpaIndex);

  app.use(
    "/spa/assets",
    express.static(spaAssetsDirectory, {
      immutable: true,
      maxAge: "1y",
    }),
  );
  app.use(express.static(publicDirectory, { index: false }));
  app.use(middlewareErrorHandler);

  return app;
}

const app = createApp();

export default app;
