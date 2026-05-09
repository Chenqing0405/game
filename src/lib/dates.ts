/** 浏览器本地日历日 YYYY-MM-DD（与全队「当天」一致） */
export function localDayString(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isAfterHour(now: Date, hour: number): boolean {
  return now.getHours() > hour || (now.getHours() === hour && now.getMinutes() >= 0);
}

/** 当天是否已过 22:00（用于全队提醒） */
export function isPastReminderTime(now = new Date()): boolean {
  return now.getHours() >= 22;
}
