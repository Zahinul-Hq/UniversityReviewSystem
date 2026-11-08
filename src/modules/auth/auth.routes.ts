import { Router } from "express";

import { authService } from "./auth.service.js";
import { requireAuth } from "./auth.session.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };

    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required" });
      return;
    }

    const result = await authService.register(username, password);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const { username, password } = req.body as {
      username?: string;
      password?: string;
    };

    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required" });
      return;
    }

    const result = await authService.login(username, password);

    req.session.user = {
      userId: "demo-user-id",
      username,
      universityDepartmentId: "demo-uni-dept-id",
      isVerified: false,
    };

    res.status(200).json({
      session: {
        user: req.session.user,
      },
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      res.status(500).json({ error: "Unable to log out" });
      return;
    }

    res.status(200).json({ message: "Logged out" });
  });
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const userId = req.session.user?.userId ?? "";
    const user = await authService.me(userId);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
});
