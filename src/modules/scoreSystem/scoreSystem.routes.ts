import { Router } from "express";

import { getUniversityScoreHandler } from "./scoreSystem.handler.js";

export const scoreSystemRouter = Router();

scoreSystemRouter.get("/universities/:universityId", getUniversityScoreHandler);
scoreSystemRouter.get("/:universityId", getUniversityScoreHandler);
