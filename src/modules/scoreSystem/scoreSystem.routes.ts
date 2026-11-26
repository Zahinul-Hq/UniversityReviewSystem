import { Router } from "express";

import {
  getUniversityScoreHandler,
  listUniversityScoresHandler,
} from "./scoreSystem.handler.js";

export const scoreSystemRouter = Router();

scoreSystemRouter.get("/universities", listUniversityScoresHandler);
scoreSystemRouter.get("/universities/:universityId", getUniversityScoreHandler);
scoreSystemRouter.get("/:universityId", getUniversityScoreHandler);
