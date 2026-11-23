export type RegisterInput = {
  emailAddress: string;
  password: string;
  confirmPassword: string;
};

export type CompleteProfileInput = {
  token: string;
  username: string;
  universityDepartmentId: string;
};
