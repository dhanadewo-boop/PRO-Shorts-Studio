# Production Technical Spec — PRO-Shorts-Studio (`v0.2`)

> Angka, path, token, dan perintah. Aturan alur ada di `SKILL.md`.
> Penanda: ✅ sudah berjalan, 🛠 rencana (belum ada di `render.mjs`), *(sementara)* = angka awal yang harus diverifikasi dengan overlay/uji.

## 1. Path Toolchain Lokal ✅ (terpusat di `config.json`)
* **Studio Root:** `D:\PROYEK\PRO-Shorts-Studio\`
* **Config Terpusat:** `...\config.json` (dibaca otomatis via `engine\config.mjs` dan `engine\align.py`)
* **Renderer:** `...\render.mjs` (Node.js v24, CDP WebSocket + Headless Chrome + FFmpeg `image2pipe`, CapCut-safe H.264/BT.709/silent-AAC + `--guides`)
* **Shared Library Scene:** `...\scenes\_lib\` (`tokens.css`, `components.css`, `engine.js` v2, `charts.js`, `dummy-data.js`)
* **Bank SFX Mikro:** `...\sfx\` (18 SFX bawaan via `engine\gen-sfx.py`, extensible: drop `.wav`/`.mp3` baru langsung terbaca Studio)
* **Scenes:** `...\scenes\`
* **Output:** `...\channels\<channel>\<slug>\output\`
* **Preview keyframe:** `...\channels\<channel>\<slug>\previews\`
* **File Latihan Solo Builder (Lokal & Auto-Sync GDrive):** `...\channels\solo-builder\_shared-files\` → **`G:\My Drive\File Latihan Admin - Dhana\`** (`config.json` → `paths.soloBuilderSharedDriveDir`) ✅
* **Chrome:** `C:\Program Files\Google\Chrome\Application\chrome.exe`
* **FFmpeg:** `...\tools\ffmpeg.exe` ✅ *(mandiri di dalam folder studio via `config.json`)*
* **Finishing & Alignment:** `...\engine\align.py` (`models\faster-whisper-base` + `--trim-silence`), `...\engine\finish.mjs` (SFX auto-mix, `-14 LUFS` loudnorm, BGM auto-ducking, B-Roll crossfade & zoom/offsetY framing, Caption Pill), `...\engine\thumbnail.mjs`.

## 2. Canvas & Zona (`1080 × 1920`, 9:16) — Standar 2-Layer (`v0.6.5`)

| Zona | Koordinat | Fungsi |
| :--- | :--- | :--- |
| **Layer 1 — Full-Bleed Data** | `0–1080 × 0–1920` | Latar aplikasi Office, kertas Word, grid tabel Excel, dan area scroll data **boleh full-bleed** melewati garis guide Reel |
| **Layer 2 — Strict Safe Zone** | `y 250 – 1520`, `x 70 – 930` | **WAJIB** untuk Hook, Caption, Banner Instruksi, Dialog Popup, Highlight/Zoom Target, Row Counter (`x 72, y 274`), dan Hasil Akhir |
| **Camera Focus Center (`targetX`)** | `targetX = 490`, `targetY = 760` | Pusat zoom `OfficeDirector.addClickZoomHold` (digeser 50px ke kiri dari 540 agar tidak tertabrak tombol Like/Komen/Share di kolom kanan `x > 930`) |
| **Zoom-Hold Anti-Drop (Detik 3–6)** | Klik kritis: `scale 1.85–2.0`, hold `0.9–1.0s`; Sekunder: `1.55`, hold `0.5–0.6s` | Mencegah penonton kabur akibat menu kekecilan/kursor terlalu cepat; ring klik kuning `0.72–0.78s` |
| Top bar | `y 0 – 250` | dibiarkan tenang (top bar platform / hook overlay) |
| Bottom bar | `y 1520 – 1920` | area deskripsi/caption platform (hanya untuk full-bleed data/status bar) |
| **Kolom kanan** | di bawah `y ≈ 1000`, batasi elemen penting ke `x ≤ 930` | tombol like/komentar/share platform FB Reels |
| Face PiP (Mode E) | `x 680–1010, y 1220–1520` (atau sudut pilihan) | bebas dari teks/angka penting |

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
* **Audio final (🛠):**
  * VO sebagai jalur utama (`AAC-LC`, `44100 Hz`, stereo, `192k`).
  * Backsound: file yang di-upload user, atau tanpa backsound.
  * Fade out otomatis di akhir: usulan 1,5–2 detik *(sementara)*.
  * Ducking opsional; normalisasi loudness dengan target yang diuji *(sementara)*.
  * Lisensi track adalah tanggung jawab user.

## 6. Perintah CLI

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
