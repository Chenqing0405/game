export type DemoMember = { id: string; displayName: string };

export type DemoPersist = {
  version: 1;
  code: string;
  name: string;
  dailyGoal: string;
  petGrowth: number;
  feedStock: number;
  petsCompleted: number;
  members: DemoMember[];
  activeSlot: number;
  /** day -> userId -> data URL */
  checkIns: Record<string, Record<string, string>>;
  rewardedDays: string[];
};

export const DEMO_STORAGE_KEY = "team_fit_pet_demo_v1";

export const DEMO_MEMBER_IDS = ["demo-1", "demo-2", "demo-3", "demo-4"] as const;
