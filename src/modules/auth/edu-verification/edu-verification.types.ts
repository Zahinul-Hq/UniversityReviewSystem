export type EduVerificationStatus = {
  isVerified: boolean;
  eduMailAddress: string | null;
  university: {
    universityId: string;
    name: string;
    shortName: string;
    eduMailDomains: string[];
  } | null;
  departmentName: string | null;
  pendingVerification: {
    eduMailAddress: string;
    expiresAt: Date;
  } | null;
};

export type RequestEduVerificationInput = {
  eduMailAddress: string;
};

export type RequestEduVerificationResult = {
  message: string;
  eduMailAddress: string;
  expiresAt: Date;
};

export type InspectEduVerificationResult = {
  valid: true;
  message: string;
  expiresAt: Date;
  username: string;
  universityName: string;
  eduMailAddress: string;
};

export type ConfirmEduVerificationResult = {
  message: string;
  user: {
    userId: string;
    username: string;
    universityName: string;
    eduMailAddress: string;
    isVerified: true;
  };
};
