import { Router } from "express";

import { requireAuth } from "../auth/auth.session.js";
import { getMyProfileHandler } from "./profile.handler.js";

export const profileRouter = Router();

profileRouter.get("/me", requireAuth, getMyProfileHandler);
