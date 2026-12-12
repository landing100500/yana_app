import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { initDatabase } from '@/lib/initDb';
import {
  getGetCourseFreeAiBonus,
  setGetCourseFreeAiBonus,
} from '@/lib/getcourse';

export const dynamic = 'force-dynamic';

async function checkAdminAuth() {
  const cookieStore = await cookies();
  return cookieStore.get('admin_auth')?.value === 'true';
}

export async function GET() {
  try {
    if (!(await checkAdminAuth())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    await initDatabase();
    const freeAiBonus = await getGetCourseFreeAiBonus();
    const configured = Boolean(
      String(process.env.GETCOURSE_API_URL || '').trim() &&
        String(process.env.GETCOURSE_API_KEY || '').trim()
    );
    return NextResponse.json({
      freeAiBonus,
      apiConfigured: configured,
      paidGroupName:
        String(process.env.GETCOURSE_PAID_GROUP_NAME || '').trim() || 'Оплатил ЯСНА',
    });
  } catch (e) {
    console.error('admin getcourse GET:', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!(await checkAdminAuth())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    await initDatabase();

    if (body.freeAiBonus === undefined) {
      return NextResponse.json(
        { error: 'Ожидается freeAiBonus: number ≥ 0' },
        { status: 400 }
      );
    }

    const n = Number(body.freeAiBonus);
    if (!Number.isFinite(n) || n < 0) {
      return NextResponse.json(
        { error: 'freeAiBonus должен быть числом ≥ 0' },
        { status: 400 }
      );
    }

    const freeAiBonus = await setGetCourseFreeAiBonus(n);
    return NextResponse.json({ freeAiBonus });
  } catch (e) {
    console.error('admin getcourse PATCH:', e);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
