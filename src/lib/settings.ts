import { db } from "./db";

export const SETTING_DEFAULTS = {
  autoSendAllowed: "true", // global kill switch for auto-send
  maxMatchesPerEvent: "12",
  minScoreToDraft: "55", // only draft pitches for matches at or above this score
  dailySendLimit: "50", // per organizer, per day
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;

export async function getSettings(): Promise<Record<SettingKey, string>> {
  const rows = await db.setting.findMany();
  const out = { ...SETTING_DEFAULTS } as Record<SettingKey, string>;
  for (const r of rows) if (r.key in out) out[r.key as SettingKey] = r.value;
  return out;
}

export async function getNumberSetting(key: SettingKey): Promise<number> {
  const s = await getSettings();
  const n = Number(s[key]);
  return Number.isFinite(n) ? n : Number(SETTING_DEFAULTS[key]);
}
