export {
  GETCOURSE_COOKIE_NAME,
  GETCOURSE_ID_COOKIE_NAME,
  GETCOURSE_COOKIE_MAX_AGE_SEC,
  GETCOURSE_FREE_AI_BONUS_KEY,
  GETCOURSE_FREE_AI_BONUS_DEFAULT,
  GETCOURSE_PAID_GROUP_DEFAULT,
  normalizeGetCourseId,
  normalizeGetCourseTechnicalEmail,
} from '@/lib/getcourse/constants';

export {
  getGetCourseFreeAiBonus,
  setGetCourseFreeAiBonus,
} from '@/lib/getcourse/settings';

export {
  attachGetCourseOnRegistration,
  tryAttachGetCourseFromRequest,
} from '@/lib/getcourse/attribution';
export { notifyGetCoursePaid } from '@/lib/getcourse/api';
