import { Router } from "express";

import { createAuthRateLimit } from "../auth.rate-limit.js";
import { requireAuth } from "../auth.session.js";
import {
  confirmEduVerificationHandler,
  eduVerificationStatusHandler,
  inspectEduVerificationHandler,
  requestEduVerificationHandler,
} from "./edu-verification.handler.js";

export const eduVerificationRouter = Router();

const limitEduVerificationRequest = createAuthRateLimit({
  bucket: "edu-verification-request",
  limit: 5,
  windowMs: 60 * 60 * 1000,
});

const limitEduVerificationInspect = createAuthRateLimit({
  bucket: "edu-verification-inspect",
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

const limitEduVerificationConfirm = createAuthRateLimit({
  bucket: "edu-verification-confirm",
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

eduVerificationRouter.get(
  "/edu-verification/status",
  requireAuth,
  eduVerificationStatusHandler,
);
eduVerificationRouter.post(
  "/edu-verification/request",
  requireAuth,
  limitEduVerificationRequest,
  requestEduVerificationHandler,
);
eduVerificationRouter.post(
  "/edu-verification/inspect",
  limitEduVerificationInspect,
  inspectEduVerificationHandler,
);
eduVerificationRouter.post(
  "/edu-verification/confirm",
  limitEduVerificationConfirm,
  confirmEduVerificationHandler,
);
