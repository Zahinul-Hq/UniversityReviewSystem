import type { NextFunction, Request, Response } from "express";

import { profileService } from "./profile.service.js";

export async function getMyProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const currentUserId = req.session?.user?.userId;
    if (!currentUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const profile = await profileService.getMyProfile(currentUserId);
    res.status(200).json({ profile });
  } catch (error) {
    next(error);
  }
}
