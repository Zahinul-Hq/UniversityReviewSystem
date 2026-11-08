export type SessionUser = {
  userId: string;
  username: string;
  universityDepartmentId: string;
  isVerified: boolean;
};

export type AuthSession = {
  user?: SessionUser;
};
