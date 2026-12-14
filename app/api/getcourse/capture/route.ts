import { NextRequest, NextResponse } from 'next/server';
import {
  GETCOURSE_COOKIE_MAX_AGE_SEC,
  GETCOURSE_COOKIE_NAME,
  GETCOURSE_ID_COOKIE_NAME,
  normalizeGetCourseId,
  normalizeGetCourseTechnicalEmail,
} from '@/lib/getcourse';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const techEmail = normalizeGetCourseTechnicalEmail(
      body.email ?? body.getcourseEmail ?? body.technicalEmail
    );
    const gcId = normalizeGetCourseId(body.gc_id ?? body.gcId ?? body.id);

    if (!techEmail && !gcId) {
      return NextResponse.json(
        { error: 'Need technical @telegram email and/or gc_id (5–9 digits)' },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      email: techEmail || undefined,
      gc_id: gcId || undefined,
    });

    if (techEmail) {
      response.cookies.set(GETCOURSE_COOKIE_NAME, techEmail, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: GETCOURSE_COOKIE_MAX_AGE_SEC,
        path: '/',
      });
    }

    if (gcId) {
      response.cookies.set(GETCOURSE_ID_COOKIE_NAME, gcId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: GETCOURSE_COOKIE_MAX_AGE_SEC,
        path: '/',
      });
    }

    return response;
  } catch (error) {
    console.error('getcourse capture error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
