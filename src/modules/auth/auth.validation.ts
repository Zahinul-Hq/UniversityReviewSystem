import { BadRequestError } from "../../api/errors.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeAndValidateEmail(emailAddress: string): string {
  const normalized = emailAddress.trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalized)) {
    throw new BadRequestError("A valid email address is required");
  }

  return normalized;
}

export function validatePasswordWithConfirmation(
  password: string,
  confirmPassword: string,
): void {
  if (password.length < 8) {
    throw new BadRequestError("Password must be at least 8 characters long");
  }

  if (!/[A-Z]/.test(password)) {
    throw new BadRequestError("Password must include an uppercase letter");
  }

  if (!/\d/.test(password)) {
    throw new BadRequestError("Password must include a number");
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    throw new BadRequestError("Password must include a special character");
  }

  if (password !== confirmPassword) {
    throw new BadRequestError("Password and confirmation do not match");
  }
}
