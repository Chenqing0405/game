import type { DemoPersist } from "./demoTypes";
import { DEMO_MEMBER_IDS, DEMO_STORAGE_KEY } from "./demoTypes";
import { randomTeamCode } from "../lib/codes";

export function loadDemo(): DemoPersist | null {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as DemoPersist;
    if (v?.version !== 1) return null;
    return v;
  } catch {
    return null;
  }
}

export function saveDemo(p: DemoPersist): void {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(p));
}

export function clearDemo(): void {
  localStorage.removeItem(DEMO_STORAGE_KEY);
}

export function createFreshDemo(args: {
  name: string;
  dailyGoal: string;
}): DemoPersist {
  const code = randomTeamCode(6);
  const members = DEMO_MEMBER_IDS.map((id, i) => ({
    id,
    displayName: `队员${["甲", "乙", "丙", "丁"][i]}`,
  }));
  return {
    version: 1,
    code,
    name: args.name.trim() || "运动小队",
    dailyGoal: args.dailyGoal.trim() || "每日 30 分钟中等强度运动",
    petGrowth: 0,
    feedStock: 0,
    petsCompleted: 0,
    members,
    activeSlot: 0,
    checkIns: {},
    rewardedDays: [],
  };
}
