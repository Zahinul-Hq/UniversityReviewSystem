import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";

import { requireCompleteProfileForApi } from "../src/modules/auth/auth.session.js";

function createContext(overrides: {
  method?: string;
  path?: string;
  user?: {
    userId: string;
    username: string | null;
    universityDepartmentId: string | null;
    isVerified: boolean;
    role: string;
    isProfileComplete: boolean;
  };
}) {
  const req = {
    method: overrides.method ?? "GET",
    path: overrides.path ?? "/posts",
    session: overrides.user ? { user: overrides.user } : {},
  } as unknown as Request;

  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;

  const next = vi.fn() as unknown as NextFunction;

  return { req, res, next };
}

const incompleteUser = {
  userId: "user-1",
  username: null,
  universityDepartmentId: null,
  isVerified: false,
  role: "user",
  isProfileComplete: false,
};

const completeUser = {
  userId: "user-2",
  username: "student.1",
  universityDepartmentId: "dept-1",
  isVerified: false,
  role: "user",
  isProfileComplete: true,
};

describe("requireCompleteProfileForApi", () => {
  it("blocks incomplete-profile users from accessing non-onboarding API routes", () => {
    for (const [method, path] of [
      ["GET", "/posts"],
      ["POST", "/posts"],
      ["GET", "/reviews/universities"],
      ["GET", "/admin/metrics"],
    ]) {
      const { req, res, next } = createContext({
        method,
        path,
        user: incompleteUser,
      });

      requireCompleteProfileForApi(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        error: "Complete your profile to continue",
        code: "PROFILE_INCOMPLETE",
      });
      expect(next).not.toHaveBeenCalled();
    }
  });

  it("allows incomplete-profile users to call onboarding, password-reset, and logout endpoints", () => {
    for (const [method, path] of [
      ["GET", "/auth/me"],
      ["POST", "/auth/logout"],
      ["GET", "/auth/university-departments"],
      ["POST", "/auth/complete-profile"],
      ["POST", "/auth/forgot-password"],
      ["POST", "/auth/verify-reset-token"],
      ["POST", "/auth/reset-password"],
    ]) {
      const { req, res, next } = createContext({
        method,
        path,
        user: incompleteUser,
      });

      requireCompleteProfileForApi(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(res.status).not.toHaveBeenCalled();
    }
  });

  it("allows users with completed profiles through to all API routes", () => {
    const { req, res, next } = createContext({
      method: "GET",
      path: "/posts",
      user: completeUser,
    });

    requireCompleteProfileForApi(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it("allows unauthenticated requests through to normal route handling", () => {
    const { req, res, next } = createContext({
      method: "GET",
      path: "/posts",
    });

    requireCompleteProfileForApi(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});
