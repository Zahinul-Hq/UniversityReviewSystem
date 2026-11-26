import type { NextFunction, Request, Response } from "express";

import { scoreSystemService } from "./scoreSystem.service.js";

export async function listUniversityScoresHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const universities =
      await scoreSystemService.listUniversityScoreSummaries();
    res.status(200).json({ universities });
  } catch (error) {
    next(error);
  }
}

export async function getUniversityScoreHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const universityId = Array.isArray(req.params.universityId)
      ? req.params.universityId[0]
      : req.params.universityId;

    const summary =
      await scoreSystemService.getUniversityScoreSummary(universityId);
    res.status(200).json(summary);
  } catch (error) {
    next(error);
  }
}
