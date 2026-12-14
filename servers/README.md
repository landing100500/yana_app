# Сервер yana (production)

## Сервер

| | |
|---|---|
| IP | `159.194.249.49` |
| ОС | Ubuntu 26.04 LTS |
| SSH | `root@159.194.249.49` (вход по паролю) |
| App-пользователь | `app` (без sudo), проекты в `/srv/apps/` |

**Установлено:** git, curl, dnsutils, build-essential, ffmpeg + ffprobe (`libmp3lame`), Node.js 22 LTS (NodeSource), PM2 + pm2-logrotate (10M, 7 файлов), Caddy (официальный apt), ufw (OpenSSH/80/443), fail2ban (sshd), unattended-upgrades (только security), swap 2 ГБ.

**База знаний (видео/голос):** системный `ffmpeg`/`ffprobe` с `libmp3lame`; Whisper идёт через OpenAI (`API_GPT`). `/tmp` на сервере — tmpfs ~1 ГБ, поэтому у PM2 задано `TMPDIR=/srv/apps/yana/tmp` (диск, ~21 ГБ свободно). В Caddy: `request_body max_size 2GB`, таймауты reverse_proxy 3600s под длинную транскрибацию.

PM2 автозапуск: systemd unit `pm2-app` (`pm2 startup systemd -u app --hp /home/app`).

---

## Проекты

### yana

| | |
|---|---|
| Репозиторий | `landing100500/yana_app` |
| Ветка | `main` |
| Путь | `/srv/apps/yana` |
| Порт | `3000` (только `127.0.0.1`) |
| Домены | `yasna.chat` (основной), `www.yasna.chat` → редирект на без www |
| Node | v22.x |
| PM2 name | `yana` |
| Ecosystem | `/srv/apps/yana.ecosystem.config.cjs` (вне git) |
| `.env` | `/srv/apps/yana/.env.local` (chmod 600, владелец `app`) |
| Маркер деплоя | `/srv/apps/yana/DEPLOYED` (`date`, `commit`) |

Переменные в `.env.local` (только имена):  
`ADMIN_ALERTS_EMAIL`, `API_GPT`, `OPENAI_PROXY` (HTTP egress для OpenAI, напр. `http://user:pass@host:port`), `GETCOURSE_API_URL`, `GETCOURSE_API_KEY`, `GETCOURSE_PAID_GROUP_NAME`, `API_ID_SMS`, `API_UNISENDER_GO`, `APP_URL`, `CRON_SECRET`, `DB_HOST`, `DB_NAME`, `DB_PASSWORD`, `DB_USER`, `JWT_SECRET`, `MAIL_*`, `N8N_WEBHOOK_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NODE_ENV`, `OPENAI_*`, `SMS_RU_API_ID`, `SMTP_*`, `UNISENDER_GO_*`, `YOOKASSA_*`.

**GetCourse:** ссылка `/chat?email=name@telegram` (техническая) → cookie → привязка + бонус AI (админка «GetCourse»). После оплаты ЮKassa — POST в GC: `user.email` = техническая, `addfields.real_email` = реальная, группа «Оплатил ЯСНА». Legacy `?gc_id=` ещё поддерживается.

Caddy: `/etc/caddy/Caddyfile` — `encode zstd gzip` + `reverse_proxy 127.0.0.1:3000` с `Host` / `X-Forwarded-Host` / `X-Forwarded-Proto`. HTTP → HTTPS и www → apex делает Caddy.

**DNS:** A-записи `yasna.chat` / `www.yasna.chat` должны указывать на `159.194.249.49`. Пока смотрят на старый IP — Let's Encrypt сертификат не выдастся; после смены DNS Caddy подхватит ACME сам (или `systemctl reload caddy`).

---

## Как обновить проект

1. Запушить изменения в GitHub (`main`).
2. На сервер: `ssh root@159.194.249.49`
3. Деплой: `sudo -iu app deploy-app yana`
4. Проверить: `https://yasna.chat/` (после DNS)

Скрипт `/usr/local/bin/deploy-app`: `git pull --ff-only` → `npm ci` → `npm run build` → `pm2 reload yana --update-env` → curl локального порта → запись `DEPLOYED`. При локальных правках в `/srv/apps/yana` — остановится с ошибкой.

---

## Откат

```bash
sudo -iu app bash -lc '
  cd /srv/apps/yana
  # взять прошлый commit из DEPLOYED или git log
  git checkout <commit>
  npm ci
  npm run build
  pm2 reload yana --update-env
'
```

---

## Логи и перезапуск

```bash
sudo -iu app pm2 logs yana
sudo -iu app pm2 restart yana
sudo -iu app pm2 status

journalctl -u caddy -f
# конфиг: /etc/caddy/Caddyfile
# после правок: caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy
```

---

## MySQL Beget

Рабочая БД — MySQL на Beget (`DB_HOST` / `DB_*` в `.env.local`). С IP `159.194.249.49` TCP на `DB_HOST:3306` проверялся как OK при деплое. Если позже отвалится: `timeout 5 bash -c 'echo >/dev/tcp/$DB_HOST/3306'`. Ключи `NEXT_PUBLIC_SUPABASE_*` на сервере оставлены — нужны для сборки/части admin API (RAG/ingest).
