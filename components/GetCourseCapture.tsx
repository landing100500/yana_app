'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * Ловит ?gc_id=… на любой странице и сохраняет cookie через API.
 */
export default function GetCourseCapture() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const raw = searchParams.get('gc_id') || searchParams.get('gcId');
    if (!raw) return;

    const digits = raw.trim().replace(/\D/g, '');
    if (digits.length < 5 || digits.length > 9) return;

    const key = `yana_gc_captured_${digits}`;
    try {
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {
      // ignore
    }

    void fetch('/api/getcourse/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gc_id: digits }),
    }).catch(() => undefined);
  }, [searchParams]);

  return null;
}
