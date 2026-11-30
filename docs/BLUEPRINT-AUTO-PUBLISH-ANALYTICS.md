# Blueprint Masa Depan — Multi-Channel Auto-Publish & Analytics Sync

> **Status:** **DITUNDA / ARSIP AKTIF** *(Keputusan 30 November 2026)*  
> **Syarat Aktivasi:** Baru mulai dibangun setelah minimal **1 channel/niche lolos Kill Gate** (14 Des / 25 Des) dan memiliki alur produksi yang terbukti bertumbuh.  
> **Prinsip Utama:** **100% Lokal** · **JSON Murni (Tanpa SQLite)** · **Niche-Agnostic** (bisa pasang-copot channel/niche baru kapan saja tanpa hardcode).

---

## 1. Masalah yang Diselesaikan
Saat ini publikasi video dan pengambilan analitik masih dilakukan manual satu per satu (buka beberapa halaman platform, copy-paste metadata, dan export CSV manual ke folder `reports/`). Ketika volume channel sudah terbukti berjalan stabil, sistem ini akan menyatukan:
1. **Unified Analytics:** Menarik metrik performa lintas channel (*views, impressions, CTR, AVD/retention, reach, engagement, subscribers*) ke satu penyimpanan lokal terstruktur agar tampil di dashboard Studio sekaligus langsung terbaca oleh AI agent.
2. **Approved Auto-Publish:** Upload video + metadata + thumbnail + jadwal tayang langsung dari modal **Publish Pack** setelah konten disetujui, memanfaatkan **Native Scheduling** server YouTube & Facebook (tetap tayang tepat waktu walau PC dimatikan).

---

## 2. Keputusan Arsitektur yang Sudah Dikunci

### A. Fondasi 100% Lokal + JSON Murni (Tanpa SQLite)
- Berjalan di dalam `studio/server.mjs` (Express lokal, port `4321`) + UI tab baru di `studio/web/`.
- **Tanpa SQLite / tanpa native C++ build** agar repo tetap 100% portabel saat di-clone di Windows lain.
- **Lokasi Penyimpanan Lokal (otomatis masuk `.gitignore`):** `.studio-data/`
  - `.studio-data/accounts.json` — daftar akun/channel terhubung + token OAuth terenkripsi/lokal (tidak pernah di-commit ke GitHub).
  - `.studio-data/publish-log.json` — riwayat & status antrean upload (`draft`, `scheduled`, `published`, `failed`) + `platform_video_id`.
  - `.studio-data/metrics/<account-id>.json` — snapshot metrik per video & tren harian.
  - `.studio-data/agent-digest.md` — ringkasan otomatis yang ringan agar AI agent bisa langsung membaca performa terbaru saat brainstorm episode.
- **Keamanan Tulis:** Menggunakan *atomic write* (tulis ke file `.tmp` lalu `fs.renameSync`) agar JSON tidak pernah korup.

### B. Desain 100% Niche-Agnostic (Plug & Play Channel Baru)
Skema `accounts.json` tidak di-hardcode ke nama channel tertentu (`reel-economy`, `daily-psychology`, `solo-builder`), melainkan mendukung tipe konektor generik:
- `youtube_api`: OAuth 2.0 Google Cloud (YouTube Data API v3 + YouTube Analytics API, simpan `refresh_token` per channel).
- `fb_page_api`: Meta Business App (Long-Lived Page Access Token: `pages_manage_posts`, `pages_show_list`, `read_insights`, `pages_read_engagement`).
- `fb_profile_assisted` / `tiktok_assisted`: Mode *assisted* untuk akun personal/platform tanpa API upload penuh — menyediakan tombol copy cepat + **Dropzone Import CSV** (mengimpor format CSV Meta/TikTok langsung ke `.studio-data/metrics/`).

---

## 3. Rencana Implementasi Bertahap (Saat Sudah Siap Diaktifkan)

### Fase 1 — Unified Analytics Hub (Paling Cepat & Bernilai Tinggi)
1. Buat modul `studio/lib/store.mjs` (JSON store + atomic write) & UI Settings koneksi OAuth YouTube.
2. Integrasikan **YouTube Analytics API** untuk tarik data otomatis saat Studio dibuka atau lewat tombol **Sync Sekarang**.
3. Buat parser **Drop CSV** di UI Studio untuk laporan Meta/FB & TikTok (memakai format CSV yang sudah teruji di `reports/2026-11/`).
4. Tambahkan tab **Analytics Hub** di Web App + generator otomatis `.studio-data/agent-digest.md`.

### Fase 2 — Approved Auto-Publish (Native Scheduling)
1. Tambahkan tombol **Upload & Jadwalkan** di `PublishPackPanel.jsx` (memakai tanggal & jam dari grid 3 kolom yang sudah ada).
2. Implementasi uploader YouTube Data API v3 (`publishAt` + upload thumbnail + simpan `platform_video_id`).
   - *Catatan Google Cloud:* Untuk upload langsung berstatus `public`/`scheduled public` via API, Google mewajibkan proses **YouTube API Compliance Audit / Verification** (tanpa audit, upload via API dikunci `private` dan perlu 1 klik ubah visibilitas di YT Studio).
3. Implementasi uploader Facebook Page Reels/Video Graph API (`/{page-id}/video_reels` + `scheduled_publish_time`) — hanya untuk channel yang sudah memakai **Facebook Page**.
