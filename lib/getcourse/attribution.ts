import type { NextRequest } from 'next/server';
import sequelize from '@/lib/db';
import { Transaction } from 'sequelize';
import User from '@/models/User';
import { FREE_AI_REQUESTS_LIMIT } from '@/lib/free-ai-requests-constants';
import { getGetCourseFreeAiBonus } from '@/lib/getcourse/settings';
import {
  GETCOURSE_COOKIE_NAME,
  GETCOURSE_ID_COOKIE_NAME,
  normalizeGetCourseId,
  normalizeGetCourseTechnicalEmail,
} from '@/lib/getcourse/constants';

/** Читает техническую почту / legacy gc_id из cookie и привязывает к пользователю. */
export async function tryAttachGetCourseFromRequest(
  request: NextRequest,
  userId: number
): Promise<void> {
  const techEmail = normalizeGetCourseTechnicalEmail(
    request.cookies.get(GETCOURSE_COOKIE_NAME)?.value
  );
  const gcId = normalizeGetCourseId(
    request.cookies.get(GETCOURSE_ID_COOKIE_NAME)?.value
  );
  if (!techEmail && !gcId) return;
  try {
    await attachGetCourseOnRegistration({
      userId,
      getcourseEmail: techEmail,
      getcourseId: gcId,
    });
  } catch (error) {
    console.warn('GetCourse attach failed:', error);
  }
}

/**
 * Привязывает GetCourse (техническая почта и/или legacy gc_id) first-touch
 * и один раз начисляет бонусные AI-запросы.
 */
export async function attachGetCourseOnRegistration(params: {
  userId: number;
  getcourseEmail?: string | null;
  getcourseId?: string | null;
}): Promise<{
  attached: boolean;
  bonusGranted: boolean;
  getcourseEmail?: string;
  getcourseId?: string;
  bonusAmount?: number;
}> {
  const techEmail = normalizeGetCourseTechnicalEmail(params.getcourseEmail);
  const gcId = normalizeGetCourseId(params.getcourseId);
  if (!techEmail && !gcId) return { attached: false, bonusGranted: false };

  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(params.userId, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    });
    if (!user) return { attached: false, bonusGranted: false };

    const existingEmail = normalizeGetCourseTechnicalEmail((user as any).getcourseEmail);
    const existingId = normalizeGetCourseId((user as any).getcourseId);

    let wroteEmail = false;
    let wroteId = false;

    if (techEmail && !existingEmail) {
      const taken = await User.findOne({
        where: { getcourseEmail: techEmail },
        transaction,
        lock: Transaction.LOCK.UPDATE,
      });
      if (taken && taken.id !== user.id) {
        console.warn('GetCourse technical email already attached', {
          techEmail,
          userId: user.id,
          ownerId: taken.id,
        });
      } else {
        (user as any).getcourseEmail = techEmail;
        wroteEmail = true;
      }
    }

    // Legacy gc_id — только если ещё пусто
    if (gcId && !existingId) {
      const takenId = await User.findOne({
        where: { getcourseId: gcId },
        transaction,
        lock: Transaction.LOCK.UPDATE,
      });
      if (takenId && takenId.id !== user.id) {
        console.warn('GetCourse gc_id already attached to another user', {
          gcId,
          userId: user.id,
          ownerId: takenId.id,
        });
      } else {
        (user as any).getcourseId = gcId;
        wroteId = true;
      }
    }

    if (!wroteEmail && !wroteId) {
      return {
        attached: false,
        bonusGranted: false,
        getcourseEmail: existingEmail || undefined,
        getcourseId: existingId || undefined,
      };
    }

    let bonusGranted = false;
    let bonusAmount = 0;
    if (!(user as any).getcourseBonusGrantedAt) {
      bonusAmount = await getGetCourseFreeAiBonus();
      if (bonusAmount > 0) {
        const prevLimit =
          Number((user as any).freeAiRequestsLimit) || FREE_AI_REQUESTS_LIMIT;
        (user as any).freeAiRequestsLimit = prevLimit + bonusAmount;
      }
      (user as any).getcourseBonusGrantedAt = new Date();
      bonusGranted = bonusAmount > 0;
    }

    await user.save({ transaction });

    return {
      attached: true,
      bonusGranted,
      getcourseEmail: (user as any).getcourseEmail || undefined,
      getcourseId: (user as any).getcourseId || undefined,
      bonusAmount: bonusGranted ? bonusAmount : 0,
    };
  });
}
