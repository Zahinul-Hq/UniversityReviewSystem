import { Router } from "express";

import { createAuthRateLimit } from "../auth.rate-limit.js";
import {
  forgotPasswordHandler,
  resetPasswordHandler,
  verifyResetTokenHandler,
} from "./password-reset.handler.js";

export const passwordResetRouter = Router();

const limitPasswordResetRequest = createAuthRateLimit({
  bucket: "password-reset-request",
  limit: 3,
  windowMs: 60 * 60 * 1000,
});
const limitPasswordResetVerify = createAuthRateLimit({
  bucket: "password-reset-verify",
  limit: 10,
  windowMs: 15 * 60 * 1000,
});
const limitPasswordResetConfirm = createAuthRateLimit({
  bucket: "password-reset-confirm",
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

passwordResetRouter.post(
  "/forgot-password",
  limitPasswordResetRequest,
  forgotPasswordHandler,
);
passwordResetRouter.post(
  "/verify-reset-token",
  limitPasswordResetVerify,
  verifyResetTokenHandler,
);
passwordResetRouter.post(
  "/reset-password",
  limitPasswordResetConfirm,
  resetPasswordHandler,
);
