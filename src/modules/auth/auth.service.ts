import { EduVerificationService } from "./edu-verification/edu-verification.service.js";
import { LoginService } from "./login/login.service.js";
import type { LoginInput } from "./login/login.types.js";
import { PasswordResetService } from "./password-reset/password-reset.service.js";
import type { ResetPasswordInput } from "./password-reset/password-reset.types.js";
import { SignupService } from "./signup/signup.service.js";
import type {
  CompleteProfileInput,
  RegisterInput,
} from "./signup/signup.types.js";
import type { SessionUser } from "./auth.types.js";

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
