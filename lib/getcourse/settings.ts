import AppSetting from '@/models/AppSetting';
import {
  GETCOURSE_FREE_AI_BONUS_DEFAULT,
  GETCOURSE_FREE_AI_BONUS_KEY,
} from '@/lib/getcourse/constants';

const MIN = 0;
const MAX = 10_000;

function parseBonus(raw: string | null | undefined, fallback: number): number {
  if (raw == null || raw === '') return fallback;
  const n = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX, Math.max(MIN, Math.floor(n)));
}

export async function getGetCourseFreeAiBonus(): Promise<number> {
  try {
    const row = await AppSetting.findByPk(GETCOURSE_FREE_AI_BONUS_KEY);
    return parseBonus(row?.value, GETCOURSE_FREE_AI_BONUS_DEFAULT);
  } catch {
    return GETCOURSE_FREE_AI_BONUS_DEFAULT;
  }
}

export async function setGetCourseFreeAiBonus(value: number): Promise<number> {
  if (!Number.isFinite(value)) {
    throw new Error('Invalid GetCourse free AI bonus');
  }
  const next = Math.min(MAX, Math.max(MIN, Math.floor(value)));
  await AppSetting.upsert({
    key: GETCOURSE_FREE_AI_BONUS_KEY,
    value: String(next),
  });
  return next;
}
