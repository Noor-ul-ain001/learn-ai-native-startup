// The shop's calendar. Pakistan is UTC+5 all year, so a page sent at 1 a.m. belongs to that day in
// Pakistan and not to the day before.
const OFFSET_MS = 5 * 60 * 60_000;
export const pakistanDay = (now: number): string => new Date(now + OFFSET_MS).toISOString().slice(0, 10);
export const pakistanMonth = (now: number): string => pakistanDay(now).slice(0, 7);
