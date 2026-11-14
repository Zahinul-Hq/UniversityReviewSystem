import express from "express";
import session from "express-session";

import { middlewareErrorHandler, middlewareLogResponse } from "./api/middleware.js";
import { PostgresSessionStore } from "./api/postgres-session-store.js";
import { config } from "./config.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { reviewsRouter } from "./modules/reviews/reviews.routes.js";

export function createApp() {
  const app = express();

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

  app.use("/api/auth", authRouter);
  app.use("/api/reviews", reviewsRouter);
  app.use("/app", express.static("./src/view"));
  app.use(middlewareErrorHandler);

  return app;
}
