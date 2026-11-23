import type { NextFunction, Request, Response } from "express";

import { signupService } from "./signup.service.js";
import type { CompleteProfileInput, RegisterInput } from "./signup.types.js";
import { establishSession } from "../auth.session.js";

export async function universityDepartmentsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const universityDepartments =
      await signupService.listUniversityDepartments();
    res.status(200).json({ universityDepartments });
  } catch (error) {
    next(error);
  }
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Registration details are required" });
      return;
    }

    const { emailAddress, password, confirmPassword }
      =
      req.body as Partial<RegisterInput>;

    if (
      typeof emailAddress !== "string" ||
      typeof password !== "string" ||
      typeof confirmPassword !== "string"
    ) {
      res.status(400).json({
        error:
          "Email address, password, and password confirmation are required",
      });
      return;
    }

    const result = await signupService.register({
      emailAddress,
      password,
      confirmPassword
    });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailHandler(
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

    const result = await signupService.verifyEmail(token);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function resendEmailVerificationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Email address is required" });
      return;
    }

    const { emailAddress } = req.body as { emailAddress?: unknown };
    if (typeof emailAddress !== "string") {
      res.status(400).json({ error: "Email address is required" });
      return;
    }

    const result = await signupService.resendEmailVerification(emailAddress);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function completeProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Profile details are required" });
      return;
    }

    const { token, username, universityDepartmentId } =
      req.body as Partial<CompleteProfileInput>;

    if (
      typeof token !== "string" ||
      typeof username !== "string" ||
      typeof universityDepartmentId !== "string"
    ) {
      res.status(400).json({
        error:
          "Verification token, username, and university department are required",
      });
      return;
    }

    const user = await signupService.completeProfile({
      token,
      username,
      universityDepartmentId,
    });
    await establishSession(req, user);
    res.status(200).json({ message: "Profile completed", user });
  } catch (error) {
    next(error);
  }
}
