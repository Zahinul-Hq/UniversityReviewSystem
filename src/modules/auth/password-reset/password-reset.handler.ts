import type { NextFunction, Request, Response } from "express";

import { passwordResetService } from "./password-reset.service.js";
import type {
  RequestPasswordResetInput,
  ResetPasswordInput,
} from "./password-reset.types.js";

export async function forgotPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Email address is required" });
      return;
    }

    const { emailAddress } = req.body as Partial<RequestPasswordResetInput>;
    if (typeof emailAddress !== "string") {
      res.status(400).json({ error: "Email address is required" });
      return;
    }

    const result =
      await passwordResetService.requestPasswordReset(emailAddress);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyResetTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Password reset token is required" });
      return;
    }

    const { token } = req.body as { token?: unknown };
    if (typeof token !== "string") {
      res.status(400).json({ error: "Password reset token is required" });
      return;
    }

    const result = await passwordResetService.verifyResetToken(token);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Password reset details are required" });
      return;
    }

    const { token, password, confirmPassword } =
      req.body as Partial<ResetPasswordInput>;

    if (
      typeof token !== "string" ||
      typeof password !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      res.status(400).json({
        error:
          "Password reset token, new password, and password confirmation are required",
      });
      return;
    }

    const result = await passwordResetService.resetPassword({
      token,
      password,
      confirmPassword,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
