import {
  eduVerificationService,
  EduVerificationService,
} from "./edu-verification/edu-verification.service.js";
import { loginService, LoginService } from "./login/login.service.js";
import type { LoginInput } from "./login/login.types.js";
import {
  passwordResetService,
  PasswordResetService,
} from "./password-reset/password-reset.service.js";
import type {
  RequestPasswordResetInput,
  ResetPasswordInput,
} from "./password-reset/password-reset.types.js";
import { signupService, SignupService } from "./signup/signup.service.js";
import type {
  CompleteProfileInput,
  RegisterInput,
} from "./signup/signup.types.js";
import type { SessionUser } from "./auth.types.js";

export type { LoginInput } from "./login/login.types.js";
export type {
  RequestPasswordResetInput,
  ResetPasswordInput,
} from "./password-reset/password-reset.types.js";
export type {
  CompleteProfileInput,
  RegisterInput,
} from "./signup/signup.types.js";
export {
  EduVerificationService,
  eduVerificationService,
} from "./edu-verification/edu-verification.service.js";
export { LoginService, loginService } from "./login/login.service.js";
export {
  PasswordResetService,
  passwordResetService,
} from "./password-reset/password-reset.service.js";
export { SignupService, signupService } from "./signup/signup.service.js";

export class AuthService {
  private loginService: LoginService;
  private signupService: SignupService;
  private passwordResetService: PasswordResetService;
  private eduVerificationService: EduVerificationService;

  constructor(
    customLoginService: LoginService = new LoginService(),
    customSignupService: SignupService = new SignupService(),
    customPasswordResetService: PasswordResetService = new PasswordResetService(),
    customEduVerificationService: EduVerificationService = new EduVerificationService(),
  ) {
    this.loginService = customLoginService;
    this.signupService = customSignupService;
    this.passwordResetService = customPasswordResetService;
    this.eduVerificationService = customEduVerificationService;
  }

  listUniversityDepartments() {
    return this.signupService.listUniversityDepartments();
  }

  register(input: RegisterInput) {
    return this.signupService.register(input);
  }

  login(input: LoginInput): Promise<SessionUser> {
    return this.loginService.login(input);
  }

  me(userId: string): Promise<SessionUser> {
    return this.loginService.me(userId);
  }

  verifyEmail(token: string) {
    return this.signupService.verifyEmail(token);
  }

  completeProfile(input: CompleteProfileInput): Promise<SessionUser> {
    return this.signupService.completeProfile(input);
  }

  resendEmailVerification(emailAddress: string) {
    return this.signupService.resendEmailVerification(emailAddress);
  }

  requestPasswordReset(emailAddress: string) {
    return this.passwordResetService.requestPasswordReset(emailAddress);
  }

  verifyResetToken(token: string) {
    return this.passwordResetService.verifyResetToken(token);
  }

  resetPassword(input: ResetPasswordInput) {
    return this.passwordResetService.resetPassword(input);
  }

  getEduVerificationStatus(userId: string) {
    return this.eduVerificationService.getStatus(userId);
  }

  requestEduVerification(userId: string, eduMailAddress: string) {
    return this.eduVerificationService.requestVerification(
      userId,
      eduMailAddress,
    );
  }

  inspectEduVerificationToken(token: string) {
    return this.eduVerificationService.inspectToken(token);
  }

  confirmEduVerificationToken(token: string) {
    return this.eduVerificationService.confirmToken(token);
  }
}

export const authService = new AuthService(
  loginService,
  signupService,
  passwordResetService,
  eduVerificationService,
);
