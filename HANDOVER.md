# PHYSICS FORWARD — Technical Handover & Production Readiness Documentation

**Brand:** PHYSICS FORWARD — *"Understand Physics. Move Forward."*  
**Architecture Model:** Single centralized Express/TypeScript backend + atomic file-backed store (`data/database.json`) + disk media storage (`data/uploads/`) serving all four interfaces over REST + SSE (`/api/*`).

---

## 1. System Architecture & Applications
1. **Applications Served by Single Origin (`server.ts` / Vite SPA):**
   - **Public Website & CMS Views (`src/components/website/`)**: Homepage, Program Detail, Dynamic CMS Pages (`/p/:slug`), Faculty, Testimonials, FAQs, Contact, Legal Pages, Sitemap (`/sitemap.xml`), and Robots (`/robots.txt`).
   - **Student Website Dashboard (`src/components/student/`)**: My Learning, Course/Video player with resume & progress, Live Classes, Study Materials, Assignments, Practice Question Bank, Timed Exams, Results, Attendance, Notifications, Physics Toolkit, Global Bilingual Search, Profile, and Support.
   - **Student Mobile App Interface (`src/components/mobile/`)**: Dedicated responsive mobile-first shell synced in real time via `x-portal: student_app` against the same backend API, enrollments, bookmarks, progress, and language preference endpoints.
   - **Teacher Panel (`src/components/teacher/`)**: Assigned Batches/Courses, Live Class management, Recorded Classes, Study Materials, Assignments evaluation, Question Bank contributions, Exam management & manual grading, Attendance, Announcements, and Teacher Analytics.
   - **Admin Portal (`src/components/admin/`)**: Central control plane for Academic Hierarchy, Courses, Batches, Live/Recorded Classes, Assessments, Orders/Payments/Coupons/Refunds, Notifications & Delivery Logs, Physics Toolkit CMS, Website CMS & SEO, Multilingual Glossary/Overrides, RBAC Roles/Permissions, Integration Readiness, System Integrity Diagnostics, and Audit Logs.

## 2. Backend, Database & Storage
- **Backend Entry (`server.ts`)**: Express server (322 API route handlers) mounting `server/store.ts`, `server/commerce.ts`, `server/integrations.ts`, `server/notifications.ts`, `server/toolkit.ts`, `server/cms.ts`, and `server/localization.ts`. Production build bundles to `dist/server.cjs` + `dist/assets/`.
- **Central Database (`server/store.ts`)**: Single authoritative state stored atomically via unique per-write temp file + rename (`data/database.json`). Supports `PFW_DATA_DIR` override for isolated test environments.
- **File & Media Storage (`data/uploads/`)**: Extension allowlist + magic-byte verification, sanitized filenames, path-traversal confinement, `nosniff` serving, and short-lived HMAC-signed access tokens (`/api/uploads/:id?token=...`) for protected course materials, recordings, and diagrams.

## 3. Authentication & Roles / Permissions
- **Authentication**: Salted `scrypt` password hashes stored separately (`db.passwords`), HMAC-SHA256 bearer tokens bound to server-side `db.sessions`, brute-force login lockout (5 attempts), OTP reset throttling (5 attempts) with full active-session revocation on password reset, and optional Admin MFA OTP challenge. Demo role switching (`/api/auth/demo-switch`) and dev OTP hints are strictly disabled when `NODE_ENV=production`.
- **Roles (`DEFAULT_ROLE_PERMISSIONS`)**: `super_admin`, `admin`, `academic_admin`, `finance_admin`, `content_manager`, `support_staff`, `teacher`, and `student`. Enforced server-side via `requireAuth`, `requireAdmin`, `requireAdminOrTeacher`, `requirePermission(...)`, teacher scope checks (`teacherCanAccessScope`), and student ownership/enrollment checks.

## 4. Academic, Assessment & Learning Modules
- **Academic Hierarchy**: `Board → Medium → Class → Program → Subject → Course → Chapter → Topic → Lesson → Assessment`. Competitive programs (`NEET`, `JEE Mains`, `WBJEE`, `Foundation`, or dynamically added programs) operate cleanly without mandatory school-class restrictions.
- **Courses & Batches**: Full Draft / Published / Active / Completed / Archived lifecycles; batch capacity limits enforced on checkout and student roster updates; waitlist support when full.
- **Live Classes & Recordings**: Lifecycle state machine (`draft`, `scheduled`, `live`, `completed`, `cancelled`, `archived`), teacher/batch conflict warnings, student reminders, join tracking, and recording attachment.
- **Assignments & Question Bank**: Text/file assignment submissions, teacher grading/resubmission workflows; 5 question bank types (`mcq`, `multiple_select`, `true_false`, `numerical`, `short_answer`) with review/publish workflow and immutable version snapshots (`db.questionVersions`).
- **Exams & Results**: Server-authoritative timer/schedule bounds (`scheduledStart`/`scheduledEnd`), session locking against duplicate submissions (`409`), server-side scoring + manual grading for descriptive questions, delayed/manual result publication, and historical `questionSnapshots` isolation so later question edits never alter past student scores.

## 5. Commerce, Notifications, Toolkit, Multilingual & CMS
- **Payments, Coupons & Enrollments (`server/commerce.ts`)**: Server-side pricing snapshots, coupon validation (dates, min order value, usage limits, course/program/batch restrictions), idempotent checkout (`idempotencyKey`), Razorpay/Stripe signature + 300s replay-window webhook verification, and policy-driven refunds (`immediate_revoke`, `delayed_revoke`, `retain_access`).
- **Notifications (`server/notifications.ts`)**: Event-driven in-app/web notification center with SSE live updates, targeting rules, read/unread sync across web/mobile, preferences, retry tracking, and delivery audit records.
- **Physics Toolkit (`server/toolkit.ts`)**: Formula Bank, Structured Calculator engine, Affine/Multiplicative Unit Converter, Constants, Concept Library, Quick Revision, Diagrams, Search, and User Bookmarks — all manageable from Admin Portal.
- **Multilingual (`server/localization.ts`)**: Unified Bengali (`bn`) and English (`en`) content fields + terminology glossary + language-preference persistence across Web & Mobile.
- **Website CMS & SEO (`server/cms.ts`)**: Component-block page builder with HTML/script rejection, Draft/Preview-Token/Schedule/Publish/Unpublish/Archive workflow, revision restore, redirect rules, Open Graph/canonical meta, `/sitemap.xml`, and `/robots.txt` excluding `/admin`, `/teacher`, `/dashboard`, `/student-app`, `/api/`, and `/preview`.

## 6. Security, Testing & Diagnostics
- **Security Posture**: Global iFrame-compatible CSP (`object-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, prototype-pollution key filtering, strict mass-assignment whitelists, and comprehensive audit logs (`db.auditLogs`). Refer to `walkthrough.md` for full Security Summary & PoC Verification.
- **Automated Test Suites**:
  - `tests/step16_audit.test.ts` (Unit, Security Regression, E2E, Concurrent Load — `22/22` passed).
  - `tests/step17_integration.test.ts` (Architecture, Academic/Batch lifecycles, 7-role RBAC Matrix, Commerce/Refunds, Concurrent Webhook Idempotency, 5-Type Question Bank & Versioning, Mobile/Web Sync, CMS/SEO, Integrity, Performance — `11/11` passed).
- **Diagnostics Endpoints**: `GET /api/health` (public health), `GET /api/system/integrations` (admin readiness checklist), and `GET /api/system/integrity` (admin live orphan/duplicate/capacity anomaly scan).

## 7. Production Deployment, External Integrations, Backup & Monitoring Requirements
- **Hosting & Runtime**: Node.js >= 20, `npm run build` followed by `NODE_ENV=production npm start` behind HTTPS/TLS reverse proxy; set strong `SESSION_SECRET` (32+ chars) and optional `CONTENT_SIGNING_SECRET`.
- **External Integrations (Require Real Credentials Before Live External Activation)**:
  - Payment Gateway (`PAYMENT_GATEWAY_PROVIDER`, `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET`, `PAYMENT_GATEWAY_WEBHOOK_SECRET`) — **Not configured**.
  - Email SMTP / Relay (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `EMAIL_RELAY_WEBHOOK_URL`) — **Not configured**.
  - SMS / OTP & WhatsApp (`SMS_PROVIDER`, `SMS_PROVIDER_API_KEY`, `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`) — **Not configured**.
  - Mobile/Web Push (`PUSH_PROVIDER`, `FCM_SERVER_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) — **Not configured**.
  - Live Class Provider API (`LIVE_MEET_PROVIDER`, `LIVE_MEET_API_KEY`) — **Not configured** (manual validated meeting URLs supported).
  - Cloud Object Storage (`OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_ENDPOINT`) — **Not configured** (local `data/uploads/` active).
  - External Managed SQL/NoSQL Database & Automated Backups / Restore Cron / External APM Monitoring — **Not configured**.
- **Known Limitations**:
  - Current persistence uses a single-node atomic JSON store (`data/database.json`) suitable for single-instance deployment; horizontal multi-node scaling requires migrating `server/store.ts` to PostgreSQL/Firestore.
  - Transitive npm advisories remain in upstream Express `4.x` (`body-parser@1.20.8`, `qs@6.16.0`), `vite@6.x` dev tooling, `source-map-js@1.2.1`, and `@google/genai > ws@8.21.3`; upgrading requires coordinated major version bumps (`express@5`, `vite@7`).
