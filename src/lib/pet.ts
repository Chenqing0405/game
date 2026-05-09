/** 宠物阶段：0 蛋，1–4 对应每 7 点成长 */
export function stageIndex(growth: number): 0 | 1 | 2 | 3 | 4 {
  if (growth <= 0) return 0;
  return Math.min(4, Math.ceil(growth / 7)) as 0 | 1 | 2 | 3 | 4;
}

export function stageLabel(growth: number): string {
  const s = stageIndex(growth);
  if (s === 0) return "孵化蛋";
  return `阶段 ${s} / 4（每阶段 7 成长点，共 28 天）`;
}

export function growthInCurrentStage(growth: number): number {
  if (growth <= 0) return 0;
  const idx = stageIndex(growth);
  return growth - (idx - 1) * 7;
}
