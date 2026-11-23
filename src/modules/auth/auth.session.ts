import type { NextFunction, Request, Response } from "express";
import type { SessionUser } from "./auth.types.js";

declare module "express-session" {
  interface SessionData {
    user?: SessionUser;
  }
}

const ALLOWED_INCOMPLETE_PROFILE_API_ROUTES = new Set([
  "GET /auth/me",
  "POST /auth/logout",
  "GET /auth/university-departments",
  "POST /auth/complete-profile",
  "POST /auth/forgot-password",
  "POST /auth/verify-reset-token",
  "POST /auth/reset-password",
]);

export function requireCompleteProfileForApi(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.session?.user || req.session.user.isProfileComplete) {
    next();
    return;
  }

  const normalizedPath =
    req.path.length > 1 && req.path.endsWith("/")
      ? req.path.slice(0, -1)
      : req.path;

  if (
    ALLOWED_INCOMPLETE_PROFILE_API_ROUTES.has(
      `${req.method.toUpperCase()} ${normalizedPath}`,
    )
  ) {
    next();
    return;
  }

  res.status(403).json({
    error: "Complete your profile to continue",
    code: "PROFILE_INCOMPLETE",
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session?.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (req.session.user.role !== "admin") {
    res.status(403).json({ error: "Forbidden: Admin privileges required" });
    return;
  }
  
  next();
}
export async function establishSession(
  req: Request,
  user: SessionUser,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  req.session.user = user;

  await new Promise<void>((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}
