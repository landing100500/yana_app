/** Cookie с gc_id до регистрации/привязки (основной путь). */
export const GETCOURSE_ID_COOKIE_NAME = 'yana_gc_id';
/** Запасной cookie с технической почтой GC (?email=@telegram). */
export const GETCOURSE_COOKIE_NAME = 'yana_gc_email';
export const GETCOURSE_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60;

/** AppSetting: сколько бесплатных AI-запросов начислить при первом GC-атрибуте. */
export const GETCOURSE_FREE_AI_BONUS_KEY = 'getcourse_free_ai_bonus';

/** По умолчанию 0 — админ задаёт в вкладке GetCourse. */
export const GETCOURSE_FREE_AI_BONUS_DEFAULT = 0;

export const GETCOURSE_PAID_GROUP_DEFAULT = 'Оплатил ЯСНА';

/** gc_id от GetCourse: 5–9 цифр (основной идентификатор в ссылке). */
export function normalizeGetCourseId(raw: unknown): string | null {
  const digits = String(raw ?? '').trim().replace(/\D/g, '');
  if (digits.length < 5 || digits.length > 9) return null;
  return digits;
}

/**
 * Техническая почта из бота GC, вида name@telegram / name@telegram.org.
 * Обычные email (gmail и т.п.) не принимаем — иначе перехватим чужие ?email=.
 */
export function normalizeGetCourseTechnicalEmail(raw: unknown): string | null {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email || email.length > 255) return null;
  if (!email.includes('@')) return null;
  if (!/@telegram(\.|$)/i.test(email) && !email.endsWith('@telegram')) return null;
  // простая валидация local@domain
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  return email;
}
