# PRD booq: Platform Short-Video CRM & Creator

Dec 10, 2026 · @productsimrsfinance37

## 1. Ringkasan produk

**Konteks pemakaian (diperbarui 11 Des 2026): booq adalah alat internal untuk developer sendiri, bukan produk komersial.** Akibatnya untuk seluruh dokumen ini:

- Tidak ada paket berbayar, Stripe, invoice, pajak atau trial. "Kredit" diganti **anggaran internal**: biaya nyata ke provider AI dicatat dalam USD per job, dengan batas harian dan bulanan per workspace supaya tidak kebobolan (lihat 14.6).
- Batas per paket (jumlah workspace, kursi, render bersamaan) menjadi nilai konfigurasi biasa, bukan aturan bisnis.
- Deploy bisa satu server atau satu cluster kecil milik sendiri. Multi-workspace tetap dipertahankan karena tiap workspace punya gaya dan karakter sendiri (lihat bagian 8A).
- Aplikasi di tiap platform sosmed berjalan dalam mode developer dengan akun sendiri. Ini cukup untuk Meta (Instagram, Facebook, Threads) selama akunnya diberi peran di aplikasi. Untuk TikTok, aplikasi yang belum diaudit hanya bisa memposting privat, dan project YouTube yang belum diverifikasi juga mengunggah sebagai privat. Untuk posting publik otomatis di dua platform itu tetap perlu audit, atau posting publiknya dilakukan manual. Aturan ini perlu dicek ulang ke dokumentasi resmi.
- Fokus kualitas bergeser ke **engine video yang konsisten**: gaya visual, karakter, suara dan dunia di satu workspace harus selalu sama dari short ke short.

booq adalah platform short-video CRM untuk kreator dan tim konten: satu tempat untuk riset ide, menulis script dengan AI, menghasilkan video 9:16, menjadwalkan dan memposting otomatis ke 6 platform, membalas komentar, dan membaca analytics, dengan AI agent yang bekerja lewat MCP. PRD ini menjadi acuan membangun versi produksi dari desain Figma (27 layar) dan prototipe HTML booq.

**Stack yang dipilih:** backend Rust (Axum + Tokio + SQLx + PostgreSQL + Redis + NATS JetStream), object storage S3-compatible, render worker Rust + FFmpeg + Remotion/Chromium headless, frontend Next.js 15 (App Router) di monorepo Turborepo dengan micro module per fitur dan design system bersama, SDK TypeScript dan Rust yang di-generate dari OpenAPI.

### Tujuan

- Kreator bisa membuat 1 short dari ide sampai terjadwal di 6 platform dalam waktu kurang dari 10 menit kerja aktif.
- Semua proses berat (script, voice, shot, render, caption, publish, riset) berjalan sebagai **Job** yang bisa dilacak per tahap, di-retry, dan direvisi per bagian.
- Tidak ada yang terposting tanpa persetujuan manusia, kecuali workspace menyalakan aturan auto-post secara eksplisit.
- Platform terbuka: booq bisa dipanggil dari luar sebagai **MCP server** dan API, dan bisa memanggil tool luar sebagai **MCP client**.

### Persona

| Persona | Kebutuhan utama | Peran default |
| --- | --- | --- |
| Kreator solo | Produksi cepat, jadwal otomatis, kredit hemat | Owner |
| Tim konten agensi | Banyak workspace (brand), approval, pembagian tugas | Owner/Admin/Editor |
| Reviewer klien | Melihat dan menyetujui video sebelum terbit | Reviewer |
| Developer/integrator | API, webhook, MCP, otomasi n8n/Zapier | API key / MCP |

### Metrik sukses

| Metrik | Target 6 bulan setelah rilis |
| --- | --- |
| Waktu dari ide ke terjadwal (median) | < 10 menit kerja aktif |
| Job render sukses tanpa intervensi | ≥ 95% |
| Post terjadwal yang terbit tepat waktu (±2 menit) | ≥ 99% |
| Token sosmed kedaluwarsa yang terdeteksi sebelum jadwal post | 100% |
| p95 latency API baca | < 200 ms |

### Ruang lingkup

- **Masuk:** semua halaman dan alur di bagian 2, multi-workspace, 6 platform (TikTok, Instagram, YouTube, Facebook, Threads, X), AI multi-provider, MCP server dan client, billing berbasis kredit.
- **Belum masuk v1:** LinkedIn, Pinterest, Snapchat, aplikasi mobile native, marketplace template publik, white-label.

## 2. Inventaris fitur, dari terkecil sampai terbesar

Prototipe booq punya 26 rute, 92 aksi, 14 modal dan 32 dropdown. Semuanya dipetakan di bawah ke 5 tingkat: primitif UI, komponen, fitur, modul, dan sistem. Setiap baris menyebut logic backend yang dibutuhkan, supaya tidak ada tombol yang tidak punya endpoint.

### Tingkat 1: primitif UI (tanpa logic server)

Button (primary, ghost, quiet, danger, icon), Input, Textarea, Select, Toggle, Checkbox, Radio, Segmented control, Chip status, Pill filter, Badge hitungan, Avatar (orang, workspace, brand), Logo platform, Icon (Solar line + filled), Progress bar, Progress ring, Spinner titik (generating), Ikon Thinking (infinity animasi), Tooltip, Skeleton, Empty state, Toast (ok, info, warn, error), Kbd shortcut, Divider, Scroll area dengan scrollbar tersembunyi.

### Tingkat 2: komponen (state lokal + 1 panggilan API)

| Komponen | Dipakai di | Logic backend |
| --- | --- | --- |
| Dropdown pilihan (sel, sort, range, yr) | Semua halaman | Tidak ada, atau query param list |
| Dropdown multi-platform (platf, plat) | Pipeline, Calendar, Accounts, Research | Filter `platform[]` di endpoint list |
| Dropdown stage / status job / status post | Pipeline, Jobs, Calendar | `PATCH` stage/status dengan validasi state machine |
| Bulk menu (stage, assign, day, retry, cancel, archive) | Pipeline, Jobs | Endpoint bulk dengan batas 100 item dan hasil per item |
| Row menu, card menu, column menu | Tabel dan kanban | Aksi per entitas (duplicate, archive, delete) |
| Role picker | Team | `PATCH /members/{id}` + cek RBAC |
| Workspace switcher (ws) | Sidebar | Ganti `active_workspace_id` di sesi |
| Account menu (me) | Sidebar | Profil, sign out, theme |
| Notification panel (notif, tab All/Mentions/Jobs/Accounts) | Topbar | `GET /notifications`, `POST /notifications/read` |
| Model picker (agmodel) dengan effort Low/Medium/High | Agent, Script, Video Studio | `GET /ai/models` dari registry provider |
| Session picker (agsess) | Agent | `GET/POST/DELETE /agent/sessions` |
| Command palette ⌘K | Global | `GET /search?q=` lintas entitas |
| Date range picker + kalender | Analytics, Dashboard | Query `from`, `to`, `tz` |
| Pagination dan load more | Tabel | Cursor pagination |
| Export CSV | Jobs, Research, Analytics | `POST /exports` sebagai job async |
| Credit ring (52%) | Composer agent, Settings | `GET /billing/usage` |

### Tingkat 3: fitur (alur lengkap dalam satu halaman)

| Fitur | Halaman | Aksi prototipe | Logic backend inti |
| --- | --- | --- | --- |
| Buat short | Modal newshort | Idea, series, due, platform, panjang 15/30/45/60s, toggle "Claude tulis script" (±4 kredit) | Buat `short` di stage Ideas atau Scripting, opsional enqueue job `script.generate` |
| Buat job | Modal newjob | Tipe: Create video 126 kr, Re-render 40, Voice-over 12, Captions 6, Thumbnail 8 | Estimasi biaya, reservasi kredit, enqueue job |
| Detail job + revisi | Drawer job, modal rev | Lihat 6 tahap, riwayat revisi, minta revisi bagian tertentu (shot 12, hook, audio) | Revisi membuat child job dengan `scope` terbatas, versi baru aset |
| Kontrol job | Jobs | retry, pause, cancel, delete, bulkRetry, bulkCancel, bulkArchive | Transisi state machine + idempotensi |
| Script Studio | script | scriptAsk, restoreVer, applyCm, resolveCm, togPlat, rmSrc, addsrc, scriptTool, saveTpl, voicePrev | Draft beat sheet, versi, komentar inline, sumber (Notion, Drive, YouTube) |
| Video Studio | video | shotStep, studioQuick, genShot, addStock, addChar, record, upload, panel AI/Video/Audio/Image/Subtitles/Text/Elements/Brand Kit/Settings | Timeline JSON, generate per shot, regenerate shot, render final |
| Composer | composer | togPlat, aiCaption, useYt, bestTime, addTag, saveDraft, reqApproval, publishNow, schedule | Varian caption per platform, validasi aturan platform, buat `post` per target |
| Approval | Modal approve, Team | approvePost, approveDay, reqApproval | Workflow approval berlapis, audit |
| Kalender | calendar (bulan, minggu, list) | calToday, calDay, weekSlot, fillDay, fillGaps, autofill, hideGap, sync | Query post per rentang, slot kosong, sinkron Google Calendar 2 arah |
| Post gagal | Calendar, Accounts | retryPost, reconnect | Retry publish dengan backoff, cek token |
| Inbox | inbox | inFold, inAcc, sendReply, rewriteReply, markDone, undoDone, readAll, makeShort | Tarik komentar/DM, tag otomatis (Question, Idea, Brand deal, Needs a human), balasan AI, ide ke short |
| Channel Research (ATM) | research, channel | research form, rerunChan, rmChan, atmPlan, sbMake, addIdeas | Scrape post publik lewat API resmi atau provider, analisis AI "Content DNA", rencana Amati Tiru Modifikasi |
| Agent chat | agent, Ask agent bar | agentAsk, newChat, openSess, delSess, addIdea, addIdeas, Approvals panel | Loop LLM + tool call MCP, persetujuan untuk aksi berisiko, sesi |
| Asset Library | assets, asset | upload, newFolder, delAssets, movefolder, assetToStudio, filterSer | Upload multipart ke S3, transcoding, folder, kuota storage |
| Accounts | accounts, account | connect, reconnect, syncAcc, accPanel | OAuth per platform, refresh token, health check |
| Integrations | integrations, integration | intToggle, Add custom MCP, tab Permissions | Katalog integrasi, OAuth/API key tersimpan terenkripsi, izin per tool |
| Team | team, member | invite, role, resendInvite, tfaRemind, focusInvite | Undangan email, RBAC, wajib 2FA |
| Workspaces | workspaces, workspace | nwsOpen (3 langkah), nwsAcc, nwsMem, switchWs | Tenant baru, salin pengaturan, akun per workspace |
| Settings | workspace-settings | General, Brand voice, Posting, Notifications, Billing and plan, API keys, Security, Delete workspace | Pengaturan workspace, brand voice untuk prompt, kunci API, hapus dengan masa tenggang |
| Automations | Modal automations | Retry render sekali, draft balasan komentar, post yang disetujui di jam terbaik | Rule engine sederhana dipicu event |
| Sign in dan onboarding | signin, onboarding (4 langkah: Workspace, Accounts, Team, First short) | signin, obAcc, obIdea, obStep | Auth OIDC/magic link, wizard yang menyimpan progres |

### Tingkat 4: modul (gabungan fitur, satu micro module frontend + satu service domain)

1. **Content**: shorts, series, pipeline 7 stage (Ideas, Scripting, Producing, Needs revision, Ready to post, Scheduled, Published), komentar internal, tag.
2. **Studio**: script, storyboard, shot, voice, musik, caption, timeline, render.
3. **Jobs**: orkestrasi semua pekerjaan berat, revisi, biaya.
4. **Publishing**: composer, post, jadwal, approval, auto-post, kalender.
5. **Social**: akun, OAuth, sinkron metrik, inbox komentar/DM.
6. **Insights**: analytics, best time, channel research.
7. **Agent**: chat, sesi, tool, approval agent, automations.
8. **Assets**: file, folder, brand kit, template.
9. **Platform**: auth, workspace, team, RBAC, billing, notifikasi, integrasi, API key, MCP server.

### Tingkat 5: sistem

Multi-tenant (workspace), event bus, job orchestrator, AI gateway, MCP gateway, social connector layer, render farm, media pipeline, billing dan kredit, observability, keamanan.

## 3. Arsitektur sistem tingkat tinggi

&#91;embedded content: arsitektur booq · 5 lapisan dari klien sampai layanan luar\]

Request API hanya memvalidasi, menulis ke Postgres dan mencatat event di outbox dalam satu transaksi, lalu langsung membalas. Semua pekerjaan yang lama atau menyentuh pihak luar (AI, render, upload ke sosmed, sinkron metrik) berjalan di pekerja lewat NATS JetStream, sehingga API tetap cepat dan setiap langkah bisa di-retry tanpa efek ganda. Status job dan post dikirim balik ke browser secara realtime lewat Redis pub/sub dan WebSocket.

**Alur singkat satu short:** ide di pipeline → job dibuat (kredit di-reserve) → worker menjalankan script dan voice-over lewat AI gateway → render membuat MP4 dan caption → composer membuat post per platform → approval → scheduler memicu publish tepat waktu → worker mengunggah lewat API resmi platform → metrik dan komentar ditarik kembali ke analytics dan inbox.

**Deploy:** container di Kubernetes (atau Fly.io/ECS untuk tahap awal), autoscaling worker dan render berdasarkan panjang antrean, render di node dengan CPU/GPU besar dan sandbox tanpa akses jaringan selain storage. Lingkungan: local (docker compose), staging, production; migrasi database dijalankan sebelum deploy dengan pola expand-contract.

## 4. Backend Rust: stack, workspace crates dan packages

Backend adalah satu Cargo workspace dengan 5 binary (api, worker, render, scheduler, mcp) yang berbagi crate domain. Satu repo, banyak binary, supaya model data dan aturan bisnis tidak terduplikasi tetapi tiap beban kerja bisa diskalakan sendiri.

### Pilihan library

| Kebutuhan | Pilihan | Alasan |
| --- | --- | --- |
| Runtime async | tokio | Standar ekosistem |
| HTTP server | axum + tower + tower-http | Middleware (auth, trace, rate limit, CORS, compression) |
| Realtime | axum WebSocket + SSE | Progres job, streaming agent, notifikasi |
| Database | PostgreSQL 16 + sqlx (compile-time checked) | Query diperiksa saat build, tanpa ORM berat |
| Migrasi | sqlx-migrate | Satu folder `migrations/` |
| Cache, lock, rate limit | Redis (fred) | Token bucket, distributed lock, idempotency key |
| Antrian dan event bus | NATS JetStream (async-nats) | Durable stream, ack, redelivery, DLQ |
| Object storage | S3/R2/MinIO (aws-sdk-s3) | Presigned upload multipart |
| Media | FFmpeg (subprocess, crate `ffmpeg-sidecar`), Remotion atau Chromium headless untuk layer motion | Render 1080×1920 |
| HTTP client | reqwest + reqwest-middleware + reqwest-retry | Panggilan platform dan AI |
| Serialisasi | serde, serde\_json |  |
| OpenAPI | utoipa + utoipa-axum | Spec dihasilkan dari kode, jadi sumber SDK |
| Validasi | validator / garde | DTO masuk |
| Auth | jsonwebtoken, openidconnect, argon2, webauthn-rs | Sesi, OIDC, passkey |
| Kriptografi | aes-gcm (envelope encryption via KMS), ring | Token OAuth dan API key pihak ketiga |
| Observability | tracing, tracing-opentelemetry, opentelemetry-otlp, metrics + prometheus exporter | Trace lintas service |
| Error | thiserror (library), anyhow (binary) |  |
| Konfigurasi | figment / config + secrecy | Rahasia tidak pernah tercetak di log |
| MCP | rmcp (SDK Rust resmi MCP) | Server dan client MCP |
| Testing | cargo-nextest, testcontainers, insta (snapshot), wiremock | Integrasi dengan Postgres/Redis/NATS nyata |
| Cron | tokio-cron-scheduler | Hanya di binary scheduler |

### Struktur workspace

```
booq/
├─ Cargo.toml                # [workspace]
├─ apps/
│  ├─ api/                   # REST + WebSocket + webhooks masuk
│  ├─ worker/                # konsumen job umum (AI, publish, sync, riset)
│  ├─ render/                # konsumen job render (GPU/CPU node, FFmpeg)
│  ├─ scheduler/             # cron: jadwal post, refresh token, sync metrik
│  └─ mcp/                   # booq sebagai MCP server (Streamable HTTP + stdio)
├─ crates/
│  ├─ booq-core/             # tipe dasar: Id<T>, Money, Credits, Timestamp, Error, Result
│  ├─ booq-config/           # konfigurasi + secrets
│  ├─ booq-db/               # pool, transaksi, repository trait + impl sqlx
│  ├─ booq-auth/             # sesi, OIDC, API key, RBAC, policy
│  ├─ booq-tenancy/          # workspace scope, row-level security helper
│  ├─ booq-events/           # definisi event, outbox, publisher NATS
│  ├─ booq-jobs/             # orkestrator job, state machine, retry, DLQ
│  ├─ booq-billing/          # kredit, reservasi, ledger, plan, Stripe
│  ├─ booq-storage/          # S3, presign, multipart, lifecycle
│  ├─ booq-media/            # probe, transcode, thumbnail, waveform, FFmpeg graph
│  ├─ booq-render/           # timeline → render plan → output
│  ├─ booq-ai/               # AI gateway: provider trait, routing, biaya, guardrail
│  │  └─ providers/          # anthropic, openai, gemini, elevenlabs, kling, veo, runway, ...
│  ├─ booq-social/           # connector trait + adapter per platform
│  │  └─ platforms/          # tiktok, instagram, facebook, threads, youtube, x
│  ├─ booq-publish/          # composer, validasi aturan platform, publish pipeline
│  ├─ booq-content/          # short, series, pipeline stage, komentar
│  ├─ booq-studio/           # script, storyboard, shot, voice, caption
│  ├─ booq-inbox/            # komentar, DM, tagging, balasan
│  ├─ booq-insights/         # analytics, best time, channel research
│  ├─ booq-agent/            # loop agent, sesi, approval, automations
│  ├─ booq-mcp/              # server tool registry + client ke server luar
│  ├─ booq-integrations/     # katalog, OAuth generik, Google Calendar, Notion, Drive, Slack
│  ├─ booq-notify/           # notifikasi in-app, email, push, webhook keluar
│  ├─ booq-http/             # extractor, error → problem+json, pagination, idempotency
│  └─ booq-telemetry/        # tracing, metrics, audit log
├─ sdk/
│  ├─ rust/                  # booq-sdk (crate publik)
│  └─ openapi.json           # dihasilkan oleh utoipa
├─ migrations/
├─ deploy/                   # Dockerfile per app, Helm chart, Terraform
└─ xtask/                    # cargo xtask: gen-openapi, gen-sdk, seed, lint
```

### Aturan arsitektur

- **Lapisan:** `apps/*` hanya berisi wiring (router, konsumen, DI). Logic ada di crate domain. Crate domain tidak boleh bergantung pada axum.
- **Hexagonal:** setiap domain mendefinisikan trait port (misalnya `ShortRepo`, `SocialConnector`, `AiProvider`), dan adapter ada di crate infrastruktur. Ini membuat test unit tidak butuh jaringan.
- **Transactional outbox:** setiap perubahan yang memicu event ditulis ke tabel `outbox` dalam transaksi yang sama, lalu relay mengirim ke NATS. Tidak ada event hilang dan tidak ada event untuk transaksi yang batal.
- **Idempotensi:** semua `POST` yang membuat sesuatu menerima header `Idempotency-Key` (disimpan 24 jam di Redis + tabel), semua konsumen job idempoten berdasarkan `job_id` + `attempt`.
- **Error:** satu enum `AppError` dipetakan ke `application/problem+json` dengan `type`, `title`, `status`, `detail`, `code` stabil (misalnya `credits.insufficient`, `social.token_expired`).
- **Waktu:** semua disimpan UTC (`timestamptz`), zona waktu workspace (default Asia/Jakarta) dipakai hanya untuk tampilan dan penjadwalan.
- **ID:** UUIDv7 di database, prefix manusia di API dan UI (`S-108`, `JOB-1042`) sebagai `display_id` per workspace.
- **Feature flag:** tabel `feature_flags` + cache Redis, dicek lewat `booq-core::flags`.

### Binary dan skala

| Binary | Tugas | Skala |
| --- | --- | --- |
| api | REST, WS/SSE, webhook masuk, OAuth callback | Horizontal, stateless |
| worker | Job AI teks, voice, publish, sync, riset, export | Horizontal per subject NATS |
| render | Generate shot (panggil provider video), compose, encode | Node CPU besar / GPU, autoscale dari panjang antrian |
| scheduler | Cron dan pemicu waktu (post jatuh tempo, refresh token, sync metrik) | 1 leader aktif (lock Redis), 1 standby |
| mcp | MCP server publik untuk client luar | Horizontal, stateless |

## 5. Model data dan skema database

Semua tabel bisnis punya `workspace_id` dan dilindungi Row Level Security PostgreSQL (`SET app.workspace_id` per transaksi), jadi kebocoran antar workspace tertahan di lapisan database, bukan hanya di kode. Kolom standar di setiap tabel: `id uuid (v7)`, `workspace_id`, `created_at`, `updated_at`, `created_by`, `deleted_at` (soft delete), `version int` (optimistic locking).

### Identitas, tenant dan akses

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| users | email (unik, citext), name, avatar\_url, locale, tz, mfa\_enabled, last\_seen\_at | Satu user bisa di banyak workspace |
| auth\_identities | user\_id, provider (google, apple, email, passkey), subject, data | Login sosial dan passkey |
| sessions | user\_id, token\_hash, device, ip, expires\_at, active\_workspace\_id | Cookie httpOnly, rotasi |
| workspaces | name, slug, avatar\_url, brand\_color, about, language (id, en, both), timezone, plan\_id, owner\_id, status (active, suspended, pending\_delete), delete\_after | Tenant |
| memberships | workspace\_id, user\_id, role (owner, admin, editor, reviewer, viewer), status (invited, active), invited\_by | Unik (workspace, user) |
| invitations | workspace\_id, email, role, token\_hash, expires\_at, accepted\_at | Kedaluwarsa 7 hari |
| role\_permissions | role, permission | Matriks izin, bisa di-override per workspace |
| api\_keys | workspace\_id, name, prefix, key\_hash, scopes\[\], last\_used\_at, expires\_at, revoked\_at | Ditampilkan sekali saat dibuat |
| audit\_logs | workspace\_id, actor (user, api\_key, agent, system), action, target\_type, target\_id, diff jsonb, ip | Append-only, partisi per bulan |

### Konten dan studio

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| series | name, color, default\_platforms\[\], default\_length | Reptile room, Cat corner, dan lain-lain |
| shorts | display\_id (S-108), title, series\_id, stage (enum 7), target\_platforms\[\], length\_sec (15/30/45/60), due\_date, scheduled\_at, owners\[\], source (manual, inbox, research, agent), source\_ref, current\_script\_id, current\_render\_id, cover\_asset\_id, notes, tags\[\] | Entitas pusat |
| short\_events | short\_id, kind, payload, actor | Timeline aktivitas per short |
| comments\_internal | target\_type (short, script\_beat, shot), target\_id, body, anchor jsonb, resolved\_at, author\_id | Komentar tim, bukan komentar sosmed |
| scripts | short\_id, version, model, tone, language, beats jsonb, word\_count, read\_sec, brand\_voice\_score, sources jsonb, created\_by\_job\_id | Versi immutable, restore = salin jadi versi baru |
| script\_beats | script\_id, idx, kind (hook, setup, loop, twist, rule, cta), text, est\_sec | Dipakai storyboard |
| storyboards | short\_id, script\_id, version, aspect (9:16, 1:1, 16:9), fps, resolution, style\_preset, shots\_count |  |
| shots | storyboard\_id, idx, beat\_idx, duration\_ms, prompt, negative\_prompt, provider, model, seed, camera, motion, character\_id, status (pending, generating, ready, failed, locked), asset\_id, attempts | Unit generate terkecil |
| characters | workspace\_id, name, kind (avatar, mascot), reference\_assets\[\], voice\_id, provider\_ref | Talking characters |
| voices | workspace\_id, provider (elevenlabs, ...), provider\_voice\_id, name, style, is\_clone, consent\_asset\_id | Voice clone wajib bukti izin |
| timelines | short\_id, version, tracks jsonb (video, overlay, text, caption, audio, music, sfx), duration\_ms, render\_settings | Sumber kebenaran untuk render |
| renders | short\_id, timeline\_version, status, output\_asset\_id, resolution, fps, codec, loudness\_lufs, size\_bytes, render\_ms | Hasil akhir |
| captions | short\_id, language, format (burned, srt, vtt), segments jsonb, style | Auto caption EN dan ID |

### Jobs

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| jobs | display\_id (JOB-1042), type (create\_video, re\_render, voice\_over, captions, thumbnail, publish, script\_generate, research, inbox\_sync, export), short\_id, parent\_job\_id, revision\_no, status, progress (0..1), current\_step, priority, cost\_estimate, cost\_actual, credit\_reservation\_id, error\_code, error\_detail, attempts, max\_attempts, run\_after, started\_at, finished\_at, requested\_by (user, agent, automation, api) |  |
| job\_steps | job\_id, idx, name (script, voice\_over, scenes\_shots, render, captions, publish), status, progress, detail, started\_at, finished\_at, attempts, output jsonb | 6 tahap pada desain |
| job\_revisions | job\_id, revision\_no, scope (hook\_line, beat, shot:12, shots:6-14, audio, voice, captions, thumbnail), instruction, comment, requested\_by, status, result\_job\_id | Modal revisi |
| job\_logs | job\_id, step\_idx, level, message, data, ts | Disimpan 30 hari, lalu ke cold storage |

### Publishing dan sosial

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| social\_accounts | workspace\_id, platform, external\_id, handle, display\_name, avatar\_url, status (connecting, connected, limited, expired, revoked, error), scopes\[\], token\_ref (ke vault), token\_expires\_at, refresh\_expires\_at, last\_sync\_at, followers, health jsonb | Akun per workspace |
| oauth\_states | state, code\_verifier, workspace\_id, user\_id, platform, redirect, expires\_at | PKCE, 10 menit |
| posts | display\_id, short\_id, social\_account\_id, platform, status (draft, needs\_approval, approved, scheduled, publishing, published, failed, canceled), caption, title, hashtags\[\], mentions\[\], cover\_asset\_id, options jsonb (ai\_label, allow\_duet, allow\_stitch, privacy, made\_for\_kids, first\_comment), scheduled\_at, published\_at, external\_post\_id, external\_url, attempts, error\_code, approved\_by, approved\_at | Satu baris per platform target |
| post\_attempts | post\_id, attempt, phase (upload\_init, upload\_chunk, finalize, poll, publish), request\_id, response\_code, response\_body (disensor), ts | Debug publish |
| approval\_requests | target\_type (post, short, agent\_action), target\_id, requested\_by, approvers\[\], policy (any, all), status, decided\_by, decided\_at, note |  |
| calendar\_links | workspace\_id, provider (google), calendar\_id, sync\_token, channel\_id, channel\_expiration, direction (push, pull, both) | Sinkron 2 arah |
| calendar\_event\_map | post\_id, provider\_event\_id, etag |  |
| inbox\_threads | social\_account\_id, platform, kind (comment, dm, mention), external\_thread\_id, post\_external\_id, author\_handle, author\_avatar, last\_message\_at, unread, tag (question, idea, brand\_deal, needs\_human), status (open, done), assignee\_id |  |
| inbox\_messages | thread\_id, external\_id, direction (in, out), body, attachments, sent\_at, ai\_suggested, sent\_by |  |
| metrics\_daily | social\_account\_id, date, followers, views, likes, comments, shares, saves, watch\_time\_sec, reach | Partisi bulanan |
| post\_metrics | post\_id, captured\_at, views, likes, comments, shares, saves, avg\_watch\_sec, retention jsonb | Snapshot 1 jam, 6 jam, 24 jam, 7 hari, 28 hari |

### Insights, agent, aset, integrasi, billing

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| research\_channels | display\_id (C-1), platform, handle, url, status (queued, researching, done, private, failed), depth (30, 60, 120 post), window\_days, followers, avg\_views, cadence, niche, job\_id |  |
| research\_reports | channel\_id, content\_dna jsonb (format, style, pacing, voice, posting\_times), hook\_patterns jsonb, top\_posts jsonb, comparison jsonb, atm\_plan jsonb, model, version |  |
| agent\_sessions | workspace\_id, user\_id, title, model, effort, created\_at, last\_message\_at | Sesi chat |
| agent\_messages | session\_id, role (user, assistant, tool), content jsonb, tool\_calls jsonb, thinking\_ms, tokens\_in, tokens\_out, cost |  |
| agent\_actions | session\_id, tool, args jsonb, risk (read, write, spend, publish), status (proposed, approved, rejected, executed, failed), approval\_id, result | Kartu "Needs your OK" |
| automations | workspace\_id, name, trigger (event, schedule), conditions jsonb, actions jsonb, enabled, last\_run\_at | Retry render, draft balasan, post di jam terbaik |
| assets | workspace\_id, folder\_id, kind (video, image, audio, 3d\_set, brand, font, lut), name, storage\_key, mime, size\_bytes, duration\_ms, width, height, checksum, status (uploading, processing, ready, failed), derived jsonb (thumb, proxy, waveform), source (upload, generated, stock, drive), license, tags\[\] |  |
| folders | workspace\_id, parent\_id, name, series\_id |  |
| brand\_kits | workspace\_id, logos\[\], colors\[\], fonts\[\], intro\_asset\_id, outro\_asset\_id, caption\_style, watermark |  |
| templates | workspace\_id, kind (script, caption, video), name, body jsonb | saveTpl |
| integrations | workspace\_id, provider (claude, openai, gemini, elevenlabs, kling, veo, runway, google\_drive, google\_calendar, notion, slack, zapier, canva, dropbox, custom\_mcp), status, credential\_ref, config jsonb, connected\_by |  |
| integration\_permissions | integration\_id, tool\_name, mode (allow, ask, deny) | Tab Permissions |
| mcp\_servers | workspace\_id, name, url, transport (streamable\_http, sse), auth (oauth, api\_key, none), credential\_ref, tools\_cache jsonb, status, last\_seen\_at | Custom MCP |
| webhooks\_out | workspace\_id, url, secret\_ref, events\[\], active, failure\_count |  |
| webhook\_deliveries | webhook\_id, event\_id, attempt, status\_code, response\_ms, next\_retry\_at |  |
| plans | code (starter, pro, studio), price\_cents, credits\_month, workspaces\_limit, seats, render\_minutes, storage\_gb | $19 / $49 / $129 |
| subscriptions | billing\_account\_id, plan\_id, stripe\_subscription\_id, status, current\_period\_end | Billing per akun pemilik |
| credit\_ledger | workspace\_id, delta, reason (grant, purchase, reserve, capture, release, refund, adjust), job\_id, balance\_after | Append-only, saldo = sum |
| credit\_reservations | workspace\_id, job\_id, amount, status (held, captured, released), expires\_at |  |
| usage\_events | workspace\_id, meter (render\_minutes, storage\_gb, ai\_tokens, voice\_chars), quantity, job\_id |  |
| notifications | user\_id, workspace\_id, kind (mention, job, account, approval, billing), title, body, link, read\_at |  |
| notification\_prefs | user\_id, workspace\_id, channel (in\_app, email, push), kind, enabled |  |
| outbox | aggregate, event\_type, payload, published\_at | Transactional outbox |
| idempotency\_keys | key, workspace\_id, request\_hash, response, expires\_at |  |

### Tabel pendukung yang dirujuk bagian 9 sampai 14

| Tabel | Kolom penting | Dipakai oleh |
| --- | --- | --- |
| secrets | id, workspace\_id, kind (oauth\_token, api\_key, byok), ciphertext, data\_key\_enc, kms\_key\_id, rotated\_at | Vault token sosmed, BYOK, integrasi, MCP luar |
| invoices | subscription\_id, provider\_invoice\_id, amount, currency, tax, status, pdf\_url, period\_start, period\_end | Halaman Billing |
| pricing\_rules | action (create\_video, re\_render, voice\_over, thumbnail, captions, publish, research), base\_credits, per\_second, per\_generative\_shot, model\_multiplier, active\_from | Estimasi dan capture kredit |
| ai\_models | id, provider, display\_name, capabilities\[\], context\_window, price\_in, price\_out, unit, status, deprecated\_at | Model picker, gateway |
| ai\_routes | purpose, primary\_model, fallbacks\[\], max\_cost, timeout\_ms, allow\_downgrade | Routing AI |
| ai\_calls | workspace\_id, job\_id, purpose, model, prompt\_version, tokens\_in, tokens\_out, units, cost\_usd, credits, latency\_ms, status, trace\_id | Biaya, debug, audit AI |
| prompt\_versions | purpose, version, body\_hash, schema, created\_at, eval\_score | Versi prompt dan evaluasi |
| mcp\_tools | mcp\_server\_id, name, description, input\_schema, def\_hash, permission (auto, ask, off), reviewed\_at | MCP client |
| asset\_usages | asset\_id, short\_id, render\_id, role (b\_roll, music, logo, character, voice) | Peringatan hapus aset, lisensi |

## 6. API publik, realtime, webhooks dan SDK

Satu API REST versi `v1` melayani frontend, SDK, integrasi dan MCP server sekaligus, jadi tidak ada API internal tersembunyi. Base URL `https://api.booq.app/v1`, workspace dipilih dengan header `X-Booq-Workspace` (atau tersirat dari API key).

### Konvensi

- **Auth:** cookie sesi (web), `Authorization: Bearer <api_key>` (server-to-server), OAuth 2.1 access token (MCP client luar dan aplikasi pihak ketiga).
- **Pagination:** cursor, `?limit=50&cursor=...`, respons `{ data, next_cursor }`. Maksimum limit 200.
- **Filter:** `?stage=Scheduled&platform=tiktok,instagram&q=gecko&from=&to=&sort=-updated_at`.
- **Concurrency:** `ETag` + `If-Match` pada `PATCH` (dari kolom `version`), konflik → `409 conflict.version`.
- **Idempotensi:** header `Idempotency-Key` wajib di `POST` yang membuat job, post, atau memotong kredit.
- **Rate limit:** header `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`; `429` dengan `Retry-After`.
- **Error:** `application/problem+json` dengan `code` stabil.
- **Async:** endpoint yang memicu kerja berat mengembalikan `202` + objek job; progres lewat WebSocket/SSE atau polling `GET /jobs/{id}`.

### Daftar endpoint per modul

| Modul | Endpoint |
| --- | --- |
| Auth | `POST /auth/magic-link`, `POST /auth/magic-link/verify`, `GET /auth/oidc/{provider}/start`, `GET /auth/oidc/{provider}/callback`, `POST /auth/passkey/*`, `POST /auth/logout`, `GET /me`, `PATCH /me`, `POST /me/mfa/*` |
| Workspace | `GET/POST /workspaces`, `GET/PATCH/DELETE /workspaces/{id}`, `POST /workspaces/{id}/switch`, `POST /workspaces/{id}/restore` |
| Team | `GET /members`, `PATCH/DELETE /members/{id}`, `POST /invitations`, `POST /invitations/{id}/resend`, `POST /invitations/accept`, `POST /members/mfa-reminder` |
| Content | `GET/POST /shorts`, `GET/PATCH/DELETE /shorts/{id}`, `POST /shorts/bulk` (stage, assign, due, archive), `GET /shorts/{id}/activity`, `GET/POST /series`, `GET/POST /shorts/{id}/comments`, `POST /comments/{id}/resolve` |
| Script | `GET /shorts/{id}/scripts`, `POST /shorts/{id}/scripts:generate`, `POST /scripts/{id}:rewrite` (beat, hook, tone), `POST /scripts/{id}:restore`, `POST /scripts/{id}/hooks:generate`, `POST /scripts/{id}/voice-preview`, `GET/POST /templates` |
| Studio | `GET/PUT /shorts/{id}/storyboard`, `POST /storyboards/{id}/shots/{idx}:generate`, `POST /shots/{id}:lock`, `GET/PUT /shorts/{id}/timeline`, `POST /shorts/{id}/timeline:ai-edit` (instruksi bebas), `POST /shorts/{id}/renders`, `GET /renders/{id}`, `GET/POST /characters`, `GET/POST /voices`, `GET /stock/videos`, `GET /stock/music` |
| Jobs | `GET/POST /jobs`, `GET /jobs/{id}`, `GET /jobs/{id}/steps`, `GET /jobs/{id}/logs`, `POST /jobs/{id}:retry`, `:pause`, `:resume`, `:cancel`, `DELETE /jobs/{id}`, `POST /jobs/bulk`, `POST /jobs/{id}/revisions`, `GET /jobs/estimate?type=` |
| Publishing | `GET/POST /posts`, `PATCH/DELETE /posts/{id}`, `POST /posts/{id}:publish-now`, `:retry`, `:cancel`, `POST /shorts/{id}/compose` (buat varian per platform), `POST /captions:generate`, `GET /best-times?platform=`, `GET /calendar?from&to&view=month\|week\|list`, `POST /calendar:fill-gaps`, `POST /approvals/{id}:decide`, `POST /approvals/bulk-day` |
| Social | `GET /accounts`, `POST /accounts/connect/{platform}` (balas URL OAuth), `GET /oauth/{platform}/callback`, `POST /accounts/{id}:reconnect`, `POST /accounts/{id}:sync`, `DELETE /accounts/{id}`, `GET /accounts/{id}/health` |
| Inbox | `GET /inbox/threads?folder&account&q`, `GET /inbox/threads/{id}`, `POST /inbox/threads/{id}/reply`, `POST /inbox/threads/{id}/reply:suggest`, `POST /inbox/threads/{id}:done`, `:undo`, `POST /inbox:read-all`, `POST /inbox/threads/{id}:to-short` |
| Insights | `GET /analytics/overview?scope=workspace\|all`, `GET /analytics/platforms`, `GET /analytics/posts`, `GET /analytics/funnel`, `GET /analytics/heatmap`, `POST /exports` |
| Research | `GET/POST /research/channels`, `GET /research/channels/{id}`, `GET /research/channels/{id}/report`, `POST /research/channels/{id}:rerun`, `DELETE`, `POST /research/channels/{id}/atm-plan`, `POST /research/channels/{id}/drafts` (buat 3 draft script) |
| Agent | `GET/POST /agent/sessions`, `DELETE /agent/sessions/{id}`, `POST /agent/sessions/{id}/messages` (stream SSE), `GET /agent/actions?status=proposed`, `POST /agent/actions/{id}:approve`, `:reject`, `GET/PUT /automations` |
| Assets | `POST /assets/uploads` (presigned multipart init), `POST /assets/uploads/{id}:complete`, `GET /assets`, `GET/PATCH/DELETE /assets/{id}`, `POST /assets/bulk`, `GET/POST /folders`, `GET/PUT /brand-kit` |
| Integrations | `GET /integrations/catalog`, `GET /integrations`, `POST /integrations/{provider}/connect`, `DELETE /integrations/{id}`, `GET/PUT /integrations/{id}/permissions`, `GET /integrations/{id}/logs`, `GET/POST /mcp-servers`, `POST /mcp-servers/{id}:test` |
| AI | `GET /ai/models`, `GET /ai/usage` |
| Billing | `GET /billing/plan`, `GET /billing/usage`, `GET /billing/invoices`, `POST /billing/checkout`, `POST /billing/portal`, `POST /billing/credits:buy` |
| Platform | `GET /search?q=`, `GET /notifications`, `POST /notifications:read`, `GET/PUT /notification-prefs`, `GET/POST/DELETE /api-keys`, `GET/POST/DELETE /webhooks`, `GET /webhooks/{id}/deliveries`, `GET /audit-logs` |
| Webhook masuk | `POST /hooks/stripe`, `POST /hooks/meta` (Instagram, Facebook, Threads), `POST /hooks/tiktok`, `POST /hooks/youtube` (PubSubHubbub), `POST /hooks/google-calendar`, `POST /hooks/provider/{name}` (callback provider video/voice) |

### Realtime

- **WebSocket** `wss://api.booq.app/v1/realtime` dengan subscribe per topik: `workspace:{id}`, `job:{id}`, `short:{id}`, `agent_session:{id}`, `user:{id}`.
- **Event yang dikirim:** `job.progress`, `job.step_changed`, `job.completed`, `job.failed`, `shot.ready`, `render.ready`, `post.status_changed`, `account.status_changed`, `inbox.message_received`, `notification.created`, `credits.changed`, `agent.message.delta`, `agent.action.proposed`.
- **Sumber:** worker publish ke NATS subject `evt.{workspace}.{topic}`, api berlangganan dan meneruskan ke socket yang punya izin. Sambungan ulang memakai `last_event_id` dari ring buffer Redis 5 menit.
- **SSE** dipakai untuk streaming jawaban agent dan AI edit, karena lebih sederhana untuk satu arah.

### Webhook keluar

Event: `short.created`, `short.stage_changed`, `job.completed`, `job.failed`, `render.ready`, `post.scheduled`, `post.published`, `post.failed`, `account.expired`, `inbox.message_received`, `research.completed`, `approval.requested`. Payload ditandatangani `Booq-Signature: t=<ts>,v1=<HMAC-SHA256>`, toleransi 5 menit. Retry 8 kali dengan backoff eksponensial (1 menit sampai ±12 jam), lalu webhook dinonaktifkan setelah 50 kegagalan berturut-turut dan Owner diberi tahu.

### SDK

| Paket | Isi | Cara dibuat |
| --- | --- | --- |
| `@booq/sdk` (TypeScript) | Client typed untuk semua endpoint, helper pagination async iterator, upload multipart, realtime client, verifikasi signature webhook | Generate dari `openapi.json` (openapi-typescript + wrapper tulisan tangan) |
| `booq-sdk` (Rust) | Client async reqwest, tipe dibagi dengan backend lewat crate `booq-api-types` | progenitor dari OpenAPI |
| `booq` (Python) | Untuk data/otomasi | openapi-python-client |
| `@booq/mcp` | Paket npx untuk menjalankan MCP server booq lewat stdio dengan API key | Membungkus SDK TS |
| `booq` CLI (Rust) | `booq shorts create`, `booq jobs watch`, `booq posts schedule` | Membungkus booq-sdk |

Versi SDK mengikuti versi API (`v1.x`). Perubahan breaking hanya di `v2`, dengan masa deprecation minimal 6 bulan dan header `Deprecation` + `Sunset`.

```ts
import { Booq } from "@booq/sdk";
const booq = new Booq({ apiKey: process.env.BOOQ_KEY, workspace: "bia-studio" });
const short = await booq.shorts.create({ title: "Why geckos lick their eyes", platforms: ["tiktok", "instagram"], lengthSec: 45, generateScript: true });
const job = await booq.jobs.create({ shortId: short.id, type: "create_video" }, { idempotencyKey: crypto.randomUUID() });
for await (const ev of booq.realtime.job(job.id)) console.log(ev.step, ev.progress);
```

## 7. Frontend Next.js: micro module, komponen reusable dan design system

Frontend adalah satu aplikasi Next.js 15 (App Router, React 19, TypeScript strict) di monorepo Turborepo + pnpm, dengan setiap fitur sebagai paket micro module `@booq/mod-*` yang membawa halaman, komponen, hook dan query-nya sendiri. Satu aplikasi (bukan micro frontend runtime terpisah) dipilih supaya navigasi, cache data dan sidebar tetap mulus; batas modul ditegakkan di level paket dan lint.

### Struktur monorepo

```
web/
├─ apps/
│  ├─ app/                      # Next.js utama (app.booq.app)
│  │  └─ src/app/
│  │     ├─ (auth)/signin, onboarding
│  │     ├─ (shell)/[workspace]/
│  │     │  ├─ dashboard, inbox, analytics
│  │     │  ├─ pipeline, shorts/[id], script/[id], studio/[id]
│  │     │  ├─ research, research/[id], jobs, jobs/[id], agent, agent/[session]
│  │     │  ├─ composer/[id], calendar, accounts, accounts/[id]
│  │     │  └─ assets, assets/[id], integrations, integrations/[id], team, team/[id], workspaces, settings/[section]
│  │     └─ api/ (hanya BFF tipis: proxy auth cookie, upload helper)
│  ├─ marketing/                # situs publik (opsional)
│  └─ storybook/                # katalog komponen
├─ packages/
│  ├─ ui/                       # design system (primitif + komponen)
│  ├─ icons/                    # Solar line + filled, logo platform & provider (SVG sprite)
│  ├─ tokens/                   # warna, spacing 8px, radius, tipografi Inter, motion
│  ├─ charts/                   # wrapper visx/Recharts: line, area, bar+line, donut, funnel, heatmap
│  ├─ sdk/                      # @booq/sdk (dari backend)
│  ├─ data/                     # TanStack Query client, query keys, realtime bridge
│  ├─ shell/                    # sidebar, topbar, command palette, Ask agent bar, notif
│  ├─ auth/                     # session hook, guard RBAC <Can>
│  ├─ i18n/                     # en, id
│  ├─ config-eslint, config-ts, config-tailwind
│  └─ modules/
│     ├─ mod-dashboard   mod-content (pipeline, short detail)
│     ├─ mod-script      mod-studio (video editor)
│     ├─ mod-jobs        mod-publish (composer, calendar, approval)
│     ├─ mod-social (accounts)  mod-inbox  mod-insights (analytics)
│     ├─ mod-research    mod-agent   mod-assets
│     └─ mod-integrations mod-team mod-workspaces mod-settings mod-onboarding
```

### Kontrak micro module

Setiap `mod-*` mengekspor satu manifest, dan shell membaca manifest itu untuk membangun navigasi, tombol utama, perintah ⌘K dan tool konteks Ask agent.

```ts
export const manifest: BooqModule = {
  id: "pipeline",
  nav: { group: "Create", label: "Content Pipeline", icon: "kanban", badge: useNeedsRevisionCount },
  routes: ["/[ws]/pipeline", "/[ws]/shorts/[id]"],
  primaryAction: { label: "New short", icon: "plus", open: "modal:new-short" },
  commands: [{ id: "short.new", label: "New short", run: openNewShort }],
  agentContext: (route) => ({ page: "pipeline", selection: useSelection("pipe") }),
  permissions: ["short.read"],
};
```

Aturan batas modul (dicek dengan `eslint-plugin-boundaries`): modul hanya boleh import `ui`, `icons`, `tokens`, `charts`, `sdk`, `data`, `auth`, `i18n`, dan **public API** modul lain (`@booq/mod-jobs/public`), tidak pernah file internalnya. Komunikasi lintas modul lewat event bus kecil di `data` (misalnya `short.created` membuat pipeline, calendar dan dashboard invalidate query).

### Pengelolaan state

| Jenis state | Alat | Contoh |
| --- | --- | --- |
| Data server | TanStack Query v5 + query key factory per modul | shorts, jobs, posts |
| Realtime | WebSocket client di `data`, menulis ke cache Query (`setQueryData`) | progres job, status post |
| Optimistic update | `useMutation` + rollback | pindah kartu kanban, approve |
| State UI lokal | React state / Zustand slice per modul | panel studio, tab aktif |
| State URL | `nuqs` (search params typed) | filter, view (board/list/calendar), tanggal |
| Form | react-hook-form + zod (skema dari OpenAPI) | New short, Connect, Invite |
| Editor timeline | Zustand + immer + undo/redo (zundo) | Video Studio |

Server Components dipakai untuk shell dan render awal halaman daftar (fetch dengan cookie sesi di server), Client Components untuk semua yang interaktif.

### Design system (`@booq/ui`)

- **Token:** latar hampir hitam, kartu sedikit lebih terang tanpa border, aksen Coinbase blue `#0052FF`, status (green, amber, red, cyan, violet, pink), radius 14/10/8, grid 8px, Inter 12/13/14/16/20/24, ikon Solar (line untuk aksi, filled untuk navigasi).
- **Dibangun di atas:** Radix UI primitives + Tailwind CSS v4 + `cva` untuk varian. Semua komponen bisa diakses dengan keyboard dan punya state focus, disabled, loading.
- **Tema:** dark default, light tersedia lewat toggle Theme di sidebar (token CSS variable).

| Kelompok | Komponen reusable |
| --- | --- |
| Primitif | Button, IconButton, Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, Segmented, Slider, Tooltip, Kbd, Avatar, AvatarGroup, PlatformLogo, ProviderLogo, Badge, Chip, StatusPill, Progress, ProgressRing, Spinner, GeneratingDots, ThinkingIndicator, Skeleton |
| Overlay | Modal, Drawer, Popover, DropdownMenu, ContextMenu, CommandPalette, Toast, ConfirmDialog |
| Data | DataTable (sort, filter pill, select, bulk bar, column menu, virtual), KanbanBoard (drag antar kolom, WIP limit), CalendarMonth, CalendarWeek, CalendarList, Timeline, Stepper, ActivityFeed, EmptyState, Pagination |
| Bentuk | Field, FormSection, PlatformPicker, DateTimePicker (zona waktu), DateRangePicker, ModelPicker (provider kiri, model kanan, effort), VoicePicker, TagInput, FileDropzone |
| Chart | KpiCard (nilai + delta chip), LineChart, AreaStacked, BarLine combo, DonutHalf, Funnel, ChannelShareBars, Heatmap (best time), Sparkline |
| Domain | ShortCard, ShortThumb (dengan durasi + overlay generating), JobRow, JobStepList, RevisionItem, PostPreview (per platform: TikTok, Reels, Shorts, FB, Threads, X), CaptionEditor, AccountRow, HealthBadge, InboxThread, MessageBubble, ChannelReportCard, ContentDNA, AtmPlan, AgentMessage, ToolCallLine, ApprovalCard, CreditMeter, WorkspaceTile |
| Shell | Sidebar (bisa collapse ke 68px, scrollbar tersembunyi), WorkspaceSwitcher (hub Dashboard/AI/Video Studio + nama workspace), Topbar (breadcrumb, search ⌘K, notif, tombol utama), AskAgentBar (floating bawah tengah), NotificationPanel |

Setiap komponen punya story Storybook, test interaksi (Testing Library), dan test visual (Chromatic/Playwright screenshot).

### Halaman khusus

- **Video Studio:** editor berbasis canvas. Preview memakai `@remotion/player` dengan komposisi yang sama dengan render server (satu sumber kebenaran timeline JSON), timeline multi-track virtual, shortcut (Space, S split, J/K/L, ⌘Z).
- **Agent:** layar penuh bergaya chat, hanya area pesan yang bergulir, header transparan dengan fade, streaming SSE, baris tool call, kartu approval inline.
- **Calendar:** month/week/list, drag post ke slot lain (memanggil `PATCH /posts/{id}` dengan validasi), slot kosong bisa diisi otomatis.

### Kualitas dan performa

- Bundle per rute dibatasi 180 KB gzip JS; Video Studio dimuat lazy.
- Web Vitals target: LCP < 2,0 s, INP < 200 ms di laptop menengah.
- Test: Vitest (unit), Playwright (E2E alur utama: buat short → render → approve → jadwal), MSW untuk mock API dari OpenAPI.
- Aksesibilitas: WCAG 2.2 AA, semua dropdown dan modal lewat Radix.
- Responsif: di bawah 1024 px sidebar jadi drawer, grid jadi 1 kolom, Inbox jadi navigasi daftar → thread.

## 8. Logic generate video

Satu short menjadi video lewat job `create_video` yang menjalankan 6 tahap berurutan (Script → Voice-over → Scenes & shots → Render → Captions → Publish), dengan setiap tahap menyimpan output berversi sehingga revisi hanya mengulang bagian yang berubah. Timeline JSON adalah satu sumber kebenaran: preview di browser dan render di server membaca struktur yang sama.

### 8.1 State machine short (pipeline)

| Dari | Ke | Pemicu | Syarat |
| --- | --- | --- | --- |
| Ideas | Scripting | Tombol "Send to Script Studio", toggle Claude di New short, agent | Kredit cukup jika AI menulis |
| Scripting | Producing | "Send to Video Studio" / job create\_video dibuat | Script versi terkini ada |
| Producing | Needs revision | Job gagal permanen, atau reviewer meminta revisi |  |
| Needs revision | Producing | Revisi atau retry dimulai |  |
| Producing | Ready to post | Job selesai, render siap | Render `ready` |
| Ready to post | Scheduled | Approve and schedule | Minimal 1 akun target sehat, lolos validasi platform |
| Scheduled | Published | Semua post target `published` | Jika sebagian gagal, short tetap Scheduled dengan tanda peringatan |
| Scheduled | Ready to post | Semua post dibatalkan |  |
| Apa pun | Ideas | Pindah manual (drag) dengan konfirmasi | Job aktif dibatalkan dulu |

Pindah stage manual lewat kanban memanggil endpoint yang sama dan ditolak (`409 stage.invalid_transition`) jika syarat tidak terpenuhi, dengan pesan yang menjelaskan alasannya.

### 8.2 State machine job

Status: `queued → running → (waiting_provider) → running → waiting_approval → done`, dengan cabang `paused`, `needs_revision`, `failed`, `canceled`.

| Dari | Ke | Pemicu |
| --- | --- | --- |
| queued | running | Worker mengambil pesan (lease 60 s diperpanjang tiap 20 s) |
| running | waiting\_provider | Tahap memanggil provider async (video, voice panjang) dan menunggu callback/poll |
| waiting\_provider | running | Callback webhook provider atau poll menemukan hasil |
| running | paused | Pengguna menekan Pause; worker berhenti di batas tahap berikutnya |
| paused | queued | Resume |
| running | failed | Error non-retryable, atau retry habis |
| failed | queued | Retry manual (attempt baru, `revision_no` tetap) |
| running | waiting\_approval | Tahap 6 butuh approval sebelum publish |
| waiting\_approval | done | Approved (post dibuat) atau publish dimatikan |
| running/queued/paused | canceled | Cancel; kredit yang belum terpakai dilepas |
| done | needs\_revision | Revisi diminta; membuat child job |

### 8.3 Tahap 1: Script

1. Kumpulkan konteks: judul/ide, series, panjang (15/30/45/60 s → target ±3,4 kata per detik), platform target, brand voice workspace (Settings → Brand voice), sumber (Notion, Google Drive, YouTube comments, laporan riset ATM), template script.
2. Panggil AI gateway dengan task `script.generate`, model default Claude, output terstruktur JSON (schema dipaksa): `beats[] {kind: hook|setup|loop|twist|rule|cta, text, est_sec, visual_hint}`, `hooks[] {text, score}`, `title`, `language`.
3. Validasi: total durasi ±10% dari target, hook ≤ 3 detik, tidak ada klaim medis/berbahaya (moderation), skor brand voice dihitung model kecil (embedding similarity ke contoh brand) → "Brand voice 92%".
4. Simpan sebagai `scripts.version = n+1`. Komentar tim (misalnya "28 °C dan 82 °F") bisa diterapkan: `applyCm` menjalankan `script.rewrite` untuk satu beat dan membuat versi baru.
5. Biaya: ±4 kredit (dihitung dari token aktual, dibulatkan ke atas).

### 8.4 Tahap 2: Voice-over

1. Gabungkan beat jadi teks narasi dengan penanda jeda (SSML-like) per beat.
2. Panggil provider TTS (default ElevenLabs, voice dari `voices`, misalnya "Rina, warm"). Teks > 1.000 karakter dipecah per beat lalu digabung untuk menghindari batas request.
3. Minta **timestamp per kata** (alignment). Jika provider tidak memberi, jalankan forced alignment (Whisper/wav2vec di worker) pada hasil audio.
4. Normalisasi audio: -14 LUFS integrated, true peak -1 dBTP, trim hening > 300 ms.
5. Output: `asset(audio)` + `word_timings` + durasi nyata per beat. Durasi nyata ini menjadi dasar durasi shot di tahap 3.
6. Voice clone hanya boleh dipakai jika `voices.consent_asset_id` ada (rekaman pernyataan izin).

### 8.5 Tahap 3: Scenes & shots (storyboard)

1. **Storyboard:** AI (`storyboard.plan`) memecah script menjadi N shot (desain memakai 14 shot untuk 45 s) dengan `beat_idx`, `duration_ms` (dari word timing), `prompt` visual, `camera` (close-up, wide, pan), `motion`, `character_id` opsional, `overlay_text`.
2. **Pilih sumber visual per shot** berdasarkan aturan dan pengaturan pengguna:
   - `generate`: provider video AI (Kling, Veo, Runway, dan lainnya lewat adapter) dengan rasio 9:16.
   - `code_scene`: "3D set built in code", adegan dirender dari template Remotion/Three.js (teks, diagram, list overlay, set 3D sederhana). Murah dan deterministik.
   - `stock`: klip dari stock library (filter kategori, durasi).
   - `asset`: footage milik pengguna dari Asset Library / Google Drive.
   - `character`: talking character (avatar + lip-sync ke potongan audio).
3. **Generate paralel** dengan batas konkurensi per workspace (misalnya 4) dan per provider (sesuai kuota akun provider). Setiap shot adalah sub-task dengan `seed` tersimpan agar bisa diulang.
4. **Durasi:** provider memberi klip 5 s atau 10 s; klip dipotong ke `duration_ms` atau diperlambat maksimum 15% (atur `speed`), jika kurang dilakukan freeze-frame + Ken Burns.
5. **Konsistensi:** karakter/tokoh memakai reference image yang sama, gaya visual memakai `style_preset` workspace, warna mengikuti brand kit.
6. **Validasi hasil:** cek resolusi, rasio, durasi, frame hitam, NSFW (moderation provider + model internal). Gagal → retry dengan seed baru sampai 2 kali, lalu jatuhkan ke sumber cadangan (code\_scene atau stock) dan tandai shot `fallback`.
7. Shot yang dikunci (`locked`) tidak pernah digenerate ulang oleh revisi yang tidak menyentuhnya.

### 8.6 Tahap 4: Render (compose + encode)

1. Bangun **timeline JSON** dari storyboard: track video (shot), overlay (teks hook, list angka), caption (diisi tahap 5), audio voice, musik (stock music dengan ducking -12 dB saat ada narasi), SFX, logo/watermark brand kit, intro/outro.
2. **Render plan:** timeline → graph FFmpeg (concat + xfade + overlay + drawtext/ass + amix + loudnorm), atau Remotion render untuk layer motion grafis lalu digabung FFmpeg.
3. **Chunked render:** timeline dipecah per 5–10 detik, dirender paralel di beberapa node, lalu digabung (concat demuxer) agar 60 s selesai < 2 menit.
4. **Output spesifikasi:** MP4 H.264 High, 1080×1920, 30 fps (opsi 60), bitrate VBR ±8–12 Mbps, AAC 48 kHz 128–192 kbps, `faststart`. Turunan: proxy 540p untuk preview, thumbnail tiap shot, cover default, waveform.
5. Progres dikirim per frame batch: "Shot 9 of 14 · 1080×1920 · 30 fps".
6. Render tidak lolos QC (durasi beda > 0,5 s dari timeline, audio clipping, file < 100 KB) → gagal retryable.

### 8.7 Tahap 5: Captions

1. Dari word timing, kelompokkan jadi baris 2–4 kata (aturan: maksimum 32 karakter, maksimum 1,5 s per baris, jangan memotong frasa).
2. Terjemahkan jika workspace bilingual (EN dan ID) lewat AI, lalu re-time proporsional.
3. Gaya caption dari brand kit (font, warna highlight kata aktif, posisi aman dari UI platform: hindari 15% bawah dan 10% kanan).
4. Burned-in (default) atau file SRT/VTT untuk platform yang mendukung caption terpisah (YouTube).
5. Render ulang hanya layer caption jika hanya caption yang berubah (cache segmen video tanpa caption).

### 8.8 Tahap 6: Publish

Tahap ini membuat `posts` per platform target dalam status `needs_approval` atau `scheduled` sesuai kebijakan workspace, lalu job selesai. Publish sebenarnya dilakukan oleh pipeline publishing (bagian 9) pada waktunya, sehingga job video tidak menahan worker sampai jam posting.

### 8.9 Revisi per bagian

Modal revisi memilih `scope` dan instruksi. Sistem menghitung **dependency graph** tahap, lalu hanya menjalankan ulang yang terdampak:

| Scope revisi | Tahap yang diulang | Contoh biaya |
| --- | --- | --- |
| Hook line / satu beat | Script (beat itu) → Voice (beat itu) → shot di beat itu → Render → Captions | ±20–40 kredit |
| Shot 12 saja | Shot 12 → Render | ±10–30 kredit |
| Shots 6–14 | Shot 6–14 → Render | proporsional |
| Audio / voice | Voice → retime shot (tanpa generate ulang jika durasi berubah < 15%) → Render → Captions | ±12–20 kredit |
| Captions | Captions → render layer caption | 6 kredit |
| Thumbnail | Thumbnail | 8 kredit |
| Re-render penuh | Render | 40 kredit |

Setiap revisi membuat child job (`parent_job_id`, `revision_no+1`), menyalin output yang tidak terdampak, dan menulis entri riwayat revisi ("Shots 6 to 14 · v3"). Instruksi bebas ("buat shot 9 lebih lambat dan tambah close-up latch") diproses AI `timeline.ai_edit` yang menghasilkan **patch timeline** (JSON Patch) yang ditampilkan dulu sebagai diff sebelum diterapkan.

### 8.10 Biaya, kredit dan estimasi

- `GET /jobs/estimate` menghitung biaya dari: panjang, jumlah shot per sumber (generate mahal, code\_scene murah), voice karakter, render menit. Contoh desain: Create video 126 kredit, Re-render 40, Voice-over 12, Captions 6, Thumbnail 8.
- Saat job dibuat: **reservasi** kredit sebesar estimasi + 10% buffer. Ditolak `402 credits.insufficient` jika saldo kurang.
- Setiap tahap selesai: **capture** biaya aktual. Job selesai/batal: sisa reservasi **dilepas**. Gagal karena kesalahan provider/sistem: biaya tahap gagal di-refund otomatis.
- Notifikasi saat saldo < 15% (sekali per periode, flag `lowWarned`).

### 8.11 Error dan retry

| Jenis error | Contoh | Penanganan |
| --- | --- | --- |
| Transient | timeout, 5xx provider, 429 | Retry eksponensial (2 s, 8 s, 30 s, 2 m, 10 m) + jitter, maksimum 5 per tahap |
| Kuota provider | 429 dengan reset panjang | Jadwalkan ulang `run_after` sesuai reset, status `waiting_provider` |
| Konten ditolak | moderation provider | Tidak retry dengan prompt sama; AI menulis ulang prompt sekali, lalu fallback sumber |
| Input rusak | aset hilang, texture terlalu besar ("Render failed at shot 6") | Gagal permanen tahap, short ke Needs revision, pesan jelas di job |
| Bug internal | panic | Pesan ke DLQ, alert on-call, job ditandai `failed` dengan kode `internal` |
| Worker mati | node hilang | Lease kedaluwarsa → pesan dikirim ulang NATS, tahap idempoten melanjutkan dari checkpoint |

Automation "Retry failed renders once" memanggil retry otomatis satu kali untuk error kategori transient/kuota.

## 8A. Engine konsistensi gaya, karakter dan dunia per workspace

Tujuan: setiap short di satu workspace terlihat dan terdengar seperti dari serial yang sama. Contoh: workspace "Dunia Hewan" bergaya pixel art, maka semua latar, karakter hewan, warna, gerak, font caption, musik dan efek suara selalu pixel art dengan palet yang sama, dan kucing "Momo" selalu oren dengan syal merah dan telinga kiri sobek, di short mana pun. Prinsipnya: **AI tidak pernah menerima deskripsi bebas untuk gaya atau karakter.** Semua prompt dirakit dari data terkunci milik workspace, dan setiap hasil diukur terhadap acuan sebelum dipakai.

### 8A.1 Tiga kitab per workspace

| Kitab | Isi | Dipakai di |
| --- | --- | --- |
| **Style Bible** | Medium (pixel art, 3D toon, anime, clay, flat vector, photoreal), parameter teknis medium, palet warna wajib, pencahayaan, aturan kamera dan komposisi, tekstur dan ketebalan garis, token positif dan negatif, 6–12 gambar acuan gaya, font caption, LUT warna, paket musik dan SFX | Semua tahap visual, caption, audio |
| **Character Bible (cast)** | Per karakter: nama, alias, spesies/jenis, deskripsi terstruktur, ciri wajib, ciri terlarang, turnaround sheet, expression sheet, pose sheet, sprite sheet (untuk pixel), embedding identitas, suara tetap, binding per provider | Storyboard, keyframe, video, voice-over |
| **World Bible** | Lokasi tetap (rumah Momo, taman, sungai) dengan gambar acuan dan tile set, properti berulang, waktu dan cuaca yang diizinkan, aturan dunia (misalnya hewan bicara, tidak ada manusia) | Storyboard, keyframe latar |

Setiap kitab berversi dan punya status `draft → active → archived`. Hanya satu versi `active` per kitab per workspace. Kitab tidak pernah dipakai lintas workspace kecuali disalin eksplisit lewat "Duplicate to workspace".

### 8A.2 Model data

| Tabel | Kolom penting |
| --- | --- |
| style\_profiles | workspace\_id, version, status, medium, params jsonb, palette\_id, positive\_block, negative\_block, reference\_asset\_ids\[\], caption\_font, lut\_asset\_id, music\_mood\_tags\[\], sfx\_pack\_id, provider\_bindings jsonb, locked\_at, locked\_by |
| palettes | workspace\_id, name, colors\[\] (hex + nama), max\_colors, allow\_dither |
| characters (diperluas) | workspace\_id, version, status, name, aliases\[\], species, traits jsonb (bentuk tubuh, ukuran relatif, warna per bagian dengan hex, tanda khusus wajib, pakaian/aksesori, ekspresi default), forbidden\[\] (misalnya "tanpa syal", "mata biru"), canonical\_asset\_id, turnaround\_asset\_ids\[\], expression\_asset\_ids jsonb, pose\_asset\_ids jsonb, sprite\_sheet\_id, identity\_embedding vector, voice\_id, voice\_settings jsonb, provider\_bindings jsonb (reference id, element/character id, LoRA id), max\_per\_shot |
| sprite\_sheets | character\_id atau prop\_id, grid (lebar × tinggi sel), animations jsonb (idle, walk, run, talk, happy, sad, surprised: daftar frame + fps), source\_asset\_id, palette\_id |
| world\_locations | workspace\_id, version, name, description\_block, reference\_asset\_ids\[\], tileset\_id, allowed\_times\[\], allowed\_weather\[\] |
| props | workspace\_id, name, description\_block, reference\_asset\_ids\[\], sprite\_sheet\_id |
| shot\_consistency | shot\_id, keyframe\_asset\_id, identity\_scores jsonb (per karakter), style\_score, palette\_compliance, grid\_score, vlm\_checks jsonb, verdict (pass, retry, fail), attempt |
| bible\_pins | short\_id, style\_version, character\_versions jsonb, world\_version |

### 8A.3 Hirarki dan aturan override

Urutan prioritas: **Workspace (Style Bible) → Series → Short → Shot**. Tingkat bawah hanya boleh mengubah daftar kolom yang diizinkan:

- **Series** boleh: lokasi default, cast default, mood musik, variasi pencahayaan dalam batas palet.
- **Short** boleh: cast yang muncul, lokasi, waktu/cuaca dari daftar yang diizinkan.
- **Shot** hanya boleh: aksi, ekspresi dari expression sheet, pose, kamera dari daftar yang diizinkan, durasi.
- Medium, palet, token gaya dan ciri karakter **tidak bisa** diubah di series, short, shot, agent, MCP, API maupun instruksi revisi bebas. Permintaan seperti "buat shot 5 jadi realistis" ditolak dengan `style.locked` dan penjelasan.

### 8A.4 Setup gaya (wizard "Style & Cast")

Halaman baru Workspace settings → **Style & Cast**, juga langkah opsional di onboarding.

1. Pilih preset medium (Pixel art, 3D toon, Anime, Clay, Flat vector, Photoreal) atau unggah 6–12 gambar acuan sendiri.
2. Isi parameter medium. Untuk pixel art: kanvas internal (misalnya 180×320 untuk 9:16, diskalakan bulat ×6 ke 1080×1920), jumlah warna maksimum (16 atau 32), dithering (off, ordered), outline 1 px gelap on/off, anti-aliasing off, frame rate animasi (8 atau 12 fps), font pixel untuk caption.
3. Pilih atau buat palet (bisa diekstrak otomatis dari gambar acuan dengan k-means lalu disunting).
4. **Style probe:** sistem membuat 8 frame uji (karakter generik, latar dalam dan luar ruang, siang dan malam). Pengguna memilih yang paling pas dan menyunting token; frame terpilih menjadi gambar acuan gaya.
5. **Lock** → Style Bible v1 aktif. Perubahan berikutnya membuat v2 dalam status draft dengan probe ulang.

### 8A.5 Membuat karakter yang konsisten

1. Isi formulir karakter terstruktur (bukan paragraf bebas): nama, spesies, bentuk tubuh, ukuran relatif terhadap karakter lain, warna per bagian (hex dari palet), tanda khusus wajib (maksimum 5, misalnya "syal merah", "telinga kiri sobek"), aksesori, hal yang dilarang.
2. Sistem merakit prompt dari Style Bible + data karakter dan menghasilkan 4 kandidat **canonical image** (pose depan netral). Pengguna memilih satu.
3. Dari canonical image (sebagai referensi image-to-image), sistem membuat **turnaround sheet** (depan, 3/4, samping, belakang), **expression sheet** (netral, senang, sedih, kaget, marah, bicara) dan **pose sheet** (diam, jalan, lari, duduk). Setiap gambar dicek kemiripan identitas terhadap canonical (8A.8) dan yang gagal dibuat ulang.
4. Untuk pixel art: sheet diubah menjadi **sprite sheet** lewat normalisasi pixel (8A.7), lalu pengguna bisa merapikan per sel di editor sprite sederhana (grid, palet terkunci, pensil, penghapus, isi warna). Animasi dibentuk dari urutan frame.
5. Opsional: latih **LoRA karakter** dari 15–30 gambar sheet yang lolos (di layanan training atau GPU sendiri), simpan `lora_id` di `provider_bindings`. Opsional juga: daftarkan gambar acuan ke fitur karakter/elemen provider video yang mendukung.
6. Tetapkan suara: `voice_id` dan `voice_settings` (stability, style, speed) tetap, plus kamus pengucapan workspace.
7. **Lock** karakter v1. Hitung dan simpan `identity_embedding` rata-rata dari sheet sebagai acuan QC.

Pemetaan nama: alias di script ("Momo", "si oren", "kucingku") dipetakan ke `character_id`. Saat AI menulis script atau storyboard, karakter yang tidak ada di cast **tidak boleh muncul**; jika script menyebut tokoh baru, tahap berhenti dan meminta pengguna memilih: buat karakter baru di cast, petakan ke karakter yang ada, atau hapus dari script.

### 8A.6 Prompt compiler deterministik

Modul `booq-studio::prompt_compiler` merakit prompt setiap keyframe dan shot dari blok tetap, dengan urutan dan teks yang selalu sama (byte identik) untuk input yang sama:

```
[STYLE] positive_block dari Style Bible vN
[WORLD] description_block lokasi + waktu + cuaca
[CAST]  untuk tiap karakter di shot: deskripsi kanonik + tanda khusus wajib (dari traits, bukan dari AI)
[ACTION] aksi + ekspresi (nama dari expression sheet) + pose
[CAMERA] jenis shot dari daftar yang diizinkan
[NEGATIVE] negative_block gaya + forbidden[] tiap karakter + aturan dunia
[REFS] gambar acuan gaya + canonical/turnaround karakter + acuan lokasi (dikirim sebagai reference image, bukan teks)
```

Aturan tambahan: maksimum karakter per shot (default 2, karena model makin sering mencampur ciri saat jumlahnya bertambah), seed disimpan per shot, dan versi compiler dicatat supaya hasil bisa direproduksi. Storyboard planner (`storyboard.plan`) hanya mengisi field terstruktur (character\_ids, location\_id, action, expression, pose, camera), tidak menulis prompt visual bebas.

### 8A.7 Dua mode produksi visual

**Mode A: Sprite engine deterministik (default untuk pixel art dan flat vector).** Konsistensi 100% karena tidak ada generasi ulang per short.

- Karakter = sprite sheet terkunci, latar = tile set atau gambar latar terkunci dari World Bible, properti = sprite.
- Renderer (Rust, atau Remotion dengan canvas) menyusun adegan dari data timeline: posisi, lapisan (parallax 2–3 lapis), animasi sprite sesuai fps gaya, gerak kamera dengan pergeseran kelipatan pixel (tanpa sub-pixel blur), efek bawaan (debu, hujan, kilat) sebagai sprite.
- Lip-sync pixel: frame mulut (tertutup, terbuka kecil, terbuka lebar) dipilih dari amplitudo/fonem audio voice-over.
- AI hanya dipakai untuk script, perencanaan adegan, dan membuat aset baru satu kali (latar baru, properti baru) yang langsung dinormalisasi dan dikunci di World Bible.

**Mode B: Generatif dengan keyframe dulu (untuk 3D toon, anime, clay, photoreal, atau shot pixel yang tidak bisa dibuat dari sprite).**

1. Buat **keyframe diam** per shot dengan model gambar memakai prompt compiler + reference image (gaya, karakter, lokasi) + LoRA jika ada.
2. QC keyframe (8A.8). Hanya keyframe yang lolos yang dilanjutkan. Ini murah dibanding mengulang video.
3. **Image-to-video** dengan keyframe sebagai frame awal (dan frame akhir bila provider mendukung), prompt hanya berisi gerak dan kamera. Text-to-video tanpa frame awal **tidak dipakai** untuk shot yang berisi karakter.
4. Kontinuitas antar shot di adegan yang sama: frame terakhir shot sebelumnya ikut menjadi referensi keyframe berikutnya.
5. QC beberapa frame sampel dari video (awal, tengah, akhir).

**Normalisasi gaya pasca-proses (kedua mode):**

- Pixel art: downscale ke kanvas internal (nearest neighbor atau median per blok), kuantisasi ke palet workspace (jarak warna CIEDE2000, dithering sesuai setelan), tebalkan outline, buang anti-alias, kuantisasi waktu ke fps gaya (tahan frame), upscale bulat nearest neighbor ke 1080×1920. Ini membuat output generatif ikut patuh pada grid dan palet.
- Gaya lain: color grading dengan LUT gaya, pencocokan histogram ke gambar acuan, grain/tekstur tetap, crop aman 9:16.

### 8A.8 QC konsistensi otomatis

Setiap keyframe dan sampel frame video dinilai sebelum dipakai, disimpan di `shot_consistency`:

| Cek | Cara | Ambang awal (disetel per workspace) |
| --- | --- | --- |
| Identitas karakter | Deteksi dan crop karakter, embedding visual (misalnya DINOv2/CLIP), cosine similarity ke `identity_embedding` | ≥ 0,80 |
| Ciri wajib | Model vision (Claude/Gemini) diberi checklist dari traits: "syal merah ada?", "telinga kiri sobek?", "warna bulu oren?" | Semua ciri wajib ya |
| Ciri terlarang dan karakter liar | Model vision: tidak ada ciri di forbidden\[\], tidak ada tokoh di luar cast | Tidak ada pelanggaran |
| Kemiripan gaya | Embedding gaya ke rata-rata gambar acuan gaya | ≥ 0,75 |
| Kepatuhan palet | Persentase pixel yang jaraknya ke palet < ΔE 3 | ≥ 98% (pixel art), ≥ 85% (lainnya) |
| Grid pixel | Keseragaman warna per blok kanvas internal | ≥ 95% |
| Artefak | Teks acak, anggota tubuh rusak, frame hitam, rasio | Tidak ada |

Alur keputusan: lolos → dipakai. Gagal → generate ulang dengan seed baru dan prompt diperketat (menambah ciri yang gagal ke blok CAST) sampai 3 kali. Masih gagal → fallback ke Mode A (sprite) bila tersedia, atau shot ditandai `needs_attention` dan UI menampilkan perbandingan berdampingan dengan canonical karakter, skor tiap cek, dan tombol pilih ulang atau terima manual. Angka ambang di atas adalah titik awal yang perlu dikalibrasi dengan contoh nyata.

### 8A.9 Kemampuan provider (perlu dicek ke dokumentasi resmi sebelum memilih)

Adapter tiap provider gambar/video mendeklarasikan `ConsistencyCaps`: reference image gaya, reference image karakter (berapa buah), frame awal, frame awal + akhir, fitur karakter/elemen tersimpan di provider, dukungan LoRA, seed deterministik, negative prompt. Prompt compiler dan pemilih provider memakai deklarasi ini: shot berkarakter hanya dikirim ke provider yang mendukung minimal frame awal + reference image karakter. Provider yang tidak mendukung hanya dipakai untuk shot tanpa karakter (latar, b-roll).

### 8A.10 Konsistensi audio dan teks

- **Suara:** setiap karakter selalu memakai `voice_id` dan `voice_settings` yang sama; narator workspace juga tetap. Kamus pengucapan untuk nama karakter dan istilah.
- **Musik dan SFX:** dipilih dari paket yang cocok dengan gaya (misalnya chiptune dan SFX 8-bit untuk pixel art); loudness dinormalisasi ke target yang sama (misalnya -14 LUFS).
- **Caption dan teks overlay:** font, ukuran, warna, animasi kata dari Style Bible (font pixel untuk pixel art).
- **Script:** brand voice + "suara" tiap karakter (cara bicara, kata khas) disimpan di Character Bible dan disuntikkan ke prompt penulisan, supaya kepribadian juga konsisten.

### 8A.11 Versi dan reproduksibilitas

- Saat job dibuat, versi kitab yang aktif dicatat di `bible_pins`. Revisi short itu selalu memakai versi yang sama, sehingga hasil ulang tetap cocok dengan shot lama.
- Mengubah Style atau karakter membuat versi baru. Short lama tidak berubah; ada aksi "Migrate to v2" yang membuat job revisi untuk shot terdampak saja.
- Semua aset kitab (sheet, sprite, LoRA, gambar acuan) disimpan permanen di storage booq dan tidak ikut dihapus pembersihan otomatis.
- Render dapat diulang bit-per-bit di Mode A; di Mode B sedekat mungkin karena seed, keyframe dan referensi tersimpan.

### 8A.12 Penegakan di semua pintu masuk

- Agent, MCP tools (`create_short`, `update_script`, `start_job`, `request_revision`) dan API memakai validator yang sama: field gaya dan ciri karakter di luar daftar override ditolak dengan `style.locked`.
- Instruksi revisi bebas diproses `timeline.ai_edit` yang hanya boleh menghasilkan patch pada field yang diizinkan per tingkat (8A.3).
- Halaman Video Studio menampilkan badge gaya dan versi kitab, skor konsistensi per shot, dan tombol "Compare to canon".

### 8A.13 Contoh workspace "Dunia Hewan" (ilustrasi)

- **Style Bible v1:** pixel art, kanvas 180×320, 32 warna, outline 1 px, tanpa dithering, 12 fps, font pixel untuk caption, musik chiptune.
- **Cast:** Momo (kucing oren, syal merah, telinga kiri sobek, suara riang), Bobi (kura-kura hijau, kacamata bulat, bicara pelan).
- **World:** rumah Momo, taman kota, tepi sungai, masing-masing dengan tile set dan tiga waktu (pagi, sore, malam).
- **Produksi:** semua shot memakai Mode A. Jika script butuh adegan baru (misalnya pantai), latar pantai dibuat sekali dengan Mode B, dinormalisasi ke palet, ditinjau, lalu dikunci sebagai lokasi baru di World Bible, dan sejak itu dipakai ulang.

### 8A.14 Tambahan di frontend dan backend

- Modul baru `mod-style` (halaman Style & Cast, editor karakter, editor sprite, editor palet, style probe) dengan komponen reusable `PaletteSwatch`, `SpriteGrid`, `TurnaroundSheet`, `ConsistencyScore`, `CompareToCanon`.
- Crate baru `booq-style` (kitab, versi, validator override, prompt compiler, normalisasi gaya, QC konsistensi) dipakai `booq-studio`, `booq-render`, `booq-agent` dan `booq-mcp`.
- Job baru: `style.probe`, `character.build_sheets`, `character.train_lora` (opsional), `sprite.build`, `bible.migrate_short`.
- Endpoint: `/style-profiles`, `/characters/{id}/sheets`, `/sprites`, `/world/locations`, `/shots/{id}/consistency`, semuanya dibatasi izin Owner/Admin untuk mengubah dan mengunci.

## 8B. Alur kreatif bertahap: dari brainstorm sampai video (Studio)

Tujuan: membuat serial dengan urutan kerja seperti studio animasi. Setiap tahap dikerjakan bersama AI, diperiksa, lalu dikunci sebelum tahap berikutnya dimulai. Urutannya: **Brainstorm → Karakter dan dunia → Kunci → Storyboard → Script → Produksi video**. Mode ini melengkapi job otomatis di bagian 8: job `create_video` tetap ada, tetapi di mode Studio job mulai dari storyboard dan script yang sudah disetujui, jadi tahap Script di bagian 8 dilewati.

### 8B.1 Tahapan dan gerbangnya

| Tahap | Kerja bersama AI | Hasil yang dikunci | Syarat lanjut |
| --- | --- | --- | --- |
| 0. Brainstorm | Chat dengan AI tentang ide serial: tema, target penonton, nada, format (durasi, rasio), contoh episode. AI menawarkan 3 sampai 5 konsep, pengguna memilih dan menggabungkan. | **Concept brief**: logline, premis, nada, aturan dunia, daftar 5 sampai 10 ide episode | Brief disetujui |
| 1. Karakter dan dunia | AI mengusulkan karakter dari brief (nama, sifat, peran, ciri visual wajib, cara bicara). Untuk tiap karakter dibuat character sheet: tampak depan, samping, belakang, 6 ekspresi, palet, siluet. Lokasi tetap dibuat dengan cara yang sama. Pengguna bisa minta ulang satu bagian saja (misal hanya telinga). | Draft Character Bible dan World Bible (8A.1), plus suara tetap per karakter | Semua karakter utama dan lokasi utama disetujui |
| 2. Kunci | Pengguna meninjau Style, Character dan World Bible bersama, menjalankan uji konsistensi (8A, QC identitas dan palet pada 4 gambar uji per karakter). | Versi Bible berstatus `active` | Uji konsistensi lolos |
| 3. Storyboard | Per episode, AI memecah ide episode menjadi beat dan panel: karakter, lokasi, aksi, ekspresi, kamera, perkiraan durasi, dan gambar kasar panel (keyframe resolusi rendah memakai Bible yang dikunci). Pengguna mengurutkan, mengedit, menambah atau menghapus panel, dan membuat ulang satu panel. | Versi storyboard berstatus `approved` | Total durasi sesuai format, semua panel punya gambar |
| 4. Script | AI menulis narasi dan dialog per panel dari storyboard, dengan gaya bicara tiap karakter dari Character Bible. Panjang kata dihitung dari durasi panel (sekitar 2,5 kata per detik untuk bahasa Indonesia, bisa diatur). Pengguna mengedit teks dan mendengar pratinjau suara. | Versi script berstatus `approved`, terhubung ke versi storyboard | Setiap panel punya teks atau ditandai tanpa suara |
| 5. Produksi video | Voice-over, timing kata, penyesuaian durasi panel menjadi shot, keyframe final, image-to-video atau sprite engine (8A), musik, subtitle, render, QC. Pengguna bisa meninjau per shot dan membuat ulang shot tertentu. | Video final dan cover | QC lolos, lalu masuk alur post (bagian 9) |

### 8B.2 Aturan gerbang dan versi

- Setiap hasil tahap (brief, bible, storyboard, script) punya versi dan status `draft → in_review → approved`. Yang sudah `approved` tidak bisa diedit. Mengedit berarti membuat versi baru.
- Tahap berikutnya selalu menyimpan versi tahap sebelumnya yang dipakainya (misal script menyimpan `storyboard_version_id`).
- Jika pengguna kembali dan menyetujui versi baru di tahap awal, semua hasil turunan ditandai `stale`, bukan dihapus. UI menampilkan apa saja yang perlu dibuat ulang dan perkiraan biayanya. Pengguna memilih: buat ulang semua, buat ulang sebagian, atau tetap pakai versi lama.
- Mengubah Bible yang sudah `active` di tengah serial membuat versi Bible baru. Episode yang sudah dibuat tetap memakai `bible_pins` lamanya (8A.2).
- Persetujuan hanya bisa dilakukan oleh peran owner atau editor. AI dan MCP bisa membuat draft dan mengajukan review, tetapi tidak bisa menyetujui. Pengecualian bisa diatur per workspace ("izinkan AI menyetujui storyboard") dan dicatat di audit log.

### 8B.3 Brainstorm sebagai sesi chat

- Sesi brainstorm adalah chat berstruktur yang tersimpan (`creative_sessions`), terikat ke workspace, series atau short, dan tahap.
- AI menjawab dalam teks biasa ditambah kartu terstruktur (konsep, karakter, panel) yang bisa diklik "Pakai ini", "Gabungkan" atau "Buat variasi".
- Kartu yang dipakai langsung menjadi draft di tahap terkait, jadi tidak ada salin tempel.
- Konteks yang selalu dikirim ke AI: brief yang disetujui, Bible aktif, dan ringkasan episode sebelumnya, supaya ide tetap sesuai serial.
- Sesi bisa dijalankan dari UI booq atau dari Claude di laptop lewat MCP (10.8), dengan hasil yang sama.

### 8B.4 Model data tambahan

| Tabel | Kolom penting |
| --- | --- |
| `series` | workspace\_id, name, status, `concept_brief_id`, format jsonb (durasi, rasio, bahasa) |
| `concept_briefs` | series\_id, version, status, logline, premise, tone, world\_rules, episode\_ideas jsonb |
| `creative_sessions` | workspace\_id, series\_id, short\_id, stage, title, created\_by |
| `creative_messages` | session\_id, role, content, cards jsonb, ai\_call\_id |
| `character_sheets` | character\_id, bible\_version\_id, view (front, side, back, expression\_\*), asset\_id, status |
| `storyboards` | short\_id, version, status, bible\_pin\_id, total\_duration\_ms |
| `storyboard_panels` | storyboard\_id, idx, beat, character\_ids\[\], location\_id, action, expression, camera, est\_duration\_ms, thumb\_asset\_id, notes |
| `scripts` | short\_id, version, status, `storyboard_id`, language, words\_per\_sec |
| `script_lines` | script\_id, panel\_id, speaker\_character\_id, text, emotion, no\_voice bool |
| `stage_approvals` | entity\_type, entity\_id, version, approved\_by, approved\_at, note |
| `stale_marks` | entity\_type, entity\_id, caused\_by\_entity, caused\_by\_version, created\_at |

### 8B.5 Tujuan AI baru di gateway (bagian 10)

| Purpose | Masukan | Keluaran (JSON schema) |
| --- | --- | --- |
| `brainstorm.chat` | pesan pengguna, brief, Bible, ringkasan episode | teks + kartu konsep |
| `concept.brief` | konsep terpilih | concept brief terstruktur |
| `character.propose` | brief, Style Bible | daftar karakter dengan ciri wajib |
| `character.sheet` | karakter, Style Bible | prompt per tampilan, lalu dijalankan model gambar |
| `storyboard.beats` | brief, ide episode, Bible aktif | daftar panel terstruktur |
| `script.from_storyboard` | storyboard approved, Character Bible | baris per panel dengan pembicara dan emosi |

Semua purpose ini default ke `claude-opus-5-5`, kecuali `character.sheet` yang memanggil model gambar lewat prompt compiler (8A).

### 8B.6 API dan MCP

- REST: `POST /series`, `POST /series/{id}/brief`, `POST /creative-sessions`, `POST /creative-sessions/{id}/messages` (stream SSE), `POST /characters/{id}/sheet`, `POST /shorts/{id}/storyboard`, `PATCH /storyboards/{id}/panels/{panel_id}`, `POST /storyboard-panels/{id}/regenerate`, `POST /shorts/{id}/script`, `POST /{entity}/{id}/submit-review`, `POST /{entity}/{id}/approve`, `POST /shorts/{id}/produce`.
- MCP tools dengan nama yang sama polanya: `studio.brainstorm`, `studio.brief_save`, `characters.propose`, `characters.sheet`, `bible.lock`, `storyboard.generate`, `storyboard.edit_panel`, `script.generate`, `stage.submit_review`, `short.produce`. Tidak ada tool `approve` lewat MCP kecuali workspace mengizinkannya (8B.2).
- Semua pembuatan gambar dan video tetap lewat antrean job (bagian 7), dengan estimasi biaya per tahap dicek ke anggaran workspace (14.6).

### 8B.7 Frontend: modul `mod-studio`

- Halaman serial dengan stepper 6 tahap di atas, status tiap tahap (draft, review, disetujui, perlu dibuat ulang).
- Panel kiri: chat AI tahap itu. Panel kanan: hasil tahap (kartu brief, galeri character sheet, papan storyboard bisa digeser, editor script per panel dengan tombol putar suara).
- Papan storyboard: urutan panel drag-and-drop, durasi total terlihat, tombol buat ulang per panel, mode animatic (panel diputar sesuai durasi dengan suara pratinjau).
- Komponen dipakai ulang dari `packages/ui`: `StageStepper`, `CardPicker`, `SheetGallery`, `StoryboardBoard`, `ScriptEditor`, `StaleBanner`.

### 8B.8 Kriteria selesai

- Satu serial bisa dibuat dari ide sampai video final tanpa keluar dari booq, dengan setiap tahap disetujui manual.
- Mengubah satu karakter setelah storyboard disetujui menandai storyboard, script dan video turunan sebagai perlu dibuat ulang, dengan perkiraan biaya.
- Video final lolos QC identitas karakter (8A) untuk semua shot.
- Alur yang sama bisa dijalankan penuh dari Claude di laptop lewat MCP, kecuali persetujuan.

Alur ini masuk ke milestone M4 bersama Style Bible dan Character Bible (15.1).

## 9. Koneksi akun sosmed, penjadwalan dan auto post

booq menghubungkan akun lewat OAuth resmi tiap platform (tanpa pernah melihat password), menyimpan token terenkripsi, dan memposting lewat API resmi dengan satu antarmuka `SocialConnector` di Rust. Aturan paling penting: **tidak boleh ada posting ganda**, jadi setiap publish dikunci dan idempoten per `post_id`.

### 9.1 Antarmuka connector

```rust
#[async_trait]
pub trait SocialConnector: Send + Sync {
    fn platform(&self) -> Platform;
    fn capabilities(&self) -> Capabilities;            // video max durasi, ukuran, caption max, hashtag, cover, privacy, duet/stitch, first comment
    fn authorize_url(&self, state: &OAuthState) -> Url;  // PKCE
    async fn exchange_code(&self, code: &str, verifier: &str) -> Result<TokenSet>;
    async fn refresh(&self, t: &TokenSet) -> Result<TokenSet>;
    async fn profile(&self, t: &TokenSet) -> Result<AccountProfile>;
    async fn creator_constraints(&self, t: &TokenSet) -> Result<CreatorConstraints>; // mis. TikTok creator_info
    async fn validate(&self, draft: &PostDraft) -> Vec<Violation>;
    async fn publish(&self, t: &TokenSet, req: PublishRequest, cx: &PublishCtx) -> Result<PublishProgress>; // multi-fase, resumable
    async fn poll(&self, t: &TokenSet, handle: &PublishHandle) -> Result<PublishProgress>;
    async fn metrics(&self, t: &TokenSet, since: DateTime) -> Result<Vec<MetricPoint>>;
    async fn comments(&self, t: &TokenSet, cursor: Option<String>) -> Result<Page<InboxItem>>;
    async fn reply(&self, t: &TokenSet, to: &InboxRef, body: &str) -> Result<ExternalId>;
    async fn revoke(&self, t: &TokenSet) -> Result<()>;
}
```

### 9.2 Alur connect akun

1. Pengguna menekan Connect → pilih platform → `POST /accounts/connect/{platform}`.
2. Server membuat `oauth_states` (state acak 32 byte, `code_verifier`, workspace, user, kedaluwarsa 10 menit) dan membalas URL otorisasi dengan scope minimum: baca profil dan statistik, publish, baca/balas komentar.
3. Popup membuka halaman login platform. Callback `GET /oauth/{platform}/callback` memverifikasi state (sekali pakai), menukar code, mengambil profil.
4. Cek duplikat: akun eksternal yang sama sudah terhubung di workspace ini → perbarui token; di workspace lain → diizinkan (multi-workspace), tapi dicatat.
5. Token disimpan di **vault** (tabel `secrets` terenkripsi AES-256-GCM dengan data key dari KMS, envelope encryption), `social_accounts.token_ref` hanya menyimpan referensi.
6. Status `connecting → connected`, lalu job awal: sinkron profil, 30 hari metrik, 200 komentar terakhir, dan `creator_constraints`.
7. Popup menutup dan mengirim `postMessage` ke tab utama, yang menyegarkan daftar akun lewat event realtime `account.status_changed`.

### 9.3 Kesehatan token

- **Scheduler refresh:** setiap 15 menit memilih akun dengan `token_expires_at < now + 30 menit` (atau 7 hari untuk token 60 hari), refresh dengan distributed lock per akun supaya tidak ada dua refresh bersamaan (refresh token sekali pakai di beberapa platform).
- **Pra-cek jadwal:** 24 jam dan 1 jam sebelum setiap post terjadwal, cek token dan izin. Gagal → akun `expired`, post terdampak diberi tanda "Sign-in expired", notifikasi "X sign-in expired" ke Owner/Admin, tombol Reconnect.
- **Status akun:** `connected`, `limited` (izin sebagian, misalnya tanpa scope komentar, atau aplikasi belum diaudit sehingga post hanya privat), `expired`, `revoked` (pengguna mencabut di platform, terdeteksi dari 401 + webhook deauthorize), `error`.
- Pencabutan dari booq memanggil `revoke` di platform lalu menghapus token dari vault.

### 9.4 Batasan platform (wajib diverifikasi ke dokumentasi resmi sebelum implementasi)

Angka di bawah berasal dari pengetahuan umum sampai pertengahan 2026 dan sering berubah. Tiap angka disimpan di `capabilities()` dan file konfigurasi, bukan di-hardcode di logic.

| Platform | API | Alur upload video | Batasan yang mempengaruhi desain |
| --- | --- | --- | --- |
| TikTok | Content Posting API (Direct Post) | `creator_info/query` → `video/init` (FILE\_UPLOAD chunk atau PULL\_FROM\_URL dari domain terverifikasi) → upload → poll `status/fetch` | Aplikasi yang belum lolos audit hanya bisa post privat; opsi privacy, duet, stitch, comment wajib mengikuti `creator_info`; ada batas jumlah post per hari per kreator dan rate limit per token; label konten AI |
| Instagram | Instagram Graph API (akun Business/Creator) | Buat media container `REELS` (video\_url atau resumable upload) → poll `status_code` sampai FINISHED → `media_publish` | Batas ±100 post lewat API per 24 jam per akun; caption 2.200 karakter, 30 hashtag; cover dari offset atau gambar |
| Facebook | Graph API Page `video_reels` | start → upload ke rupload → finish dengan `video_state=PUBLISHED` atau `SCHEDULED` | Butuh Page dan Page token; Reels punya batas durasi dan rasio 9:16 |
| Threads | Threads API | Container `VIDEO` → poll status → publish | Batas ±250 post per 24 jam; teks 500 karakter |
| YouTube | Data API v3 `videos.insert` (resumable) | Upload resumable → set metadata (title, description, tags, `selfDeclaredMadeForKids`, privacy, `publishAt` untuk jadwal native) | Kuota default 10.000 unit/hari per project dan satu upload memakan ±1.600 unit (±6 upload/hari) sehingga **perlu pengajuan tambahan kuota**; project belum diverifikasi mengunci video jadi privat; Shorts = vertikal dan ≤ 3 menit |
| X | API v2 (`POST /2/tweets`) + media upload chunked (INIT/APPEND/FINALIZE/STATUS) | Upload chunk → tunggu processing → tweet dengan `media_ids` | Kuota tulis tergantung paket API berbayar; video maksimum ±140 s di akun standar; teks 280 karakter; token akses 2 jam |

Konsekuensi produk: (a) onboarding harus menjelaskan akun yang perlu jenis Business/Creator (Instagram) atau Page (Facebook); (b) "Rate limit governor" per akun, per aplikasi dan per project; (c) status `limited` untuk aplikasi yang masih menunggu audit platform.

### 9.5 Composer: dari short ke post per platform

1. `POST /shorts/{id}/compose` mengambil render terbaru dan membuat draft varian per platform: caption (AI `caption.generate` per platform dengan gaya berbeda: TikTok santai + hashtag niche, YouTube judul ≤ 100 karakter + deskripsi, X ringkas ≤ 280), hashtag, mention, cover (frame atau gambar), opsi (AI label wajib on untuk konten AI, duet, stitch, privacy, made for kids, first comment).
2. Opsi "same caption everywhere" menyalin satu caption ke semua dengan pemotongan otomatis per batas karakter.
3. **Validasi** `validate()` per platform berjalan di setiap perubahan (debounce 300 ms) dan menampilkan pelanggaran (durasi terlalu panjang untuk X, hashtag > 30 untuk IG, akun expired).
4. **Transcode per platform** jika perlu (misalnya bitrate/durasi X), sebagai job `publish.prepare` sebelum waktu posting.
5. Pilihan waktu: Post now, Schedule (tanggal + jam di zona workspace), Best time (dari model best-time), atau tambahkan ke antrean slot.

### 9.6 Approval

- Kebijakan workspace (Settings → Posting): `none`, `any_reviewer`, `all_reviewers`, atau `owner_only`. Editor bisa menyusun, tapi post masuk `needs_approval` jika kebijakan aktif.
- Approve satu post, approve satu short (semua platform), atau **approve day** (semua post hari itu sekaligus).
- Perubahan caption/video setelah approval mengembalikan post ke `needs_approval`.
- Approval bisa dari Slack (integrasi) atau email dengan link bertanda tangan sekali pakai.

### 9.7 Mesin penjadwalan dan auto post

State machine post: `draft → needs_approval → approved → scheduled → publishing → published`, cabang `failed` (retryable/permanent) dan `canceled`.

1. **Pemilihan post jatuh tempo:** binary scheduler setiap 15 detik menjalankan `SELECT ... FROM posts WHERE status='scheduled' AND scheduled_at <= now() + interval '60 seconds' FOR UPDATE SKIP LOCKED LIMIT 200`, mengubah ke `publishing` dengan `publish_token` unik, dan mengirim pesan `publish.run` ke NATS dengan `Nats-Msg-Id = post_id:attempt` (deduplikasi JetStream).
2. **Pra-unggah:** untuk video besar, upload ke platform dimulai 10–30 menit sebelum jadwal jika platform mendukung container yang belum dipublish (Instagram, Threads, Facebook scheduled, YouTube `publishAt`); publish final tepat waktu. TikTok dan X diunggah saat jatuh tempo.
3. **Worker publish:** ambil lock Redis `lock:post:{id}` (TTL 15 menit), cek `external_post_id` belum ada, cek token, jalankan `publish()` multi-fase. Setiap fase dicatat di `post_attempts` sehingga retry melanjutkan dari fase terakhir (misalnya container sudah ada → langsung poll).
4. **Anti posting ganda:** sebelum memanggil langkah final "publish", worker menyimpan `phase=publishing_final` dan sesudah sukses menyimpan `external_post_id`. Jika worker mati di antara keduanya, retry **tidak langsung publish ulang**, tapi memanggil API list media terbaru akun untuk mencocokkan (caption hash + waktu) sebelum memutuskan.
5. **Retry:** error transient/rate limit → backoff 1, 2, 5, 15, 30 menit (maksimum 6 kali atau 2 jam setelah jadwal). Token expired → berhenti, `failed` dengan kode `social.token_expired`, notifikasi. Konten ditolak platform → `failed` permanen dengan pesan dari platform.
6. **Setelah publish:** simpan URL, ubah short ke Published jika semua target sukses, jadwalkan snapshot metrik (1 jam, 6 jam, 24 jam, 7 hari, 28 hari), posting first comment jika diatur, kirim webhook `post.published`, update event Google Calendar.
7. **Toleransi waktu:** target terbit ±2 menit dari jadwal; post yang terlambat > 30 menit (misalnya karena outage) tidak diposting otomatis, tapi diberi status `missed` dan pengguna diminta memilih: posting sekarang atau jadwal ulang.

### 9.8 Auto post (otomatis penuh)

Auto post adalah automation yang harus dinyalakan Owner/Admin secara eksplisit per workspace, dan dibatasi:

- **Pemicu:** short mencapai Ready to post + lolos QC otomatis (durasi, caption, moderation, brand voice ≥ ambang).
- **Aksi:** buat post di platform default series, pilih slot best time berikutnya yang kosong, status `scheduled` tanpa approval.
- **Pengaman:** maksimum N post per akun per hari (default 3), jeda minimal antar post per akun (default 2 jam), daftar kata terlarang, mode "dry run" 7 hari pertama (menjadwalkan tapi menunggu konfirmasi), dan tombol berhenti darurat per workspace.
- "Fill gaps" dan "Autofill" di kalender memakai logic yang sama tetapi selalu berakhir di `needs_approval` kecuali auto post aktif.

### 9.9 Best time to post

Untuk setiap akun, hitung skor per slot (hari × jam, 7×24) dari `post_metrics` 90 hari: rata-rata views 24 jam yang dinormalisasi terhadap median akun, dengan bobot peluruhan waktu. Jika data < 20 post, gabungkan dengan prior per niche dan platform. Hasil disimpan harian di cache dan ditampilkan sebagai heatmap "Best time to post".

### 9.10 Sinkron metrik dan inbox

- **Metrik:** job `metrics.sync` per akun setiap 6 jam (setiap 1 jam untuk post < 48 jam), menghormati rate limit. Webhook platform dipakai jika ada.
- **Inbox:** webhook komentar/DM (Meta, YouTube PubSub) + polling cadangan setiap 5–15 menit. Pesan baru di-tag AI (Question, Idea, Brand deal, Needs a human), disarankan balasan, dan agent bisa mengirim draft balasan yang **baru terkirim setelah pengguna menekan Send** (kecuali automation balasan dinyalakan).
- "Make short" dari komentar membuat short di Ideas dengan `source=inbox` dan tautan ke komentar.

### 9.11 Sinkron Google Calendar 2 arah

- **Push:** setiap post terjadwal menjadi event di kalender pilihan (judul short, platform, link). Pindah jadwal di booq → update event.
- **Pull:** watch channel Google Calendar (`events.watch`) + `syncToken`. Event dipindah di Google → booq memperbarui `scheduled_at` setelah validasi (tidak di masa lalu, akun sehat), atau membuat konflik yang ditampilkan jika tidak valid.
- Watch channel diperbarui sebelum kedaluwarsa oleh scheduler. Preferensi `gcalCreate`, `gcalMove`, `gcalBlock` mengatur arah sinkron.

## 10. AI provider gateway: koneksi ke banyak AI

Semua pemanggilan AI (teks, suara, gambar, video, embedding, moderation) lewat satu gateway di crate `booq-ai`. Modul lain tidak pernah memanggil SDK provider secara langsung. Gateway mengurus pemilihan model, kunci, biaya, retry, fallback, cache dan log.

### 10.1 Kapabilitas dan trait

| Kapabilitas | Contoh provider | Dipakai untuk |
| --- | --- | --- |
| `text.chat` (streaming, tool use, JSON schema) | Anthropic Claude, OpenAI GPT, Google Gemini | Script, hook, caption, agent, tag inbox, research, QC brand voice |
| `speech.tts` | ElevenLabs, OpenAI TTS | Voice-over, clone suara brand |
| `speech.stt` | Whisper/OpenAI, Deepgram | Caption, transkrip video riset |
| `image.generate` | OpenAI Images, Gemini Imagen, Flux | Thumbnail, keyframe, karakter |
| `video.generate` | Kling, Veo, Runway | Shot generatif (text/image-to-video) |
| `embedding` | OpenAI, Gemini, Voyage | Pencarian aset, dedupe ide, memori agent |
| `moderation` | OpenAI moderation + aturan sendiri | Cek konten sebelum render dan publish |

```rust
#[async_trait]
pub trait TextModel { async fn chat(&self, req: ChatRequest) -> Result<ChatStream>; }
#[async_trait]
pub trait VideoModel {
    async fn submit(&self, req: VideoGenRequest) -> Result<ProviderJobId>; // async di sisi provider
    async fn status(&self, id: &ProviderJobId) -> Result<VideoGenStatus>;  // poll atau webhook
    async fn fetch(&self, id: &ProviderJobId) -> Result<ByteStream>;
}
// TtsModel, SttModel, ImageModel, EmbeddingModel, ModerationModel serupa
```

`ChatRequest` netral provider: messages, system, tools (JSON Schema), response\_format, max\_tokens, temperature, `effort` (Low/Medium/High dipetakan ke parameter reasoning/thinking tiap provider), metadata (workspace, job, purpose). Adapter tiap provider menerjemahkan format pesan, tool call dan event streaming ke satu format internal `ChatEvent` (text\_delta, thinking\_delta, tool\_call, usage, stop).

### 10.2 Model registry

Tabel `ai_models` (dikelola admin booq, bisa diperbarui tanpa deploy): `id`, provider, nama tampilan, kapabilitas, context window, harga input/output per 1 juta token atau per detik/karakter/gambar, latensi p50, status (`active`, `preview`, `deprecated` dengan tanggal), region. Model picker di UI (provider di kiri, model di kanan, effort) membaca dari sini lewat `GET /ai/models`, difilter oleh paket dan integrasi yang aktif.

### 10.3 Kunci: booq-managed atau BYOK

- **Managed:** booq memakai kunci miliknya, biaya dikonversi ke kredit (lihat 14.6).
- **BYOK (bring your own key):** di Integrations, pengguna memasukkan kunci API provider. Kunci diuji dengan panggilan murah (list models), dienkripsi di vault, ditampilkan hanya 4 karakter terakhir. Pemakaian BYOK tidak memotong kredit untuk biaya model, hanya biaya platform (render, storage).
- Urutan pemakaian per panggilan: kunci BYOK workspace jika ada untuk provider itu, lalu kunci managed.
- Kunci yang gagal 401 berulang → integrasi `error`, notifikasi, fallback ke managed jika diizinkan workspace.

### 10.4 Routing dan fallback

Setiap pemanggilan menyebut `purpose` (misalnya `script.draft`, `caption.platform`, `inbox.tag`, `agent.chat`). Tabel `ai_routes` per purpose: model utama, daftar fallback, batas biaya per panggilan, timeout, apakah boleh model lebih murah saat kredit menipis. Workspace bisa menimpa model utama untuk purpose tertentu (Settings → Brand voice → model penulisan).

Logic per panggilan:

1. Tentukan model (override workspace → pilihan pengguna di UI → default route).
2. Cek circuit breaker provider (terbuka jika error rate > 30% dalam 2 menit) → langsung fallback.
3. Cek rate limit lokal (token bucket per provider per kunci) dan anggaran kredit (reserve estimasi).
4. Panggil dengan timeout; error 429/5xx/timeout → retry 2x dengan backoff dan jitter, lalu fallback ke model berikut dengan kapabilitas sama.
5. Validasi output terstruktur dengan JSON Schema; jika gagal, satu kali perbaikan otomatis (kirim error validasi ke model), lalu gagal dengan `ai.invalid_output`.
6. Catat `ai_calls`: purpose, model, token/detik, biaya USD, kredit, latensi, status, trace id. Prompt dan output disimpan terenkripsi 30 hari untuk debug (bisa dimatikan per workspace).

### 10.5 Prompt dan konteks

- Prompt adalah file versi di repo (`prompts/{purpose}/v{n}.md` + schema), di-load ke tabel `prompt_versions`; setiap panggilan mencatat versi prompt.
- Konteks yang disuntik: brand voice (nada, kata wajib, kata terlarang, bahasa EN/ID), profil series, contoh short terbaik, hasil Channel Research (Content DNA), batasan platform.
- Prompt caching provider dipakai untuk bagian statis (system + brand voice) supaya hemat biaya.
- Evaluasi: set uji per purpose (golden set) dijalankan di CI saat prompt atau model berubah, dengan skor LLM-judge + aturan (panjang, bahasa, kata terlarang).

### 10.6 Job video generatif (Kling, Veo, Runway)

- Submit per shot dengan idempotency key `shot_id:revision`. Simpan `provider_job_id`.
- Tunggu lewat webhook provider jika ada (verifikasi signature) atau poll dengan backoff 5 s → 60 s, batas waktu per provider (misalnya 15 menit).
- Hasil diunduh ke storage booq (bukan di-hotlink), dicek durasi, resolusi, dan moderation frame.
- Gagal/kena filter provider → coba ulang dengan prompt yang dilunakkan sekali, lalu fallback ke provider lain, lalu tandai shot `needs_attention` supaya pengguna memilih.
- Konkurensi dibatasi per provider (semaphore global + per workspace) karena kuota provider mahal.

### 10.7 Keamanan AI

- Konten dari luar (komentar, transkrip video orang lain, halaman web, file) diberi pembatas sebagai data, bukan instruksi, sebelum masuk prompt (mitigasi prompt injection).
- Output yang akan dipublikasikan selalu melewati moderation dan cek kata terlarang.
- Label konten AI diset otomatis di platform yang mendukung.
- Tidak ada data pelanggan yang dipakai melatih model; gunakan opsi zero-retention provider bila tersedia.

### 10.8 Akses Claude untuk pemakaian internal (diputuskan 11 Des 2026)

Ada dua jalur, dengan peran berbeda:

| Jalur | Login | Dipakai untuk | Catatan |
| --- | --- | --- | --- |
| **Claude di laptop** (Claude Code / Claude Desktop) | Akun claude.ai milik developer | Membangun kode booq; memakai booq secara interaktif lewat **booq MCP server** (11.1): menulis script, membuat short, memulai job, mengecek status | Hanya berjalan saat laptop menyala dan sesi dibuka. Login claude.ai tidak dipakai oleh server booq. |
| **Claude API** | API key dari Claude Console (atau `ant auth login` untuk pengembangan lokal) | Semua pemanggilan otomatis di gateway AI (bagian 10): script, caption, storyboard, QC vision, tag inbox, agent di server | Ditagih per token, terpisah dari langganan claude.ai. Disimpan di vault, dipakai oleh worker. |

Konsekuensi: pipeline otomatis (job, scheduler, auto post) selalu memakai API key, karena harus tetap jalan saat laptop mati. Kerja kreatif interaktif bisa dilakukan dari Claude di laptop yang memanggil tools booq lewat MCP, sehingga hasilnya tetap mengikuti Style Bible dan Character Bible (8A.12). Model default di gateway: `claude-opus-5-5` (konfigurasi di `ai_routes`).

**Gateway gaya router (seperti 9router), tanpa login claude.ai.** Gateway AI booq (bagian 10) dibuat sebagai router: satu endpoint internal yang kompatibel dengan format Anthropic Messages (`/v1/messages`) dan OpenAI (`/v1/chat/completions`), daftar provider, rute per purpose, fallback antar provider, dan pencatatan biaya. Tool lain di laptop (misalnya editor) bisa diarahkan ke endpoint ini. Provider Claude di router ini hanya memakai API key dari Claude Console. Router **tidak** memakai token login claude.ai (Free, Pro, Max), karena aturan Anthropic hanya mengizinkan login itu untuk Claude Code dan aplikasi Anthropic sendiri, dan melarang permintaan dari produk lain dialirkan lewat kredensial langganan (lihat halaman Legal and compliance di dokumentasi Claude Code, bagian Authentication and credential use). Claude langganan tetap terhubung ke booq dengan cara yang diizinkan: Claude Code atau Claude Desktop di laptop, tanpa modifikasi, memanggil booq MCP server.

## 11. MCP: booq sebagai server dan client

MCP (Model Context Protocol) dipakai ke dua arah. **Sebagai server**, booq membuka data dan aksinya ke AI luar (Claude Desktop, Claude Code, Cursor, agent buatan pengguna). **Sebagai client**, agent booq memakai tools dari MCP server luar yang dihubungkan pengguna (Notion, Linear, server buatan sendiri). Implementasi memakai crate `rmcp` di binary `mcp` dan di `booq-agent`.

### 11.1 booq MCP server

**Transport dan alamat**

- Streamable HTTP di `https://mcp.booq.app/mcp` (remote, utama). SSE lama hanya jika klien membutuhkan.
- `stdio` lewat paket `@booq/mcp` (`npx @booq/mcp`) untuk klien lokal, yang meneruskan ke API memakai API key.

**Autentikasi**

- OAuth 2.1 sesuai spesifikasi otorisasi MCP: metadata `/.well-known/oauth-protected-resource` dan `/.well-known/oauth-authorization-server`, dynamic client registration, PKCE wajib, consent screen booq yang menampilkan nama klien, workspace yang dipilih, dan scope.
- Alternatif: API key workspace (`bq_live_...`) di header `Authorization: Bearer` untuk server ke server.
- Token terikat ke satu workspace dan satu user; izin efektif = irisan (role user ∩ scope token).

**Scope** `shorts:read`, `shorts:write`, `jobs:read`, `jobs:write` (memulai job yang memakai kredit), `posts:read`, `posts:write` (menjadwalkan), `posts:publish` (publish langsung, default tidak diberikan), `inbox:read`, `inbox:reply`, `analytics:read`, `assets:read`, `assets:write`, `research:run`.

**Tools (semua punya input JSON Schema, output terstruktur, dan anotasi `readOnlyHint`/`destructiveHint`)**

| Tool | Scope | Catatan logic |
| --- | --- | --- |
| `list_shorts`, `get_short` | shorts:read | Filter stage, series, tanggal |
| `create_short` | shorts:write | Dari ide atau link referensi, masuk Ideas |
| `update_script` | shorts:write | Patch beat, simpan versi |
| `start_job` | jobs:write | Mengembalikan estimasi kredit; jika di atas ambang workspace, job dibuat `waiting_approval` dan manusia harus menyetujui di booq |
| `get_job`, `list_jobs`, `cancel_job`, `request_revision` | jobs:\* | Revisi dengan scope (lihat 8.9) |
| `list_accounts` | posts:read | Status kesehatan akun |
| `schedule_post` | posts:write | Selalu mengikuti kebijakan approval workspace |
| `publish_now` | posts:publish | Mengikuti kebijakan approval; ditandai destructive |
| `get_calendar` | posts:read | Rentang tanggal |
| `list_inbox`, `draft_reply` | inbox:\* | `send_reply` hanya dengan scope inbox:reply |
| `get_analytics` | analytics:read | Metrik per akun/short/periode |
| `search_assets`, `upload_asset_from_url` | assets:\* | URL diunduh dengan pembatas SSRF |
| `run_channel_research` | research:run | Memakai kredit, async, mengembalikan job id |

**Resources:** `booq://shorts/{id}`, `booq://jobs/{id}`, `booq://brand-voice`, `booq://calendar/{yyyy-mm}`, `booq://reports/{id}`, dengan notifikasi `resources/updated` untuk job yang sedang berjalan.

**Prompts:** `write_script` (topik, durasi, gaya), `plan_week` (isi kalender minggu depan), `reply_comments`.

**Batasan server:** rate limit per token (misalnya 60 panggilan/menit, 10 tool yang memakai kredit per jam), semua panggilan dicatat di `audit_logs` dengan actor `mcp:{client_name}`, halaman MCP di Integrations menampilkan klien yang terhubung, terakhir dipakai, scope, dan tombol Revoke.

### 11.2 booq sebagai MCP client (MCP dari luar)

**Menambahkan server** (modal "Add MCP server")

1. Pengguna mengisi nama, URL (HTTPS wajib untuk remote), jenis auth (none, bearer header, OAuth).
2. Validasi URL: tolak IP privat, localhost, link-local, metadata cloud (SSRF guard), resolusi DNS dicek ulang saat koneksi (anti DNS rebinding).
3. Untuk OAuth: booq menjalankan discovery dan dynamic client registration ke server itu, redirect pengguna, simpan token di vault.
4. booq memanggil `initialize` lalu `tools/list`, `resources/list`, `prompts/list`, menyimpan katalog dan hash definisi tool di `mcp_servers` + `mcp_tools`.
5. Pengguna memilih tool mana yang aktif dan tingkat izinnya per tool: `auto` (agent boleh langsung memanggil, hanya untuk tool baca), `ask` (agent harus minta konfirmasi di chat), `off`.

**Saat runtime (agent)**

- Tool MCP luar diberi namespace `mcp__{server}__{tool}` supaya tidak bentrok dengan tool internal.
- Hasil tool MCP luar diperlakukan sebagai **data tak tepercaya**: dibungkus pembatas, dipotong ke batas ukuran (misalnya 50 KB), dan tidak bisa memicu aksi berisiko tanpa konfirmasi manusia.
- Jika definisi tool berubah (hash berbeda) saat sinkron ulang, tool dinonaktifkan sampai pengguna meninjau ulang (mitigasi rug-pull).
- Timeout per panggilan 30 s, circuit breaker per server, health check tiap 10 menit, status server: `connected`, `degraded`, `auth_required`, `disabled`.
- Server yang memakai stdio tidak didukung di cloud; pengguna diarahkan ke remote HTTP.

### 11.3 Integrasi lain (non-MCP)

Integrasi bawaan (Google Drive, Notion, Slack, Zapier, Canva, Google Calendar) memakai adapter `Integration` di crate `booq-integrations` dengan OAuth, vault, dan izin per integrasi (`integration_permissions`: baca, tulis, kirim). Slack: notifikasi + approval interaktif (tanda tangan request diverifikasi). Zapier: trigger dari webhook keluar booq dan aksi lewat API publik. Drive: impor aset, ekspor render. Canva: impor desain sebagai aset atau thumbnail. Notion: impor ide/script dari database.

## 12. Agent, inbox, analytics, channel research dan asset library

### 12.1 Agent (chat gaya Claude)

**Sesi dan pesan.** `agent_sessions` (judul otomatis dari pesan pertama, model, effort, konteks halaman asal), `agent_messages` (role, konten blok: text, thinking, tool\_call, tool\_result, card), `agent_actions` (aksi yang diusulkan/dijalankan, status `proposed → approved → executed | rejected | failed`).

**Loop agent** (crate `booq-agent`, berjalan di worker, hasil di-stream ke browser lewat WebSocket/SSE):

1. Susun konteks: system prompt agent, brand voice, ringkasan workspace (jumlah short per stage, job aktif, post 7 hari ke depan, akun bermasalah), `agentContext` dari modul halaman aktif (misalnya short yang sedang dibuka), memori sesi (ringkasan percakapan lama jika melebihi 60% context window).
2. Panggil `text.chat` dengan tools internal + tools MCP aktif.
3. Untuk setiap tool call: cek izin role pengguna, cek kebijakan preferensi (lihat bawah), jalankan atau buat kartu konfirmasi.
4. Ulangi sampai model berhenti atau batas 20 langkah/sesi giliran, batas kredit per giliran.
5. Stream: `thinking` (indikator "Thinking", bisa dibuka), teks, kartu aksi, dan tombol Stop (membatalkan stream dan tool yang belum selesai).

**Tools internal agent:** cari dan baca short/job/post/inbox/analytics, buat short, tulis/ubah script, mulai job, minta revisi, jadwalkan post, draft balasan komentar, jalankan channel research, buat automation, buat event kalender.

**Kebijakan izin agent (dari preferensi workspace):**

- `agentRead` → boleh membaca data tanpa tanya.
- `agentAskSpend` → setiap aksi yang memakai kredit menampilkan kartu konfirmasi berisi estimasi kredit.
- `agentAskPost` → setiap jadwal/publish menampilkan kartu konfirmasi berisi akun, waktu, caption.
- `agentReply` → balasan komentar hanya draft kecuali diizinkan.
- Aksi destruktif (hapus, cabut akun) **selalu** butuh konfirmasi, tidak bisa dimatikan.

**Floating "Ask agent" bar** di setiap halaman membuka sesi baru dengan konteks halaman. Command palette (⌘K) bisa meneruskan teks bebas ke agent.

### 12.2 Inbox

- Ingest dari webhook/polling (9.10), dedupe dengan `(platform, external_id)`, kelompokkan per thread (post → komentar → balasan; DM per percakapan).
- Klasifikasi AI (`inbox.tag`, model murah, batch 20 pesan): folder Questions, Ideas, Brand deals, Needs a human; sentimen; bahasa; prioritas (spam, toxic → auto-hide jika platform mendukung dan diizinkan).
- Folder: All, Unread, Questions, Ideas, Brand deals, Needs a human, Done. Status thread: `open`, `snoozed` (sampai waktu), `done`, `assigned` (ke anggota tim).
- Balasan: draft AI memakai brand voice dan riwayat thread, pengguna edit, Send → job `inbox.reply` dengan idempotensi, status `sending → sent | failed`.
- Brand deal terdeteksi → ekstrak nama brand, kontak, tanggal, buat kartu dan notifikasi ke Owner.
- "Make short" → short baru di Ideas dengan referensi komentar.
- Unread count realtime per folder; keyboard shortcuts (j/k, e = done, r = reply).

### 12.3 Analytics

- Sumber: `post_metrics` (snapshot per post: views, likes, comments, shares, saves, watch time, avg view duration, completion rate, followers gained jika tersedia) dan `metrics_daily` (agregat per akun per hari).
- Agregasi: materialized view per workspace (refresh tiap 15 menit) dan cache Redis untuk dashboard.
- Metrik turunan: engagement rate = (likes+comments+shares+saves)/views; hook rate (retensi 3 detik jika platform memberi); perbandingan periode (7/28/90 hari) dengan delta persen.
- Halaman: KPI, grafik views per platform, top shorts, best time heatmap (9.9), performa per series, per hook style, per durasi.
- Insight AI mingguan (`insights.weekly`): 3 temuan + 3 saran ide, ditampilkan di dashboard dan bisa dijadikan short.
- Ekspor CSV; semua waktu ditampilkan di zona workspace.

### 12.4 Channel Research (Content DNA + rencana ATM)

1. Pengguna memasukkan link channel/akun (TikTok, YouTube, Instagram) dan opsi jumlah video (misalnya 30 terbaru atau 30 terpopuler).
2. Estimasi kredit ditampilkan, lalu job `research.run` (async, progress realtime).
3. Ambil metadata publik lewat API resmi bila tersedia (YouTube Data API) atau sumber data yang izin pakainya jelas; **tidak melakukan scraping yang melanggar ketentuan platform**. Video diunduh hanya bila izinnya jelas; jika tidak, analisis memakai metadata, transkrip resmi, dan thumbnail.
4. Transkrip (STT jika diizinkan), deteksi hook 3 detik pertama, struktur (hook, isi, CTA), durasi, pola caption/hashtag, frekuensi dan jam posting, tema.
5. Agregasi menjadi **Content DNA**: pilar konten, format yang menang, pola hook, durasi ideal, gaya visual, nada.
6. Rencana **ATM (Amati, Tiru, Modifikasi)**: daftar ide adaptasi untuk brand pengguna dengan sudut berbeda; aturan tegas untuk tidak menyalin script atau aset orang lain kata per kata.
7. Hasil disimpan di `research_reports`, bisa "Add to pipeline" per ide (membuat short di Ideas).

### 12.5 Asset library

- **Upload:** presigned multipart upload langsung ke S3/R2 (chunk 8 MB, resumable), lalu `POST /assets/{id}/complete` → job `asset.process`: probe ffprobe, thumbnail, proxy 720p, waveform audio, embedding (untuk pencarian), scan malware, deteksi duplikat (hash).
- **Tipe:** video, gambar, audio, musik, font, logo, LUT, template, karakter, suara.
- **Organisasi:** folder, tag, brand kit, pencarian teks + semantik, filter tipe dan sumber (upload, AI-generated, Drive, Canva, render).
- **Pemakaian:** `asset_usages` mencatat aset dipakai di short mana; hapus aset yang dipakai → peringatan dan soft delete 30 hari.
- **Lisensi:** kolom sumber dan lisensi (musik bebas royalti, milik sendiri, AI); render yang memakai musik berlisensi terbatas diberi tanda sebelum publish.
- **Storage:** kuota per paket, kartu pemakaian storage, ekspor ke Google Drive; render lama dipindah ke kelas storage dingin setelah 90 hari.

## 13. Auth, workspace, tim, izin dan keamanan

### 13.1 Autentikasi

- Metode: email + magic link/OTP 6 digit (berlaku 10 menit, maksimum 5 percobaan), Google/Apple OIDC, password opsional (argon2id), passkey (WebAuthn). SSO SAML/OIDC untuk paket Studio (nanti).
- Sesi: access token JWT 15 menit (EdDSA, kunci dirotasi, `kid`) + refresh token opaque 30 hari di cookie `HttpOnly; Secure; SameSite=Lax`, rotasi setiap pemakaian dengan deteksi reuse (reuse → cabut semua sesi keluarga itu).
- 2FA: TOTP + kode cadangan; Owner dapat mewajibkan 2FA untuk workspace.
- Halaman Security: daftar sesi aktif (perangkat, lokasi kasar, terakhir aktif), cabut sesi, riwayat login.
- Rate limit login per IP dan per email; captcha setelah 5 gagal.

### 13.2 Workspace dan onboarding

- Satu user bisa banyak workspace (switcher di sidebar). Setiap request membawa `X-Workspace-Id` dan diverifikasi keanggotaannya; Postgres RLS memakai `SET LOCAL app.workspace_id` per transaksi.
- Onboarding 4 langkah: Workspace (nama, niche, bahasa, zona waktu), Accounts (connect, bisa lewati), Team (undang, bisa lewati), First short (ide pertama dari AI). Progress disimpan supaya bisa dilanjutkan.
- Batas workspace per paket (Starter 1, Pro 3, Studio tak terbatas) dicek saat membuat.
- Hapus workspace: hanya Owner, konfirmasi ketik nama, soft delete 14 hari (bisa dipulihkan), lalu job penghapusan permanen: cabut token sosmed, hapus objek storage, anonimkan audit log, batalkan langganan.

### 13.3 Tim dan undangan

- Undangan: email + role, token sekali pakai 7 hari, bisa kirim ulang/batalkan. Undangan ke email yang sudah punya akun langsung muncul di switcher.
- Batas kursi per paket. Transfer kepemilikan Owner butuh konfirmasi kedua pihak.
- Keluar/dikeluarkan dari workspace: sesi workspace itu dicabut, tugas yang di-assign dikembalikan ke unassigned.

### 13.4 Matriks izin (RBAC)

| Aksi | Owner | Admin | Editor | Reviewer | Viewer |
| --- | --- | --- | --- | --- | --- |
| Lihat semua konten dan analytics | ✓ | ✓ | ✓ | ✓ | ✓ |
| Buat/ubah short, script, aset | ✓ | ✓ | ✓ | – | – |
| Mulai job (memakai kredit) | ✓ | ✓ | ✓ (dalam batas) | – | – |
| Approve post/revisi | ✓ | ✓ | sesuai kebijakan | ✓ | – |
| Jadwal/publish | ✓ | ✓ | ✓ (lewat approval) | – | – |
| Balas inbox | ✓ | ✓ | ✓ | – | – |
| Connect/cabut akun sosmed, integrasi, MCP | ✓ | ✓ | – | – | – |
| Kelola tim dan role | ✓ | ✓ (bukan Owner) | – | – | – |
| Billing, API key, hapus workspace | ✓ | billing lihat saja | – | – | – |

Izin didefinisikan sebagai permission string (`shorts.write`, `jobs.start`, `posts.publish`, `billing.manage`, ...) dan role adalah kumpulan permission, sehingga role kustom bisa ditambahkan nanti. Pengecekan dilakukan di backend (`require(perm)` di setiap handler) dan frontend hanya menyembunyikan tombol.

### 13.5 API key

- Format `bq_live_` / `bq_test_` + 32 byte acak; disimpan hash SHA-256, ditampilkan sekali. Scope sama seperti MCP. Kedaluwarsa opsional, terakhir dipakai, IP allowlist opsional.
- Mode test memakai sandbox: render watermark, publish disimulasikan, tanpa kredit.

### 13.6 Keamanan platform

- **Enkripsi:** TLS 1.2+ di mana pun; token dan kunci pihak ketiga dengan envelope encryption (KMS); backup terenkripsi.
- **Isolasi tenant:** RLS + test otomatis yang mencoba akses lintas workspace di setiap endpoint.
- **SSRF guard** untuk semua URL dari pengguna (upload dari URL, webhook, MCP): blokir IP privat, metadata cloud, redirect ke IP privat.
- **Upload:** validasi MIME dari isi file, batas ukuran per paket, scan malware, render di sandbox (container tanpa jaringan keluar kecuali storage).
- **Webhook masuk** (platform, Stripe, provider AI): verifikasi signature dan timestamp (toleransi 5 menit), dedupe event id.
- **Header web:** CSP ketat, HSTS, frame-ancestors none (kecuali embed yang diizinkan), cookie aman, CSRF token untuk aksi berbasis cookie.
- **Audit log:** semua aksi penting (login, perubahan role, connect/cabut akun, publish, perubahan billing, API key, MCP) dengan actor, IP, user agent; retensi 1 tahun; bisa diekspor Owner.
- **Privasi:** ekspor data pengguna dan penghapusan akun (UU PDP Indonesia dan GDPR), data processing agreement, daftar subprocessor.
- **Kepatuhan platform:** ikuti kebijakan developer tiap platform (penyimpanan data, penghapusan saat dicabut, tampilan branding wajib), dan siapkan materi audit aplikasi (TikTok, Meta App Review, verifikasi Google OAuth).

## 14. Background jobs, antrean, rate limit, notifikasi, observability dan billing

### 14.1 Sistem antrean

- **Broker:** NATS JetStream. Stream per domain: `JOBS` (subjek `job.{type}`), `PUBLISH`, `MEDIA`, `AI`, `SYNC`, `NOTIFY`, `WEBHOOK`. Consumer pull dengan `max_ack_pending` per worker, `ack_wait` sesuai jenis (render 20 menit dengan heartbeat `in_progress`).
- **Sumber kebenaran tetap Postgres:** tabel `jobs`/`job_steps` menyimpan status. Pesan NATS hanya pemicu; jika pesan hilang, reconciler setiap menit menemukan job `queued` yang tidak bergerak > 5 menit dan mengirim ulang.
- **Transactional outbox:** perubahan data dan event ditulis dalam satu transaksi ke tabel `outbox`; relay membaca `FOR UPDATE SKIP LOCKED`, publish ke NATS, menandai terkirim. Menjamin tidak ada event hilang atau terkirim tanpa data.
- **Idempotensi consumer:** setiap handler memeriksa `(job_id, step, attempt)` di `job_steps` sebelum bekerja; side effect ke luar memakai idempotency key provider.
- **Prioritas dan fairness:** antrean prioritas (`interactive` untuk preview/script, `standard`, `bulk` untuk sinkron metrik); fair share per workspace supaya satu workspace tidak menghabiskan semua worker render (maksimum render bersamaan per paket: Starter 1, Pro 3, Studio 8).
- **Penjadwal berkala** (binary `scheduler`, leader election via Postgres advisory lock): post jatuh tempo (15 s), refresh token (15 m), pra-cek akun (1 j), sinkron metrik (1–6 j), polling inbox (5–15 m), reconciler job (1 m), retry webhook keluar, perpanjang watch Google Calendar, materialized view analytics (15 m), reset kredit bulanan, pembersihan file sementara (harian), digest email (harian/mingguan).

### 14.2 Kebijakan retry umum

| Jenis error | Contoh | Perlakuan |
| --- | --- | --- |
| Transient | timeout, 5xx, koneksi putus | Retry eksponensial + jitter (base 2 s, maks 5 menit, 5 kali) |
| Rate limit | 429 dengan `Retry-After` | Tunggu sesuai header, tidak menghitung sebagai gagal |
| Kuota habis | kuota harian YouTube, batas post IG | Tunda ke jendela kuota berikutnya, beri tahu pengguna |
| Auth | 401, token dicabut | Berhenti, status akun/integrasi diperbarui, notifikasi |
| Validasi/konten | format ditolak, melanggar kebijakan | Gagal permanen, pesan jelas + saran perbaikan |
| Bug internal | panic, invariant gagal | Gagal, masuk dead letter queue, alert on-call |

Automation "retry failed renders once" menambah satu retry otomatis untuk step render yang gagal transient. Dead letter queue punya halaman admin internal untuk replay.

### 14.3 Rate limit governor

Token bucket di Redis (skrip Lua atomik) pada beberapa level: per pengguna di API publik (misalnya 600 req/menit), per API key, per token MCP, per provider AI per kunci, per akun sosmed per platform, per aplikasi booq per platform (kuota global, misalnya YouTube unit harian). Governor menolak lebih awal dengan `429` + `Retry-After` di API, atau menunda job di worker. Header `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` dikembalikan di API publik.

### 14.4 Notifikasi

- Event → aturan notifikasi → saluran: in-app (lonceng, realtime), email (Postmark/SES), push web, Slack. Preferensi per pengguna per jenis (Settings → Notifications) dan jam tenang.
- Jenis: job selesai/gagal, butuh approval, post terbit/gagal, akun expired, komentar Needs a human, brand deal, kredit < 10%, tagihan gagal, undangan.
- Dedupe dan pengelompokan (misalnya 5 post terbit dalam 10 menit → satu notifikasi), digest harian opsional.

### 14.5 Observability

- **Log:** `tracing` JSON terstruktur dengan `trace_id`, `workspace_id`, `job_id`, tanpa token/PII (redaksi otomatis untuk field bertanda `Secret`).
- **Trace:** OpenTelemetry dari browser → API → NATS (propagasi header) → worker → provider. Satu job bisa dilacak end-to-end.
- **Metrik:** Prometheus: latensi API p50/p95/p99, error rate per endpoint, panjang antrean dan umur pesan tertua, durasi render per detik video, tingkat sukses publish per platform, biaya AI per jam, kredit terpakai, token refresh gagal.
- **SLO:** API 99,9% bulanan; publish tepat waktu (±2 menit) ≥ 99%; render 30 detik video selesai ≤ 10 menit p95 di luar waktu provider generatif.
- **Alert:** antrean publish tertahan > 2 menit, error rate platform > 10%, circuit breaker provider terbuka, DLQ bertambah, biaya AI melonjak > 2x baseline.
- **Error tracking:** Sentry untuk frontend dan backend; status page publik.

### 14.6 Anggaran dan biaya (internal, tanpa billing)

- **Tanpa pembayaran:** tidak ada Stripe, paket, invoice atau pajak. Tabel `plans`, `subscriptions`, `invoices` tidak dibuat.
- **Pencatatan biaya nyata:** setiap panggilan AI dan render mencatat biaya USD di `ai_calls` dan `usage_events` (token, detik video, karakter TTS, menit render). Harga per model dari `ai_models`.
- **Anggaran:** `budgets` per workspace (harian dan bulanan, USD) dan opsional per provider. Job dibuat dengan estimasi; jika estimasi melewati sisa anggaran, job ditolak dengan `budget.exceeded` atau menunggu konfirmasi (ambang bisa diatur).
- **Reserve → capture → release** tetap dipakai (lihat 8.10) supaya job paralel tidak menembus anggaran bersamaan. "Kredit" di UI cukup ditampilkan sebagai USD atau satuan internal.
- **Peringatan:** notifikasi saat pemakaian mencapai 50%, 80% dan 100% anggaran; auto-stop job generatif baru di 100%.
- **Halaman Usage** (pengganti Billing and plan): grafik biaya per provider, per workspace, per jenis tahap, biaya rata-rata per short, dan short termahal.
- **Kunci provider:** semua memakai kunci milik sendiri (setara BYOK di 10.3), disimpan di vault.

## 15. Urutan pembangunan, milestone dan pertanyaan terbuka

### 15.1 Urutan dari paling kecil ke paling besar

Setiap milestone menghasilkan sesuatu yang bisa dipakai, dan setiap lapisan bergantung pada lapisan sebelumnya.

| # | Milestone | Isi utama | Selesai jika |
| --- | --- | --- | --- |
| M0 | Fondasi | Monorepo Rust + Turborepo, CI, lingkungan lokal (docker compose: Postgres, Redis, NATS, MinIO), `booq-core`, config, telemetry, migrasi awal, package `ui`/`tokens`/`icons`, Storybook | `cargo xtask dev` + `pnpm dev` menjalankan app kosong dengan login dummy dan trace end-to-end |
| M1 | Auth dan workspace | Login magic link + Google, sesi, workspace, RLS, undangan, role, onboarding langkah 1 dan 3, shell (sidebar, switcher, palette) | Dua workspace terisolasi, test lintas tenant hijau |
| M2 | Pipeline dan script | Shorts CRUD, stage board, script editor + `text.chat` gateway (satu provider), brand voice, versi | Ide → script tersimpan dengan AI |
| M3 | Mesin job dan kredit | Jobs, job\_steps, outbox, NATS, reconciler, kredit reserve/capture/release, halaman Jobs + drawer step, realtime WS | Job palsu berjalan multi-step, gagal, retry, revisi, kredit akurat |
| M4 | Video v1 | Style Bible dan Character Bible per workspace (8A), voice-over (ElevenLabs) dengan suara tetap per karakter, storyboard dari aset + stok, render Remotion/FFmpeg 1080×1920, caption STT + burn-in EN/ID, preview player | Short 30 detik dari script sampai MP4 di bawah 10 menit |
| M5 | Connect dan publish v1 | Connector YouTube + TikTok + Instagram, vault token, refresh, composer, jadwal, scheduler, approval | Post terjadwal terbit tepat waktu tanpa ganda, termasuk saat worker mati |
| M6 | Kalender dan platform lain | Facebook, Threads, X, kalender drag-drop, best time, Google Calendar 2 arah | Enam platform dan sinkron kalender jalan |
| M7 | Inbox dan analytics | Ingest komentar, klasifikasi, balasan, metrik, dashboard, insight mingguan | Data 30 hari muncul setelah connect |
| M8 | Agent dan MCP | Agent chat dengan tools + kartu konfirmasi, booq MCP server (OAuth), MCP client, API publik + SDK TS/Rust | Claude Desktop bisa membuat short dan memulai job lewat MCP |
| M9 | Video generatif dan research | Kling/Veo/Runway, karakter 3D, Channel Research + ATM, asset library penuh | Shot generatif dengan fallback antar provider |
| M10 | Anggaran dan hardening | Anggaran USD dan halaman Usage, backup, monitoring, pengajuan audit app TikTok/YouTube bila perlu posting publik otomatis, dokumentasi internal | Dipakai harian untuk semua workspace internal |

Mulai dari M0–M5 sebagai versi pertama yang dipakai sendiri (satu jalur penuh ide → video → terbit), lalu M6–M10 bertahap.

### 15.2 Strategi pengujian

- Unit test per crate (state machine diuji dengan property test: transisi ilegal selalu ditolak).
- Integration test dengan testcontainers (Postgres, Redis, NATS, MinIO).
- Contract test connector sosmed dan provider AI memakai wiremock + rekaman respons; uji live harian ke akun sandbox.
- Chaos test publish: matikan worker di tiap fase, pastikan tidak ada posting ganda atau post hilang.
- Frontend: Vitest + Testing Library, Storybook interaction test, Playwright E2E untuk alur utama, visual regression.
- Golden set evaluasi prompt di CI.

### 15.3 Risiko utama

- **Persetujuan platform:** audit TikTok Content Posting, Meta App Review, verifikasi Google, kuota YouTube bisa memakan minggu sampai bulan. Mulai pengajuan sejak M2.
- **Biaya AI generatif** bisa melebihi harga kredit; pantau margin per job sejak awal.
- **Perubahan API platform** dan batasan yang berubah; semua angka di konfigurasi, connector diberi versi.
- **Hak cipta** musik, aset dan konten riset kompetitor; aturan lisensi dan ATM yang tegas.
- **Moderasi:** konten AI yang melanggar kebijakan platform bisa membuat akun pengguna dibatasi.

### 15.4 Pertanyaan terbuka

1. Apakah render memakai Remotion (perlu cek ketentuan lisensinya untuk pemakaian internal) atau pipeline FFmpeg murni + template sendiri?
2. Provider AI default untuk tiap purpose, terutama model gambar dan video yang paling kuat menjaga konsistensi karakter (lihat 8A.9).
3. Anggaran bulanan awal per workspace dan ambang konfirmasi job mahal.
4. Platform mana yang wajib di tahap awal (usulan: YouTube, TikTok, Instagram), dan apakah posting publik TikTok/YouTube cukup manual dulu sampai aplikasi diaudit?
5. Apakah DM (bukan hanya komentar) masuk inbox di versi pertama, mengingat izin DM Meta lebih ketat?
6. Lokasi server dan storage (VPS sendiri, cloud, atau mesin lokal dengan GPU untuk generasi gambar)?
7. Apakah perlu melatih LoRA per karakter (butuh GPU atau layanan training) atau cukup reference image + sprite sheet?
8. Gaya visual awal untuk tiap workspace yang direncanakan (misalnya pixel art untuk workspace hewan).

### 15.5 Rencana uji pertama: TikTok dulu (diputuskan 11 Des 2026)

Platform pertama yang diuji adalah TikTok. Detail API di bawah ditulis dari pengetahuan umum dan wajib dicek ke dokumentasi resmi TikTok for Developers sebelum coding.

**Disiapkan di sisi TikTok (oleh pemilik akun):**

1. Akun TikTok khusus uji (lebih aman memakai akun cadangan).
2. Akun developer di TikTok for Developers, lalu buat app: nama, ikon, kategori, deskripsi, URL Terms of Service dan Privacy Policy, platform Web dengan domain HTTPS.
3. Tambahkan produk **Login Kit** dan **Content Posting API**; minta scope `user.info.basic`, `video.upload` (kirim draft ke inbox TikTok) dan `video.publish` (Direct Post).
4. Daftarkan Redirect URI HTTPS untuk callback OAuth. Verifikasi domain hanya perlu jika memakai upload `PULL_FROM_URL`; upload `FILE_UPLOAD` tidak memerlukannya.
5. Pakai mode Sandbox dan tambahkan akun uji sebagai pengguna target.
6. Ajukan audit app nanti, setelah alur stabil, jika ingin Direct Post publik otomatis.

**Dua cara upload yang diuji:**

| Cara | Scope | Hasil sebelum audit | Kapan dipakai |
| --- | --- | --- | --- |
| Upload ke inbox (draft) | video.upload | Video masuk ke notifikasi inbox TikTok, pemilik akun menyunting caption dan menekan Post sendiri, sehingga bisa langsung publik | Jalur utama selama app belum diaudit |
| Direct Post | video.publish | Terposting otomatis tetapi hanya privat (SELF\_ONLY) | Menguji alur otomatis penuh, lalu dibuka publik setelah audit |

**Yang dibangun untuk uji (irisan tipis dari M0, M4 dan M5):**

1. OAuth 2.0 + PKCE ke TikTok, simpan token terenkripsi, refresh otomatis.
2. `creator_info/query` sebelum setiap post untuk membaca opsi privacy, batas durasi, dan status komentar/duet/stitch.
3. Upload `FILE_UPLOAD`: init → upload per chunk → poll status sampai selesai atau gagal, dengan log tiap fase di `post_attempts`.
4. Satu video uji 1080×1920, H.264, 15–30 detik: mula-mula file yang disiapkan manual, lalu hasil render booq dari satu workspace bergaya tetap.
5. Halaman sederhana: Connect TikTok, pilih video, isi caption, pilih cara upload, lihat status.

**Skenario uji:** upload sukses (draft dan Direct Post), file besar multi-chunk, token kedaluwarsa lalu refresh, akun dicabut, kena rate limit, worker mati di tengah upload (tidak boleh posting ganda), caption terlalu panjang, video melebihi batas durasi creator.

**Selesai jika:** 10 video berturut-turut terkirim tanpa campur tangan manual di sisi booq, tidak ada posting ganda, dan semua status tercatat benar. Setelah itu YouTube dan Instagram menyusul memakai antarmuka connector yang sama.
