export type TeamSnapshot = {
  id: string;
  code: string;
  name: string;
  dailyGoal: string;
  petGrowth: number;
  feedStock: number;
  petsCompleted: number;
};

export type MemberSnapshot = {
  userId: string;
  displayName: string;
};

export type CheckInSnapshot = {
  userId: string;
  day: string;
  imageUrl: string;
};

export type LeaderboardSnapshot = {
  teamId: string;
  teamName: string;
  petsCompleted: number;
  petGrowth: number;
  memberCount: number;
};
