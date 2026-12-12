/** Cookie с gc_id до регистрации/привязки. */
export const GETCOURSE_COOKIE_NAME = 'yana_gc_id';
export const GETCOURSE_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60;

/** AppSetting: сколько бесплатных AI-запросов начислить при первом gc_id. */
export const GETCOURSE_FREE_AI_BONUS_KEY = 'getcourse_free_ai_bonus';

/** По умолчанию 0 — админ задаёт в вкладке GetCourse. */
export const GETCOURSE_FREE_AI_BONUS_DEFAULT = 0;

export const GETCOURSE_PAID_GROUP_DEFAULT = 'Оплатил ЯСНА';

/** gc_id от GetCourse: 5–9 цифр. */
export function normalizeGetCourseId(raw: unknown): string | null {
  const digits = String(raw ?? '').trim().replace(/\D/g, '');
  if (digits.length < 5 || digits.length > 9) return null;
  return digits;
}
