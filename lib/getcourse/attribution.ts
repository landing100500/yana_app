import type { NextRequest } from 'next/server';
import sequelize from '@/lib/db';
import { Transaction } from 'sequelize';
import User from '@/models/User';
import { FREE_AI_REQUESTS_LIMIT } from '@/lib/free-ai-requests-constants';
import { getGetCourseFreeAiBonus } from '@/lib/getcourse/settings';
import {
  GETCOURSE_COOKIE_NAME,
  normalizeGetCourseId,
} from '@/lib/getcourse/constants';

/** Читает gc_id из cookie запроса и пытается привязать к пользователю. */
export async function tryAttachGetCourseFromRequest(
  request: NextRequest,
  userId: number
): Promise<void> {
  const raw = request.cookies.get(GETCOURSE_COOKIE_NAME)?.value;
  if (!raw) return;
  try {
    await attachGetCourseOnRegistration({ userId, getcourseId: raw });
  } catch (error) {
    console.warn('GetCourse attach failed:', error);
  }
}

/**
 * Привязывает gc_id к пользователю (first-touch) и один раз начисляет бонусные AI-запросы.
 */
export async function attachGetCourseOnRegistration(params: {
  userId: number;
  getcourseId: string | null | undefined;
}): Promise<{
  attached: boolean;
  bonusGranted: boolean;
  getcourseId?: string;
  bonusAmount?: number;
}> {
  const gcId = normalizeGetCourseId(params.getcourseId);
  if (!gcId) return { attached: false, bonusGranted: false };

  return sequelize.transaction(async (transaction) => {
    const user = await User.findByPk(params.userId, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    });
    if (!user) return { attached: false, bonusGranted: false };

    const existingId = normalizeGetCourseId((user as any).getcourseId);
    if (existingId) {
      // Уже привязан — не перезаписываем и не дублируем бонус
      return {
        attached: false,
        bonusGranted: false,
        getcourseId: existingId,
      };
    }

    // Уникальность: если этот gc_id уже у другого пользователя — не крадём
    const taken = await User.findOne({
      where: { getcourseId: gcId },
      transaction,
      lock: Transaction.LOCK.UPDATE,
    });
    if (taken && taken.id !== user.id) {
      console.warn('GetCourse gc_id already attached to another user', {
        gcId,
        userId: user.id,
        ownerId: taken.id,
      });
      return { attached: false, bonusGranted: false };
    }

    (user as any).getcourseId = gcId;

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
      getcourseId: gcId,
      bonusAmount: bonusGranted ? bonusAmount : 0,
    };
  });
}
