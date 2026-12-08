export const noticeOptions = {
  dailyLimit: [1, 3, 5, 10, 25, 0],
  gapMinutes: [0, 5, 15, 30, 60, 240],
  repeatHours: [0, 1, 6, 12, 24, 72, 168],
};
export type NoticeSettings = Record<keyof typeof noticeOptions, number>;
export const defaultNotices: NoticeSettings = { dailyLimit: 3, gapMinutes: 30, repeatHours: 24 };
export function readNoticeSettings(value?: Partial<NoticeSettings>): NoticeSettings {
  const result = { ...defaultNotices };
  for (const key of Object.keys(result) as (keyof NoticeSettings)[]) {
    const chosen = value?.[key];
    if (typeof chosen === 'number' && noticeOptions[key].includes(chosen)) result[key] = chosen;
  }
  return result;
}
