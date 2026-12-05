# PHYSICS FORWARD — Production Deployment & Launch Operations Guide (Step 18)

## 1. Single Authoritative Production Architecture

All four client applications communicate exclusively with **one authoritative backend API** and **one central database & storage layer**:

```
Student Mobile App ──┐
Student Website ─────┼──► Secure Production API (Express / Node.js) ──► Central Database + Storage
Teacher Panel ───────┤
Admin Portal ────────┘
```

- **No duplicate databases**: Mobile, Website, Teacher Panel, Admin Portal, Bengali, and English content all share the same authoritative persistence layer.
- **No duplicate business logic**: Enrollment eligibility, pricing, coupons, exam timers, attendance, progress sync, notifications, localization, toolkit items, and CMS publishing are enforced server-side.

---

## 2. Environment Separation & Launch Modes

Configure `NODE_ENV`, `APP_ENV`, and `LAUNCH_MODE` distinctly per environment (see `.env.example`):

| Variable | `development` | `staging` | `production` |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | `production` | `production` |
| `APP_ENV` | `development` | `staging` | `production` |
| `LAUNCH_MODE` | `development` | `staging` | `limited_verification` → `public` |
| `MAINTENANCE_MODE` | `false` | `false` | `false` (`true` during planned maintenance) |
| Demo Role Switcher | Enabled (dev/preview only) | Disabled (`403`) | Disabled (`403`) |
| OTP Dev Preview | Returned in dev payload | Suppressed | Suppressed |

### Controlled Launch Sequence
1. **Staging Validation (`APP_ENV=staging`)**: Verify migrations, CMS drafts/publishing, payment test keys, and health checks.
2. **Limited Verification (`LAUNCH_MODE=limited_verification`, `robots.allowIndexing=false`)**: Deploy production server, seed admin via `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD`, verify `/api/health/ready`, `/api/system/integrity`, and internal admin/teacher sign-ins.
3. **Public Launch (`LAUNCH_MODE=public`)**: Enable search indexing in Admin Portal → Website CMS → Robots/SEO if public indexing is desired, switch live payment gateway keys, and monitor `/api/health/ready`.
4. **Maintenance Mode (`MAINTENANCE_MODE=true` or `AppSettings.maintenanceMode`)**: Safely pauses public signups, checkouts, enquiries, and new exam starts with HTTP `503` while keeping `/api/health`, `/api/health/ready`, authentication, and Admin Portal active.

---

## 3. Domain, TLS/HTTPS, & CORS Configuration

Set portal URLs and explicit CORS origins in environment variables before launch:

- `APP_URL`, `WEBSITE_URL`, `STUDENT_APP_URL`, `TEACHER_PANEL_URL`, `ADMIN_PORTAL_URL`, `API_BASE_URL`
- `ALLOWED_ORIGINS`: Comma-separated list of permitted production HTTPS origins (for example: `https://physicsforward.in,https://www.physicsforward.in,https://app.physicsforward.in`)
- **TLS / Reverse Proxy**: Terminate HTTPS at the edge proxy / load balancer with HSTS enabled (`app.set('trust proxy', 1)` is active in Express so `x-forwarded-proto` and client IP rate limiting work accurately).
- **Bundle Protection**: In `NODE_ENV=production`, static asset serving explicitly returns HTTP `404` for `/server.cjs`, `*.cjs`, `*.map`, `/.env*`, and `/data/*`, and `npm run build` omits server `.map` files from `dist/`.

---

## 4. Database, Persistence & Initial Admin Bootstrap

- **Current Authoritative Persistence**: Atomic JSON store (`data/database.json`, parameterized via `PFW_DATA_DIR`) using unique temp-file write + atomic `fs.renameSync` to prevent partial writes.
- **Managed Database Upgrade Path**: For multi-instance horizontal scaling, attach managed PostgreSQL / Firestore (`DATABASE_URL`) behind `server/store.ts` while keeping every `/api/*` contract unchanged.
- **Initial Production Admin Bootstrap**:
  - Set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` (minimum 8 characters; strong passphrase recommended) in runtime environment before first boot.
  - When `NODE_ENV=production` and `INITIAL_ADMIN_PASSWORD` is configured during initial DB creation, non-admin demo accounts are automatically locked with CSPRNG random password hashes instead of development defaults.
  - Never hardcode or ship test credentials in client builds.

---

## 5. Storage Strategy (Public Media vs Private Content)

- **Public CMS Assets**: Served cleanly with extension/magic-byte verification and admin media metadata/alt text.
- **Protected Study Materials & Recordings**: Served only after enrollment/batch/RBAC checks using HMAC-SHA256 time-limited asset tokens signed with `CONTENT_SIGNING_SECRET`.
- **Cloud Object Storage**: Set `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ENDPOINT`, and `OBJECT_STORAGE_REGION` when ready to offload media to S3/GCS + CDN. Status in current workspace: **Not configured (using local persistent upload directory)**.

---

## 6. External Services Readiness Status (Honest Verification)

| Service / Capability | Current Runtime Status | Required Production Environment Keys |
| --- | --- | --- |
| Central API & Web/Static Server | **READY** | `PORT`, `NODE_ENV`, `APP_URL`, `ALLOWED_ORIGINS` |
| Session Signing (HMAC-SHA256) | **READY (ephemeral fallback in dev)** | `SESSION_SECRET` (32+ chars), `CONTENT_SIGNING_SECRET` |
| Payment Gateway & Webhooks | **NOT CONFIGURED** (pending merchant keys) | `PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET`, `PAYMENT_GATEWAY_WEBHOOK_SECRET` |
| Email Notifications (SMTP) | **NOT CONFIGURED** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` |
| Mobile Push / Web Push | **NOT CONFIGURED** (In-App & SSE Web are live) | `PUSH_PROVIDER`, `FCM_SERVER_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` |
| SMS / WhatsApp Alerts | **NOT CONFIGURED** | `SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
| Automated Live Video Room API | **NOT CONFIGURED** (validated links supported) | `LIVE_MEET_PROVIDER`, `LIVE_MEET_API_KEY` |
| Cloud Object Storage (S3/GCS) | **NOT CONFIGURED** (local disk active) | `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ENDPOINT` |
| Website Analytics | **NOT CONFIGURED** (no tracking injected) | `ANALYTICS_PROVIDER`, `GA_MEASUREMENT_ID` (or Admin CMS Analytics config) |
| External Error Monitoring | **NOT CONFIGURED** | `MONITORING_DSN`, `LOG_LEVEL` |
| Automated Production Backups | **Production backups not configured.** | `BACKUP_SCHEDULE`, `BACKUP_RETENTION_DAYS`, off-site snapshot bucket |

---

## 7. Backup & Restore Procedure

> **Explicit Status**: **Production backups not configured** in this workspace environment (no off-site backup bucket or cron scheduler is attached).

### Recommended Production Backup Procedure Before Launch
1. **Before any deployment or schema upgrade**, capture a consistent snapshot of `PFW_DATA_DIR/database.json` and `PFW_DATA_DIR/uploads/` (or `pg_dump` once `DATABASE_URL` is attached).
2. Store encrypted backups in an off-site bucket with retention (`BACKUP_RETENTION_DAYS=30`).
3. **Restore Verification Runbook**:
   - Enable `MAINTENANCE_MODE=true`.
   - Restore `database.json` and `uploads/` into `PFW_DATA_DIR` on staging or target instance.
   - Restart process and verify `GET /api/health/ready` (`200`) and Admin `GET /api/system/integrity` (`healthy: true`).
   - Disable `MAINTENANCE_MODE=false`.

---

## 8. Monitoring, Logging, Health & Timezone Handling

- **Health Endpoints (non-leaky — zero secrets, file paths, stack traces, or PII)**:
  - `GET /api/health`: Liveness + environment + launch/maintenance mode.
  - `GET /api/health/ready`: Probes DB read/write accessibility, upload storage readiness, session secret strength boolean, 15s background scheduler status, notification transport flags, payment webhook readiness, CMS publish readiness, and search readiness.
- **Admin Operations Diagnostics**:
  - `GET /api/system/integrations` (Admin permission required)
  - `GET /api/system/integrity` (Admin permission required)
  - `GET /api/audit-logs` (Immutable audit trail)
- **Timestamps & Timezones**:
  - All database timestamps, exam windows, live class schedules, notification schedules, and CMS scheduling timestamps are stored in **UTC ISO-8601** (`toISOString()`) and formatted safely for user timezone display (`Asia/Kolkata` default).

---

## 9. Rollback Readiness Plan (§34)

If an issue is discovered after deploying a release:

1. **Immediate Containment**: Set `MAINTENANCE_MODE=true` (via env or Admin Portal settings) to freeze public registrations, checkouts, and new exam starts while keeping Admin diagnostic endpoints online.
2. **Code Rollback**: Redeploy the previous known-good release tag / `dist/server.cjs` artifact and run `npm run start`.
3. **Database / Storage Restore**: Restore the pre-release snapshot of `PFW_DATA_DIR/database.json` and `PFW_DATA_DIR/uploads/` only if a breaking data mutation occurred; verify `GET /api/system/integrity`.
4. **CMS Rollback**: Use Admin Portal → Website CMS → **Revision History → Restore Revision** to revert homepage, custom pages, or legal pages instantly without code redeployment, then invalidate cache/publish.
5. **Config Rollback**: Revert `.env` secrets/feature flags and restart the server cleanly.

---

## 10. Step 18 Production Launch Checklist (§35)

| Area | Check Item | Status | Notes |
| --- | --- | --- | --- |
| Architecture | Single authoritative backend, DB & storage across all 4 apps | **READY** | Verified in Steps 1–18 tests |
| Production Build | `npm run build` (`vite build` + `esbuild server.ts`) & `tsc --noEmit` | **READY** | Server `.map` excluded; static bundle guarded |
| Auth & RBAC | scrypt hashes, HMAC Bearer tokens, MFA support, session revocation | **READY** | Persistent `SESSION_SECRET` required in prod env |
| Production Admin Bootstrap | `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` override | **READY** | Implemented in `server/store.ts`; set env vars on deploy |
| Demo Guardrails | `/api/auth/demo-switch` returns `403`, OTP preview hidden in prod | **READY** | Verified under `NODE_ENV=production` |
| CORS & Domains | `ALLOWED_ORIGINS` + portal domain validation | **READY** | Configure production HTTPS domains in env |
| Health & Readiness | Non-leaky `/api/health` and `/api/health/ready` | **READY** | Returns HTTP `200` (`503` if DB/storage fails) |
| Legal & Policy Pages | Editable bilingual Privacy Policy, Terms, Refund Policy in CMS | **READY** | Seeded in `cmsPages` with revision history |
| SEO & Crawling | Dynamic `/robots.txt`, `/sitemap.xml`, canonicals, JSON-LD, SSR meta | **READY** | Google Search Console submission is post-deploy |
| Multilingual (BN/EN) | Shared bilingual records & UI dictionary across all portals | **READY** | Bengali + English active |
| Payment Gateway | Razorpay / Stripe live merchant & webhook secrets | **NOT CONFIGURED** | Pending external merchant credentials |
| Email / Push / SMS / WhatsApp | External SMTP, FCM/VAPID, SMS, WhatsApp transport secrets | **NOT CONFIGURED** | In-App + Web SSE notifications are live |
| Live Class Provider API | Google Meet / Zoom automated API provisioning | **NOT CONFIGURED** | Validated meeting links active |
| Cloud Object Storage | S3 / GCS external bucket & CDN | **NOT CONFIGURED** | Local persistent upload store active |
| Analytics & Error Monitoring | External GA4 / Sentry DSN | **NOT CONFIGURED** | Pending `GA_MEASUREMENT_ID` / `MONITORING_DSN` |
| Production Backups | Automated scheduled off-site database & upload snapshots | **NOT CONFIGURED** | Configure host/bucket backup cron before GA launch |
| Custom Domain DNS & SSL | Live HTTPS certificate & DNS records | **PENDING** | Infrastructure action at deploy target |
