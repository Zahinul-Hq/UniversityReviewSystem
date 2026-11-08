import express from "express";
import session from "express-session";

import { middlewareErrorHandler, middlewareLogResponse } from "./api/middleware.js";
import { config } from "./config.js";
import { authRouter } from "./modules/auth/auth.routes.js";

export function createApp() {
  const app = express();

  app.use(middlewareLogResponse);
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use(
    session({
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
  app.use("/app", express.static("./src/app"));
  app.use(middlewareErrorHandler);

  return app;
}
