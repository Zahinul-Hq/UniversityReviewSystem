export type RequestPasswordResetInput = {
  emailAddress: string;
};

export type ResetPasswordInput = {
  token: string;
  password: string;
  confirmPassword: string;
};
