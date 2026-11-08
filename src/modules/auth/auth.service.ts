import type { SessionUser } from "./auth.types.js";

export class AuthService {
  async register(username: string, password: string) {
    void username;
    void password;

    return {
      message: "Register endpoint is scaffolded. Implement validation and hashing next.",
    };
  }

  async login(username: string, password: string) {
    void username;
    void password;

    return {
      message: "Login endpoint is scaffolded. Implement session creation next.",
    };
  }

  async me(userId: string): Promise<SessionUser> {
    return {
      userId,
      username: "demo-user",
      universityDepartmentId: "demo-department",
      isVerified: false,
    };
  }
}

export const authService = new AuthService();
