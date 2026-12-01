export type UserProfileStats = {
  totalPosts: number;
  approvedPosts: number;
  pendingPosts: number;
  rejectedPosts: number;
  hiddenPosts: number;
  endorsementsReceived: number;
};

export type UserProfileSummary = {
  userId: string;
  username: string;
  isVerified: boolean;
  role: string;
  createdAt: string;
  university: {
    universityId: string;
    name: string;
    shortName: string;
  };
  department: {
    departmentId: string;
    name: string;
    abbreviation: string;
  };
  stats: UserProfileStats;
  hasRatedUniversity: boolean;
};
