import type { NextFunction, Request, Response } from "express";

import { eduVerificationService } from "./edu-verification.service.js";
import type { RequestEduVerificationInput } from "./edu-verification.types.js";

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

export async function eduVerificationStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const status = await eduVerificationService.getStatus(
      req.session.user!.userId,
    );

    if (req.session.user && req.session.user.isVerified !== status.isVerified) {
      req.session.user.isVerified = status.isVerified;
      await saveSession(req);
    }

    res.status(200).json(status);
  } catch (error) {
    next(error);
  }
}

export async function requestEduVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Institutional email address is required" });
      return;
    }

    const { eduMailAddress } = req.body as Partial<RequestEduVerificationInput>;
    if (typeof eduMailAddress !== "string") {
      res.status(400).json({ error: "Institutional email address is required" });
      return;
    }

    const result = await eduVerificationService.requestVerification(
      req.session.user!.userId,
      eduMailAddress,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function inspectEduVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Verification token is required" });
      return;
    }

    const { token } = req.body as { token?: unknown };
    if (typeof token !== "string") {
      res.status(400).json({ error: "Verification token is required" });
      return;
    }

    const result = await eduVerificationService.inspectToken(token);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function confirmEduVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Verification token is required" });
      return;
    }

    const { token } = req.body as { token?: unknown };
    if (typeof token !== "string") {
      res.status(400).json({ error: "Verification token is required" });
      return;
    }

    const result = await eduVerificationService.confirmToken(token);
    const isCurrentSessionUser = Boolean(
      req.session?.user && req.session.user.userId === result.user.userId,
    );

    if (isCurrentSessionUser && req.session.user) {
      req.session.user = {
        ...req.session.user,
        isVerified: true,
      };
      await saveSession(req);
    }

    res.status(200).json({
      message: result.message,
      user: {
        username: result.user.username,
        universityName: result.user.universityName,
        eduMailAddress: result.user.eduMailAddress,
        isVerified: result.user.isVerified,
      },
      isCurrentSessionUser,
    });
  } catch (error) {
    next(error);
  }
}
