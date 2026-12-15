'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * Ловит ссылку из GetCourse:
 * - основной формат: /?gc_id=123456789 (5–9 цифр)
 * - запасной: /chat?email=name@telegram
 */
export default function GetCourseCapture() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const rawEmail = searchParams.get('email');
    const rawGcId = searchParams.get('gc_id') || searchParams.get('gcId');

    const email = String(rawEmail || '').trim().toLowerCase();
    const isTechnical =
      Boolean(email) &&
      (/@telegram(\.|$)/i.test(email) || email.endsWith('@telegram'));

    const digits = String(rawGcId || '').trim().replace(/\D/g, '');
    const hasGcId = digits.length >= 5 && digits.length <= 9;

    if (!isTechnical && !hasGcId) return;

    const key = `yana_gc_captured_${hasGcId ? digits : email}`;
    try {
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {
      // ignore
    }

    const body: Record<string, string> = {};
    if (hasGcId) body.gc_id = digits;
    if (isTechnical) body.email = email;

    void fetch('/api/getcourse/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => undefined);
  }, [searchParams]);

  return null;
}
