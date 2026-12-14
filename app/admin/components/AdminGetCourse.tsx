'use client';

import { useCallback, useEffect, useState } from 'react';
import styles from '../page.module.css';

export default function AdminGetCourse() {
  const [bonus, setBonus] = useState(0);
  const [draft, setDraft] = useState('0');
  const [apiConfigured, setApiConfigured] = useState(false);
  const [paidGroupName, setPaidGroupName] = useState('Оплатил ЯСНА');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/getcourse');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Ошибка загрузки');
        return;
      }
      const n = Number(data.freeAiBonus);
      const value = Number.isFinite(n) ? Math.floor(n) : 0;
      setBonus(value);
      setDraft(String(value));
      setApiConfigured(Boolean(data.apiConfigured));
      setPaidGroupName(String(data.paidGroupName || 'Оплатил ЯСНА'));
    } catch {
      setError('Ошибка сети');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const n = Number.parseInt(draft, 10);
      if (!Number.isFinite(n) || n < 0) {
        setError('Укажите целое число ≥ 0');
        return;
      }
      const res = await fetch('/api/admin/getcourse', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ freeAiBonus: n }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось сохранить');
        return;
      }
      const saved = Number(data.freeAiBonus);
      const value = Number.isFinite(saved) ? Math.floor(saved) : n;
      setBonus(value);
      setDraft(String(value));
      setNotice(
        'Сохранено. Бонус начисляется один раз при первой привязке GetCourse к пользователю.'
      );
    } catch {
      setError('Ошибка сети');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.adminPanel}>
      <h1 className={styles.title}>GetCourse</h1>
      <p className={styles.subtitle}>
        Интеграция с воронкой GetCourse: ссылка{' '}
        <code>https://yasna.chat/chat?email=name@telegram</code> (техническая почта) сохраняется до
        регистрации; при привязке к аккаунту начисляются бонусные бесплатные запросы к ИИ. После
        успешной оплаты в Ясне в GC уходит техническая почта в <code>user.email</code>, реальная — в{' '}
        <code>addfields.real_email</code>, группа «{paidGroupName}».
      </p>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Бонус за переход из GetCourse</h2>
        <label
          className={styles.hint}
          htmlFor="gc-free-bonus"
          style={{ display: 'block', marginBottom: '0.5rem' }}
        >
          Сколько бесплатных AI-запросов начислить при первом переходе из GetCourse
        </label>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            id="gc-free-bonus"
            className={styles.input}
            type="number"
            min={0}
            step={1}
            value={draft}
            disabled={loading || saving}
            onChange={(e) => setDraft(e.target.value)}
            style={{ maxWidth: '8rem' }}
          />
          <button
            type="button"
            className={styles.button}
            disabled={loading || saving || draft === String(bonus)}
            onClick={() => void save()}
          >
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
        {(loading || saving) && (
          <p className={styles.hint}>{saving ? 'Сохранение…' : 'Загрузка…'}</p>
        )}
        {notice && <p className={styles.hint}>{notice}</p>}
        {error && <div className={styles.error}>{error}</div>}
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Статус API</h2>
        <p className={styles.hint}>
          {apiConfigured
            ? 'GETCOURSE_API_URL и GETCOURSE_API_KEY заданы в окружении — отчёт об оплате будет уходить в GetCourse.'
            : 'В окружении не заданы GETCOURSE_API_URL / GETCOURSE_API_KEY — начисление бонуса за переход работает, отчёт об оплате в GC отключён.'}
        </p>
        <p className={styles.hint}>
          Пример ссылки из бота:{' '}
          <code>https://yasna.chat/chat?email=khor_spec@telegram</code>
        </p>
      </div>
    </div>
  );
}
