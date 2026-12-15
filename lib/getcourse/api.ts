import Payment from '@/models/Payment';
import User from '@/models/User';
import {
  GETCOURSE_PAID_GROUP_DEFAULT,
  normalizeGetCourseId,
} from '@/lib/getcourse/constants';

function getApiConfig(): {
  url: string;
  key: string;
  groupName: string;
} | null {
  const url = String(process.env.GETCOURSE_API_URL || '').trim();
  const key = String(process.env.GETCOURSE_API_KEY || '').trim();
  if (!url || !key) return null;
  const groupName =
    String(process.env.GETCOURSE_PAID_GROUP_NAME || '').trim() ||
    GETCOURSE_PAID_GROUP_DEFAULT;
  return { url, key, groupName };
}

/**
 * После успешной оплаты: добавляет пользователя GetCourse в группу «Оплатил ЯСНА» по gc_id.
 *
 * Классический API: action=update + user.id + group_name (+ addfields.real_email).
 * (https://getcourse.ru/help/api — «Управление группами пользователя»).
 * Идентификация по gc_id, без user.email. Важно: GC выставит ровно перечисленные группы.
 */
export async function notifyGetCoursePaid(payment: Payment): Promise<{
  ok: boolean;
  skipped?: string;
  status?: number;
}> {
  await payment.reload();
  if (payment.status !== 'succeeded') {
    return { ok: false, skipped: 'not_succeeded' };
  }
  if ((payment as any).getcourseSyncedAt) {
    return { ok: true, skipped: 'already_synced' };
  }

  const config = getApiConfig();
  if (!config) {
    return { ok: false, skipped: 'not_configured' };
  }

  const user = await User.findByPk(payment.userId);
  if (!user) {
    return { ok: false, skipped: 'user_missing' };
  }

  const gcId = normalizeGetCourseId((user as any).getcourseId);
  if (!gcId) {
    return { ok: false, skipped: 'no_getcourse_id' };
  }

  const realEmail = String(user.email || '').trim();
  const userPayload: Record<string, unknown> = {
    id: Number(gcId),
    group_name: [config.groupName],
  };
  // Реальная почта Ясны — только в доп. поле, не в user.email
  if (realEmail) {
    userPayload.addfields = { real_email: realEmail };
  }

  const payload = { user: userPayload };

  const paramsBase64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const body = new URLSearchParams();
  body.set('action', 'update');
  body.set('key', config.key);
  body.set('params', paramsBase64);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json, text/plain, */*',
      },
      body: body.toString(),
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      console.error('GetCourse paid sync HTTP error', {
        paymentId: payment.id,
        gcId,
        status: res.status,
        body: text.slice(0, 500),
      });
      return { ok: false, status: res.status };
    }

    try {
      const json = JSON.parse(text) as {
        success?: boolean | number;
        result?: { success?: boolean | number; error_message?: string };
        error_message?: string;
      };
      const topFail = json && json.success === false;
      const nestedFail = json?.result && json.result.success === false;
      if (topFail || nestedFail) {
        console.error('GetCourse paid sync logical error', {
          paymentId: payment.id,
          gcId,
          body: text.slice(0, 500),
        });
        return { ok: false, status: res.status };
      }
    } catch {
      // не JSON — считаем OK при HTTP 2xx
    }

    (payment as any).getcourseSyncedAt = new Date();
    await payment.save();
    return { ok: true, status: res.status };
  } catch (error) {
    console.error('GetCourse paid sync failed', {
      paymentId: payment.id,
      gcId,
      error,
    });
    return { ok: false };
  } finally {
    clearTimeout(timeout);
  }
}
