export type SessionUser = {
  userId: string;
  username: string | null;
  universityDepartmentId: string | null;
  isVerified: boolean;
  role: string;
  isProfileComplete: boolean;
};

export type AuthSession = {
  user?: SessionUser;
};
