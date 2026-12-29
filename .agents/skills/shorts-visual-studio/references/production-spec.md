# Production Technical Spec — PRO-Shorts-Studio (`v0.6.22`)

> Angka, path, token, kalibrasi audio/timing, template funnel/Notion HP, dan perintah CLI. Aturan alur ada di `SKILL.md`.
> Penanda: ✅ sudah berjalan, 🛠 rencana (belum ada di `render.mjs`), *(sementara)* = angka awal yang harus diverifikasi dengan overlay/uji.

## 1. Path Toolchain Lokal ✅ (terpusat di `config.json`)
* **Studio Root:** `D:\PROYEK\PRO-Shorts-Studio\`
* **Config Terpusat:** `...\config.json` (dibaca otomatis via `engine\config.mjs` dan `engine\align.py`)
* **Renderer:** `...\render.mjs` (Node.js v24, CDP WebSocket + Headless Chrome + FFmpeg `image2pipe`, CapCut-safe H.264/BT.709/silent-AAC + `--guides`)
* **Shared Library Scene:** `...\scenes\_lib\` (`tokens.css`, `components.css`, `engine.js` v2, `charts.js`, `dummy-data.js`)
* **Bank SFX Mikro & Kalibrasi Kit:** `...\sfx\` (`sfx/office-kit/` terkalibrasi `-15..-19 dB` + `sfx/_sfx-peaks.json` ✅; legacy: 18 SFX bawaan via `engine\gen-sfx.py`), extensible: drop `.wav`/`.mp3` baru langsung terbaca Studio
* **Scenes:** `...\scenes\`
* **Output:** `...\channels\<channel>\<slug>\output\`
* **Preview keyframe:** `...\channels\<channel>\<slug>\previews\`
* **File Latihan Solo Builder (Lokal & Auto-Sync GDrive):** `...\channels\solo-builder\_shared-files\` → **`G:\My Drive\File Latihan Admin - Dhana\`** (`config.json` → `paths.soloBuilderSharedDriveDir`) ✅
* **Backup Output Final & Thumbnail (Auto-Sync GDrive):** setiap hasil `finish.mjs` (`_Final_9x16.mp4` / `_Final_WithBGM_9x16.mp4`), `thumbnail.mjs` (`thumbnail_9x16.png`), dan `publish-pack.md` otomatis disalin via `engine\export-sync.mjs` ke **`G:\My Drive\PRO-Shorts-Studio-Exports\<channel>\<slug>\`** (`config.json` → `paths.finalExportsDriveDir`) ✅ agar selalu siap diambil & di-upload manual dari HP/device lain. Jalankan `node engine\export-sync.mjs --all` kapan saja untuk backup penuh seluruh episode yang sudah ada.
* **Chrome:** `C:\Program Files\Google\Chrome\Application\chrome.exe`
* **FFmpeg:** `...\tools\ffmpeg.exe` ✅ *(mandiri di dalam folder studio via `config.json`)*
* **Finishing & Alignment:** `...\engine\align.py` (`models\faster-whisper-base` + `--trim-silence` + `--keep-punct`), `...\engine\finish.mjs` (SFX auto-mix, `-14 LUFS` loudnorm, BGM auto-ducking, B-Roll crossfade & zoom/offsetY framing, Caption Pill), `...\engine\thumbnail.mjs`, `...\tools\gen-short-vo.mjs`.
* **Stok B-Roll CTA Akhir & CTA Reuse:** `...\channels\solo-builder\_broll\cta-rotation.json` (9 klip CTA terkurasi dengan kalibrasi `offsetY` agar wajah berada di zona `y 640–1280`) + panduan framing HP `...\channels\solo-builder\_broll\HP-Framing-Guide-9x16.png` + aset CTA reuse bersama di `...\channels\solo-builder\_brand\cta-reuse-opsi1.txt`, `cta-reuse-opsi1.mp3` (`3,53s`), `cta-reuse-opsi1.words.json`, dan `cta-reuse-opsi1-overlay.png` (`tools/render-cta-overlay.mjs`) + opsional kartu topik `assets\bonus-card-overlay.png` (`project.json → overlays`).
* **Cover Terpadu (Cover Produk Lynk.id = Cover Reels FB):** `...\channels\solo-builder\_brand\video-<NN>-product-cover.png` (`1080×1920`, seluruh isi penting di kotak tengah `1080×1080` dengan margin X `96 px` — juga disalin menjadi `thumbnail_9x16.png` untuk sinkronisasi `export-sync.mjs`).
* **Penamaan Folder Episode:** `...\channels\solo-builder\video-<NN>-<slug>\` dan file latihan `...\channels\solo-builder\_shared-files\video-<NN>_<Nama_File>.<ext>`.

## 2. Canvas & Zona (`1080 × 1920`, 9:16) — Standar 2-Layer (`v0.6.5`)

| Zona | Koordinat | Fungsi |
| :--- | :--- | :--- |
| **Layer 1 — Full-Bleed Data** | `0–1080 × 0–1920` | Latar aplikasi Office, kertas Word, grid tabel Excel, dan area scroll data **boleh full-bleed** melewati garis guide Reel |
| **Layer 2 — Strict Safe Zone** | `y 250 – 1660`, `x 70 – 930` | **WAJIB** untuk Hook, Caption, Banner Instruksi (`#office-banner-layer` di `top: 1415px`), Dialog Popup, Highlight/Zoom Target, Row Counter (`x 72, y 274`), dan Hasil Akhir *(dikalibrasi dari tangkapan layar aplikasi FB Reels HP nyata — profil & caption FB baru mulai di `y ~1680`)* |
| **Camera Focus Center (`targetX`)** | `targetX = 490`, `targetY = 820` | Pusat zoom `OfficeDirector.addClickZoomHold` (digeser 50px ke kiri dari 540 agar tidak tertabrak tombol Like/Komen/Share di kolom kanan `x > 930`) |
* **Zoom-Hold Anti-Drop (Detik 3–6)** | Klik kritis: `scale 1.85–2.0`, hold `0.9–1.0s`; Sekunder: `1.55`, hold `0.5–0.6s` | Mencegah penonton kabur akibat menu kekecilan/kursor terlalu cepat; ring klik kuning `0.72–0.78s`; gerak kursor singkat `0.25–0.35s` |
| **Office UI Library (`scenes/_lib/office/`)** | Excel `#107C41`, Word `#185ABD`, PPT `#C43E1C`, PDF `#DC2626`; kursor Cross `╋` ↔ Panah `↖`; `OfficeDirector.scrollShowcase` + `generateRows` + `setRowCounter` | Menu bertingkat asli (`office-menus.js`: Dropdown Level 1 + Flyout Level 2 + Dialog Popup) & kejujuran data |
| Top bar | `y 0 – 250` | dibiarkan tenang (top bar platform / hook overlay) |
| Bottom bar | `y 1660 – 1920` | area profil & deskripsi/caption platform FB Reels nyata (hanya untuk full-bleed data/status bar) |
| **Kolom kanan** | di bawah `y ≈ 1000`, batasi elemen penting ke `x ≤ 930` | tombol like/komentar/share/save platform FB Reels |
| Face PiP (Mode E) | `x 680–1010, y 1220–1640` (atau sudut pilihan) | bebas dari teks/angka penting |

### Pita posisi caption 🛠 *(sementara)*
Semua pita berada di dalam safe zone. Angka final ditentukan lewat preview dengan overlay.

| Posisi | Perkiraan `y` | Status |
| :--- | :--- | :--- |
| `top` | 260 – 420 | wajib |
| `upper-mid` | 560 – 720 | opsional |
| `lower-mid` | 1080 – 1240 | opsional |
| `bottom` | 1360 – 1510 | wajib |

Caption menimpa hero zone, jadi gunakan opacity/latar semi-transparan yang dapat diatur.

## 3. Token Identitas Visual

### 3.1 Token PRO-System (Arsip Dark Mode)
Turunan `UI Polish Design System v2.0`. Dipakai hanya untuk arsip seri PRO-System (lihat `series-pro-system.md`).

| Modul | Aksen utama | Glow / Border | Surface gelap |
| :--- | :--- | :--- | :--- |
| AdminPRO | Cobalt `#2563EB` / `#3B82F6` | `rgba(59,130,246,0.28)` | `#0d1117` / `#161b22` / `#1c2230` |
| RekapPRO | Emerald `#1B8A4C` / `#22C55E` | `rgba(34,197,94,0.28)` | sama |
| PantauPRO | Amber `#D4620A` / `#F59E0B` (+ WA Green `#25D366` untuk UI chat) | `rgba(245,158,11,0.28)` | sama |

### 3.2 Token Tutorial Admin `v0.6` — 4 Set Visual Kerja Nyata (Light Mode — Default Aktif)
Digunakan mulai `video-41` untuk menghilangkan *banner blindness* dari template dark-mode berulang:

| Set Visual | Latar Canvas | Surface Kartu / UI | Aksen Utama | Teks Utama / Sekunder | Elemen Khas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Set A — Excel / Sheets** | `#F1F5F9` → `#E2E8F0` | `#FFFFFF`, grid `#CBD5E1` | Excel Green `#107C41` / `#16A34A` | `#0F172A` / `#475569` | Header kolom `A B C`, formula bar, tombol keyboard 3D (`#1E293B` + keycap putih) |
| **Set B — Chat AI Admin** | `#F8FAFC` → `#EEF2FF` | `#FFFFFF`, border `#E2E8F0` | Indigo `#4F46E5` / Sparkle `#2563EB` | `#0F172A` / `#475569` | Bubble user + kotak Prompt besar (font ≥ 34px), kartu tabel hasil siap copy |
| **Set C — WhatsApp Terang** | `#E5DDD5` (pola halus WA) | Bubble masuk `#FFFFFF`, keluar `#DCF8C6` | WA Teal `#075E54` / `#128C7E` | `#111B21` / `#667781` | Header grup WA, jam centang biru, transisi langsung ke tabel rekap putih |
| **Set D — Kertas & Stabilo** | `#F5F0E6` (tekstur meja/kertas) | Kertas nota `#FFFDF8`, garis `#E7E0D2` | Stabilo Kuning `#FDE047` (`rgba(253,224,71,0.75)`), Tinta `#1E293B` | `#1C1917` / `#57534E` | Coretan stabilo animasi (`clip-path`), stempel merah `#DC2626` miring (`-8deg`) |

* **Status Universal (Light Mode):** Error/Stop Manual `#DC2626` (bg `#FEE2E2`) | Sukses/Beres `#16A34A` (bg `#DCFCE7`) | Highlight/Stabilo `#FDE047`
* **Kontras Caption Wajib (Light Mode):** Karena latar terang, gunakan **`capBox: true`** (Caption Pill latar gelap `rgba(15,23,42,0.88)` + teks putih/kuning) di Web App Studio, atau letakkan pita kontras halus pada zona bawah `y 1360–1510`.
* **Tipografi:** `Inter` / `Be Vietnam Pro` (fallback `Segoe UI`) untuk UI; `JetBrains Mono` (fallback `Consolas`) untuk rumus Excel, shortcut, angka, dan prompt kode, dengan `font-variant-numeric: tabular-nums`.

## 3.5 Standar Data Dummy (`PT. ONE PIECE INDONESIA`) ✅
Seluruh visual UI, tabel, invoice, chat bot, log, dan contoh dokumen **wajib 100% data dummy** yang merujuk pada entitas fiktif **`PT. ONE PIECE INDONESIA`** (nantinya disentralisasi di `scenes/_lib/dummy-data.js` 🛠). Dilarang mencampur dengan nama perusahaan, pelanggan, staff, area, atau barang internal asli.

| Kategori | Contoh Data Dummy Resmi |
| :--- | :--- |
| **Perusahaan** | `PT. ONE PIECE INDONESIA` |
| **Kode & Nama Area** | `EBL` (East Blue), `GRL` (Grand Line), `ALB` (Alabasta), `WNO` (Wano), `W7N` (Water Seven) |
| **Pelanggan (Customer)** | `CV. Grand Line Jaya`, `UD. Alabasta Makmur`, `PT. Wano Sejahtera`, `Toko Water Seven`, `CV. Dressrosa Sentosa`, `PT. Egghead Teknologi` |
| **Staff & Role** | `Monkey D. Luffy` (Area Manager), `Nami` (Keuangan), `Roronoa Zoro` (Sales), `Vinsmoke Sanji` (Sales), `Usopp` (Operator), `Nico Robin` (Admin Analitik), `Franky` (Server/IT) |
| **Barang / Produk** | `Gomu Agro Plus 1L`, `Mera Nutrisi Max 500ml`, `Haki Booster Granular 25kg`, `Sunny Grow Konsentrat`, `Log Pose Module`, `Thousand Sunny Kit` |
| **Format Dokumen** | SO: `048/XI/26/EBL`, `049/XI/26/GRL` • Invoice: `INV-048`, `INV-049` • Faktur Pajak: `FP_010-26-8812.pdf` |

## 4. Aturan Animasi Deterministik
✅ Aturan berjalan:
* Setiap scene wajib mengekspos `window.renderFrame(t)`, `t` = detik (float) dari `0.0` sampai `duration`.
* Dilarang CSS `@keyframes` dan `requestAnimationFrame` untuk gerak yang direkam. Semua transform, counter, clip-path, stroke SVG, koordinat kursor, opacity dihitung dari `t`.
* Koordinat klik kursor diverifikasi visual di preview agar tepat di tengah target.

🛠 Tambahan yang diusulkan:
* Larang `Math.random()` dan `Date.now()`; pakai PRNG ber-seed.
* Tanam font lewat `@font-face` lokal dan tunggu `document.fonts.ready` sebelum frame pertama.
* Orb aurora periodik agar akhir video nyambung ke awal (loop-friendly).
* **Beat sebagai data** di tiap scene: `[{id, start, end}]`. Dari situ timing guide dan waktu preview dibuat otomatis.
* Scene mengekspos `window.__targets = {nama: rect}`; renderer memeriksa kursor saat klik berada di dalam target (toleransi sekitar 6px).

## 5. Encoding & Audio
* **Video (standar CapCut-safe & kompatibel semua HP):**
  * Codec: H.264 Main Level 4.1 (`-c:v libx264 -profile:v main -level:v 4.1`), `30 fps`, `1080×1920`, `yuv420p`.
  * Warna & rasio eksplisit: `-vf "setsar=1,scale=1080:1920:out_color_matrix=bt709:out_range=tv"` + `-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv`.
  * Keyframe rapat & streaming-ready: `-g 30 -keyint_min 30 -sc_threshold 0 -bf 2 -movflags +faststart`.
  * Output **Clean** sudah otomatis menyertakan track audio AAC senyap (`anullsrc`, `44100 Hz`, stereo, `128k`) langsung di `render.mjs` ✅ agar editor seperti CapCut tidak menganggap file tanpa audio sebagai media rusak.
* 🛠 Anti-banding pada gradient gelap: tambahkan grain/dither halus yang deterministik; uji `-crf 16–18`.
* **Audio final & Kalibrasi Pasca-`loudnorm` (`v0.6.8` ✅):**
  * VO ElevenLabs (`Mahaputra`) sebagai jalur utama (`AAC-LC`, `44100 Hz`, stereo, `192k`, `loudnorm -14 LUFS`), speed default `--speed 1.04` via `tools/gen-short-vo.mjs`.
  * **Palet SFX Terkalibrasi (`sfx/office-kit/` + `sfx/_sfx-peaks.json`):** `mouse-click_1..3`, `key-tap_1..3`, `wrong-alert` (utama untuk momen *"STOP / JANGAN / SALAH"* bersama overlay silang `#wn-stop-overlay`), `error-slam_1..2` (cadangan benturan hook), `menu-open_1..2`, `card-pop_1..2`, `correct-ding` & `success-chime` (Benar / hasil berhasil), `broll-whoosh_1..2`, `delete-snip`. Wajib rotasi take `_1/_2/_3` (Zero-Consecutive-Repeat) dan kompensasi `sfx.time = targetSec - syncOffsetSec`.
  * **Volume Terkalibrasi `project.json`:** **`bgmVol: 0.08–0.10` (`8%–10%`, `bgmDuck: true`)** (atau **`NoBGM`** bila memakai Audio Trending FB `6–10%`, plus opsi cadangan `WithBGM` `minimal tech.MP3`); **`sfxCues[].vol: 0.18–0.26`** (klik/ketik/menu/pop `0.18–0.22`, hook `error-slam`/hero chime maks `0.24–0.26`). Jangan pakai nilai lama `0.55–0.80` karena file `office-kit/` sudah `-15..-19 dB` dan akan dipadatkan `loudnorm -14 LUFS`.
  * **Project Thumbnail Auto-Fill:** `project.json → thumbnail` diisi otomatis (`line1` banner kuning, `line2` putih besar, `line3` banner merah, `badge` mis. `TRIK WORD`, dan `frameTime` detik frame konflik terbaik).
  * *(Catatan awal 🛠: fade out akhir 1,5–2 detik bila memakai track panjang; lisensi track tanggung jawab user.)*

## 5.5 Standar Durasi, Formula Word, Funnel & Publish Pack (`v0.6.12`) ✅

### Durasi & Struktur Segmen
* **Durasi & Pace VO Target:** **`30–32 detik`** (maks keras **`32 detik`**; video `≥ 35s` seperti `V64/V65` terbukti menjatuhkan retensi & completion hingga `2,08%`, sedangkan `27–28s` terlalu terburu-buru). Kecepatan bicara murni VO (`speech_wps` di `tools/gen-short-vo.mjs`) wajib **`≥ 3,25` kata/detik** (benchmark `V49 = 3,42` kata/dtk); jika di bawah `3,25`, percepat tempo MP3 (`ffmpeg atempo`) dan re-align `words.json` sebelum menyusun scene. Panjang naskah Body GATE 1 ideal (tanpa kalimat CTA karena memakai `cta-reuse-opsi1.mp3`): **`~62–70` kata (`380–440` karakter)** mencakup Hook, Solusi, dan Live Proof (`~25–27 detik`), ditambah CTA reuse (`~3 detik`) agar total tetap **`30–32 detik`**.
* **Hook & Agitasi Konflik (`0.00–4.60s`):** buka frame `0.00` dengan objek masalah **di-zoom ketat** (dilarang menampilkan 2 halaman mini berjauhan ala `V69` atau ruang kertas putih kosong `>50%` ala `V68` pada `0.00–2.00s`) + teks konflik/pertanyaan besar **`hookSize: 70–76`** (default terkunci `72` di `_channel-defaults.json`; tombol Simpan Studio tidak menimpa default channel; dilarang `"hook": ""`, ukuran `< 64px`, atau judul label datar) + gerak konflik/bubar nyata disertai **minimal `2–3 SFX` pada rentang `0.15–1.90s`** (mis. `mouse-click`/`key-tap` + `error-slam`/`wrong-alert` sebelum `2.00s`, **bukan** senyap hingga `2.4s`). Tuntaskan narasi **agitasi konsekuensi + 1 kalimat pemutus pendek** (*"bubar semua! Stop pakai spasi!"* / *"langsung bubar! Stop atur manual!"*) tanpa kalimat teori penjelas di `0–2s` (*"Itu karena..."*) agar tidak terjadi drop `>35%` pada detik `1–2`.
* **Klik Solusi Pertama (Zona Emas Pemenang `V47/V49`):** terjadi pada rentang **`4,8–5,8 detik`** (batas toleransi keras **`4,5–6,5 detik`**; dilarang terlalu cepat `< 3,5s` seperti `V54/V55` yang memutus agitasi hook, maupun terlalu lambat `> 7,0s` seperti `V53`).
* **Struktur Isi & Klaster Topik (`v0.6.12`):** prioritaskan klaster **Dokumen / Surat / Laporan Resmi (`3–4 langkah` berurutan)** dengan kontras visual "berantakan → rapi total" + hadiah **Template siap pakai** (`.docx`); hindari topik *utility* 1-klik kecil yang selesai terlalu cepat.
* **Live Proof (detik `20–26` dalam video `30–32 detik`):** tunjukkan bukti hidup (*ketik ulang / edit teks*) hasil tetap rapi sebelum CTA.
* **CTA Akhir Reuse + Rotate B-Roll (`3–4 detik` terakhir, wajib `< 5 detik` tanpa menambah total durasi):** sambungkan audio tetap **`channels/solo-builder/_brand/cta-reuse-opsi1.mp3`** (*"Komen MAU buat file gratisnya, atau cek Berlangganan buat semua arsip!"*, `11` kata, `~3 detik` — tidak perlu generate ulang VO untuk CTA), rotasikan klip wajah Dhana dari `_broll/clips/` (`replaces`, `0%` B-Roll di `0–3s`), dan tampilkan overlay mid-layar **`cta-reuse-opsi1-overlay.png`** (`x 72–920, y 1326–1485`, bebas dari wajah atas maupun caption `bottom` di `y 1580`) — opsional dipadukan `assets/bonus-card-overlay.png` di area atas (`y 220–620`).

### Porsi Mingguan & Prime Time (`v0.6.15` — Terkunci dari Audit 30 Hari `21 Nov–20 Des 2026`)
* **100% Microsoft Word (`7×/mgg` selama fase Word Momentum menuju 5K followers; Excel/PPT `0%` ditahan; `Solo Builder` insidental).**
  * **🔥 Prime Time Inti (`Jumat & Sabtu, 19:00 WIB`):** Slot utama wajib untuk **2 episode terbaik mingguan** yang lolos penuh **4 Filter "Formula 150K+"**: (1) Dosa Kolektif Dokumen/Surat Resmi, (2) Visual Kontras "Sulap" (bubar → rapi total), (3) `3–4` Langkah Jelas + Live Proof (bukan 1-klik sepele & bukan langkah skripsi), (4) Hadiah Instan **Template `.docx` siap pakai** + CTA pendek `"MAU"`/`"CEK"`.
  * **⚡ Pre-Prime / Launching Pad (`Kamis, 19:00 WIB`):** Slot pembuka akhir pekan (median tertinggi #2 di `v0.6`); isi dengan episode dokumen/surat resmi kuat.
  * **📌 Weekday Inti (`Senin & Selasa, 19:00 WIB`):** Masalah dokumen/surat/formulir Word harian (`31–32 detik`, `3–4 langkah`, hadiah Template `.docx` siap pakai) untuk membangun momentum awal minggu.
  * **🧪 Non-Prime / Low-Traffic (`Rabu & Minggu, 19:00 WIB`):** Hari Minggu **bukan** Prime Time (terendah di 30 hari terakhir: median `303` views / AVD `4,73s` di `v0.6`); Rabu juga lembah tengah minggu (median `1.626`). **DILARANG** membuang kartu As / topik terbaik ke Rabu atau Minggu — isi hanya dengan topik Word ringan atau eksperimen aman yang tetap 100% mematuhi standar `v0.6.15` demi menjaga *streak* 1×/hari.

### Heading Baku `publish-pack.md` (Dibaca `PublishPackPanel.jsx`)
* `## Jadwal Publish` → `Target Tayang: ...`
* `## Paket Lynk.id (Siap Copy-Paste)` → `- **Link Produk Lynk.id Final:**`, `- **Link Direct Download GDrive:**`, `- **Cover Produk (\`1080×1080\`):**`, `- **Judul Produk:**`, `- **Deskripsi Produk:**` *(placeholder sebelum GATE 3: `[MENUNGGU LINK SHARE GDRIVE]` & `[MENUNGGU LINK LYNK.ID]`)*
* `## Facebook Reels` → `### Caption Facebook Reels` *(teks langsung tanpa blok ` ```txt `)*
* `## Pinned Comment (FB Reels — Tanpa Link)`
* `## Balasan Publik Komentar (FB Reels — Tanpa Link)`
* `## Pesan DM (Berisi Link Lynk.id — Kirim ke DM Penonton)`

### Funnel Komentar → DM, Subscriptions, Hashtag & Auto-Push Notion HP
* **Caption FB Reels (3 Paragraf Pendek — tanpa membocorkan langkah rumus & tanpa menyebut nominal biaya langganan):**
  1. Baris 1: Hook Pain-Point / Hasil Nyata di feed FB (jangan buka dengan *"Ketik MAU..."*).
  2. Baris 2: CTA komen kata kunci pendek 3–4 huruf — **`"MAU"`** atau **`"CEK"`** (opsi `"FILE"`/`"GAS"`; hindari kata panjang `"TEMPLATE"`/`"LATIHAN"`).
  3. Baris 3: CTA Follow + 1 kalimat halus ajakan **Berlangganan di profil** (akses semua arsip template & diskusi alur/sistem kantor — **tanpa menampilkan nominal biaya**) + 5 hashtag pemenang Word: **`#word #belajarword #tipsword #adminkantor #kerjaadmin`** (jangan ganti `#adminkantor #kerjaadmin` ke `#microsoftword #trikword`).
* **Pinned Comment (FB Reels — Tanpa Link & Auto-Pinned Subscriptions):**
  Karena **FB Subscriptions Auto-Pinned Comment** (`≤ 190 karakter`) sudah menggabungkan ajakan komen `"MAU"` + ajakan Berlangganan dan otomatis ter-pin di setiap Reels baru, kamu **tidak perlu copy-paste manual Pinned Comment di setiap postingan**. Heading `## Pinned Comment (FB Reels — Tanpa Link)` tetap dipertahankan di `publish-pack.md` hanya sebagai **cadangan/kompatibilitas parser `PublishPackPanel.jsx`** bila suatu saat auto-pin FB tidak muncul.
* **Balasan Publik Komentar (Tanpa Link):**
  `"Sudah saya kirim lewat DM ya kak! 🙌 Kalau belum muncul di inbox utama, coba cek folder Permintaan Pesan (Message Requests) ya 😊"`
* **Template Pesan DM (Judul Wajib di Baris 1 — tanpa menyebut nominal biaya langganan):**
  ```text
  📄 <Judul Singkat File / Video, mis. Template Word — Tanda Tangan Rapi (V47)>

  Halo kak! 👋 Ini ya link file-nya:

  <LINK_LYNK_ID>

  File ini 100% gratis kak, cukup isi angka 0 di kolom harga lalu klik lanjut — kalau diminta isi email, boleh diisi bebas/asal saja ya kak (misal: aku@ganteng.com), link download tetap langsung kebuka kok! 😊

  PS: Kalau mau praktis langsung akses semua kumpulan template & file kerja kantor sekaligus (plus tanya jawab seputar alur kerja & sistem kantor), boleh cek tombol Berlangganan di profil ya 🙌

  Semoga makin bantu kerjaan di PC kantor ya kak! 🙌
  ```
* **Auto-Push Notion HP:** upload Cover Terpadu via `notion-create-file-upload` + tambahkan 1 kartu toggle 1-tap Copy paling atas di halaman Notion HP **`4295466f-b5d4-8177-9416-e96f710fc994`** (`https://app.notion.com/p/4295466fb5d481779416e96f710fc994`).
* **Auto-Sync GDrive → Lynk.id:** simpan file di `_shared-files/` → otomatis tersalin ke `G:\My Drive\File Latihan Admin - Dhana\` (folder `Restricted`, share per-file `Anyone with the link = Viewer`) → konversi Direct Link di tab `Publish Pack` Studio → Duplicate blok produk di `lynk.id/dhana_mulya`.

## 5.6 Spesifikasi Cover Terpadu (Produk Brand = Cover Reels FB, `v0.6.19`) ✅

* **Pembuatan Utama via Subagent `image-generator` (Nano Banana):** Gunakan `invoke_subagent` (`TypeName: "image-generator"`) dengan gaya visual seri Word biru cerah ber-glow, kartu dokumen miring 3D berbayang lembut, panah kuning melengkung, dan pill mengkilap (acuan gaya `V51`/`V52`), dengan instruksi tegas memberi ruang margin kiri-kanan bersih `~9%` langsung dari gambarnya, lalu konversi lurus ke PNG `1080×1920` (`scale=1080:1920:flags=lanczos` tanpa efek blur tepi) di `_brand/video-<NN>-product-cover.png` (dan salin ke `thumbnail_9x16.png`). Gunakan HTML `tools/html-shot.mjs` bergaya sama hanya sebagai fallback bila `image-generator` gagal/server `503`.
* **Kanvas & Margin Aman:** Kanvas total **`1080×1920`** (`9:16`), dengan seluruh isi penting dikunci di kotak tengah **`1080×1080`** (`y = 420–1500`; area atas `0–420` dan bawah `1500–1920` hanya latar biru gradien bersih tanpa teks penting). Margin kiri-kanan kotak tengah wajib **`96 px`** (`~9%`, lebar konten aktif **`888 px`**) agar tidak terpotong di preview FB Reels maupun crop `1:1` Lynk.id. Sisa **`40 px`** vertikal di dalam kotak `1080×1080` menjadi margin atas dan bawah (`20 px + 20 px`).
* **Identitas Seri Terkunci:** Warna biru Word cerah/navy, kuning, hijau, merah, font, tata letak 5 blok, dan posisi brand wajib selalu sama antar-episode (yang berganti per topik hanya isinya) agar dikenali sebagai satu seri.

### Kerangka Tetap (Di Dalam Kotak Tengah `1080×1080` — `1040 px` Konten + `40 px` Margin Atas/Bawah)

| Urutan | Blok | Tinggi | Isi |
| :---: | :--- | :---: | :--- |
| **1** | **Label** | `100 px` | `GRATIS • FILE LATIHAN` |
| **2** | **Judul** | `250 px` | Masalah (besar, memicu *"ini yang sering saya alami"*) dan solusi (kotak kuning) |
| **3** | **Visual** | `520 px` | Satu gambar utama (pilih pola sesuai jenis topik di bawah) |
| **4** | **Penutup** | `110 px` | Apa yang didapat |
| **5** | **Brand** | `60 px` | `Dhana • Tips Praktis Microsoft Word` |

### Pola Visual Sesuai Jenis Topik (Blok 3 — `520 px`)

| Jenis Topik | Pola Visual | Contoh |
| :--- | :--- | :--- |
| **Memperbaiki masalah** | `Sebelum ❌ → Sesudah ✅` | Tabel terpotong |
| **Urutan proses** | `3 langkah bernomor` | Membuat daftar isi |
| **Shortcut** | `Tombol keyboard besar → hasil` | `Ctrl + Shift + V` |
| **Fitur otomatis** | `Input → hasil jadi` | Mail Merge |

### Aturan Teks Cover Terpadu
* Masalah maksimal **`3 kata`**, solusi maksimal **`6 kata`**.
* Label di dalam visual maksimal **`2 kata`**.
* Satu pesan tidak ditulis dua kali.
* Tidak ada teks penting di bawah **`32 px`**.

## 6. Perintah CLI

### ✅ Generate VO Body, Gabung CTA Reuse & Forced Alignment (`tools/gen-short-vo.mjs`)
```powershell
node "d:\PROYEK\PRO-Shorts-Studio\tools\gen-short-vo.mjs" `
  --ep "d:\PROYEK\PRO-Shorts-Studio\channels\solo-builder\video-<NN>-<slug>" `
  --speed 1.04 --run
```
> Jika `script.txt` belum berisi kalimat CTA, `gen-short-vo.mjs` otomatis menyambungkan `cta-reuse-opsi1.mp3`, menggabungkan `words.json`, merotasi B-Roll dari `_broll/clips/`, dan menyisipkan `cta-reuse-opsi1-overlay.png` (pakai `--no-reuse-cta` untuk menonaktifkan). Untuk membangun ulang audio CTA reuse saja (atau `--trim-only --run` bila MP3 CTA dibuat manual):
```powershell
node "d:\PROYEK\PRO-Shorts-Studio\tools\gen-short-vo.mjs" `
  --build-cta "d:\PROYEK\PRO-Shorts-Studio\channels\solo-builder\_brand\cta-reuse-opsi1.txt" --trim-only --run
```
> Untuk VO episode manual (taruh MP3 di `assets/`), jalankan `--ep ... --trim-only --run` (mengaktifkan `--keep-punct` otomatis untuk `solo-builder`).

### ✅ Preview keyframe (dengan opsi `--guides` overlay safe zone & kolom kanan)
```powershell
node "d:\PROYEK\PRO-Shorts-Studio\render.mjs" `
  --scene "d:\PROYEK\PRO-Shorts-Studio\scenes\<scene>.html" `
  --preview `
  --guides `
  --preview-times 1.0,4.5,9.0,14.5,20.0
```

### ✅ Render MP4 penuh (default 30 fps)
```powershell
node "d:\PROYEK\PRO-Shorts-Studio\render.mjs" `
  --scene "d:\PROYEK\PRO-Shorts-Studio\scenes\<scene>.html" `
  --fps 30 `
  --duration <detik sesuai VO> `
  --out "d:\PROYEK\PRO-Shorts-Studio\output\<Nama>_Clean_9x16.mp4"
```

### ✅ Verifikasi stream
```powershell
& "<ffmpeg.exe>" -i "<file.mp4>" 2>&1 | Select-String "Duration|Stream"
```

### 🛠 Rencana flag / perintah (belum ada)
* `--guides`: overlay safe zone, hero zone, dan kolom kanan di PNG preview.
* `--beats <file>` dan `--words <words.json>`: beat dan caption dari data.
* `--caption-pos top|bottom|upper-mid|lower-mid`, `--caption-opacity <0-100>`.
* `--audio <vo>` `--backsound <file|none>`: mix dan fade out, menghasilkan versi final.
* Wrapper: `npm run preview -- <nama>` dan `npm run render -- <nama>`.

## 7. Catatan Perubahan
* **v0.2 (2026-11-20):** safe zone dan hero zone distandarkan (margin 70px, kolom kanan); ditambah standar data dummy `PT. ONE PIECE INDONESIA` (§3.5), standar encode CapCut-safe (§5), pita caption, daftar flag rencana; penanda ✅/🛠.
* **v0.3 (2026-12-01):** ditambahkan §3.2 **Token Tutorial Admin `v0.6` — 4 Set Visual Kerja Nyata (Light Mode)** (Excel, AI Chat, WA Terang, Kertas & Stabilo) serta aturan wajib kontras Caption Pill di latar terang.
* **v0.4 (2026-12-05):** pemisahan resmi **2-Layer Layout** (§2 Full-Bleed Data vs Strict Safe Zone `x 70–930, y 250–1520`), standar `targetX = 490`, Zoom-Hold Anti-Drop (`1.85–2.0×`, hold `0.9–1.0s` / `0.5–0.6s`), dan Row Counter Safe Zone (`x 72, y 274`) di `scenes/_lib/office/office-core.js`.
* **v0.6.11 (2026-12-15):** Sinkronisasi spesifikasi aktif (`sfx/office-kit/` & kalibrasi pasca-`loudnorm`, Formula Word & B-Roll CTA akhir + `bonus-card-overlay.png`, template funnel DM/Notion HP, serta perintah `gen-short-vo.mjs`) ke dalam `production-spec.md`, dan penguncian durasi target `30–32 detik` (maks keras `32 detik`).
* **v0.6.12 (2026-12-16):** Koreksi *over-correction* `v0.6.10` pasca audit CSV `7–16 Des`: kembalikan Hook Agitasi + kalimat pemutus (`0.00–4.60s`) & Zona Emas Klik Solusi Pertama **`4,8–5,8s`** (`4,5–6,5s` toleransi), kunci durasi **`31–32s`**, prioritaskan topik Dokumen/Surat Resmi `3–4 langkah` bernilai Template, serta tegaskan larangan membocorkan langkah di Caption FB.
* **v0.6.13 (2026-12-16):** Kalibrasi **Bottom Safe Zone** berdasarkan tangkapan layar nyata aplikasi FB Reels HP (`y 250–1660`, `heroBottom: 1640`, `#office-banner-layer` turun ke `top: 1415px`, `.wd-page min-height: 1520px`, `targetY: 820`) untuk menghilangkan ruang kosong berlebih di bawah banner dan memaksimalkan ruang tampilan dokumen (`+180px`).
* **v0.6.18 (2026-12-24):** Penyatuan **Cover Terpadu** (`Produk Brand = Cover Reels FB`, `1080×1920` dengan konten inti di kotak tengah `1080×1080`, margin X `96 px`, kerangka tetap 5 blok `100/250/520/110/60 px`, 4 pola visual berbasis jenis topik, serta batas teks masalah `≤3` kata / solusi `≤6` kata / label `≤2` kata / font penting `≥32 px`).
* **v0.6.19 (2026-12-24):** Menjadikan subagent **`image-generator`** (Nano Banana gaya visual biru Word 3D `V51/V52`) sebagai generator utama **Cover Terpadu** di Langkah 2 (dengan konversi/pad `96 px` ke PNG `1080×1920` & fallback HTML hanya saat server `503`).
