import Payment from '@/models/Payment';
import User from '@/models/User';
import { normalizeGetCourseId } from '@/lib/getcourse/constants';
import { GETCOURSE_PAID_GROUP_DEFAULT } from '@/lib/getcourse/constants';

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
 * После успешной оплаты: обновляет пользователя в GetCourse и добавляет в группу «Оплатил ЯСНА».
 * Email только в addfields.real_email (не в user.email), чтобы не плодить дубли.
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
  const payload: Record<string, unknown> = {
    user: {
      id: Number(gcId),
      addfields: realEmail ? { real_email: realEmail } : {},
    },
    system: {
      refresh_if_exists: 1,
      multiple_offers: 1,
    },
    group_name: [config.groupName],
  };

  const paramsBase64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const body = new URLSearchParams();
  body.set('action', 'add');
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
        status: res.status,
        body: text.slice(0, 500),
      });
      return { ok: false, status: res.status };
    }

    // GetCourse часто отвечает JSON с success; если парсится и success=false — логируем
    try {
      const json = JSON.parse(text) as { success?: boolean | number; error_message?: string };
      if (json && json.success === false) {
        console.error('GetCourse paid sync logical error', {
          paymentId: payment.id,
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
    console.error('GetCourse paid sync failed', { paymentId: payment.id, error });
    return { ok: false };
  } finally {
    clearTimeout(timeout);
  }
}
