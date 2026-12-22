# Reel Economy Technical Spec (`v0.7.4`)

> Satu sumber kebenaran untuk struktur Mode Ramping `8–10 menit`, daftar template visual, kalibrasi audio BGM/SFX dB, BGM bebas klaim, fast-path asset fetch, CLI, dan Publish Pack. Alur kerja ada di `SKILL.md`.

## 1. Struktur & Lokasi Kerja

* **Workspace Root:** `d:\PROYEK\PRO-Shorts-Studio`
* **Channel Folder:** `channels/reel-economy/<ep-slug>/`
* **Struktur Mode Ramping Ep. 02+ (Aktif per 7 Des 2026):**
  * **Durasi Target:** **`8–10 menit`** (`~7.500–9.500` karakter, tetap mid-roll YouTube, hemat tenaga `40–50%`, tetap `0%` visual reuse). *(Catatan historis v0.1: Ep. 01 memakai durasi `15–20 menit`, `ch01..ch10`, `45–60s` bridge, dan `Hard Act-Reset` di `~5:30–6:00`.)*
  * **Pecahan Segmen:**
    * **Cold Open (`~45–60s`):** **Instant Stakes Hook (`00:00–00:20`)** berisi paradoks inti + taruhan personal sebelum masuk cerita pembuka.
    * **Post-Hook Bridge (`30–45s`):** jembatan mekanisme inti sebelum masuk konteks historis luas.
    * **`5–6 Chapters` padat** (`01..05/06`; file `vo-scripts/00_cold_open.txt` .. `05_*.txt`/`06_*.txt` dan `timeline-cold-open-opt2.json` + `timeline-ch01..ch05/06.json`; *Ep. 01 legacy memakai `ch01..ch10`*).
    * **Hard Act-Reset (`~3:30–4:30`):** pattern interrupt tegas saat transisi setup ke krisis/titik balik (drop BGM singkat + impact hit + Date/Title card layar penuh + pacing/gaya animasi baru).
    * **Musical Acts:** **`3–4 Musical Acts`** (Mode Ramping `8–10 menit`; *Ep. 01 legacy `15–20 menit` memakai `5 BGM Acts`*).

## 2. Standar Visual, 7 Gaya Overlay & Animasi 2D

* **0% Visual Reuse:** `node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --audit-only` wajib melaporkan `duplicates: []`.
* **Cold Open:** 1 standar **Vector Opening** (`vector-wallstreet-opening` atau sejenis — gunakan `--opening opt2` / `timeline-cold-open-opt2.json` sebagai konvensi nama file tanpa membuat 2 varian pembuka).
* **Stickman Sketches:** Pertahankan tekstur kertas arsip hangat (*warm archival paper*); variasikan topi (`cap`, `fedora`, `tophat`), pose, adegan multi-karakter, dan properti gambar tangan pada tiap kemunculan.
* **Variasi Chart & Stats (dilarang mengulang template berturut-turut):**
  * `data-climb-chart`, `growth-curve`, `scale-balance`, `gauge-compare`, `compare-bars`, `sucker-rally-chart`, `domino-chain`, `bubble-timeline`, `order-slip-chaos`, `belief-dissolve`
  * 3 tema `stat-counter`: `crimson-alert`, `ticker`, `newspaper`
* **Sumber Media & Kuota Video Bergerak Relevan:**
  * **Video Bergerak Wajib (`min. 1–2` klip/`kind: "video"` per bab):** Ambil dari arsip 35mm/newsreel *Public Domain* (**Prelinger / Archive.org / Wikimedia Commons / Library of Congress**) atau stock bebas royalti (**Pexels / Pixabay** terverifikasi). **Syarat Relevansi Mutlak:** klip video wajib memvisualisasikan objek, peristiwa, atau konteks naskah pada detik terkait (bukan B-roll acak/kontradiktif), bebas watermark/audio kasar, berdurasi bersih sesuai beat, dan dicek lewat contact sheet sebelum assemble.
  * **Archival Photos:** Wikipedia `pageimages` / Library of Congress / NARA; pakai `portrait: true` (latar blur) untuk potret vertikal agar dahi tidak terpotong.
  * **Wikimedia Cached Thumb Fetch (`< 15 detik`, Anti-429):** selalu query Wikimedia API dengan `&iiurlwidth=1280` dan download dari URL cache `thumb.wikimedia.org`:
    `curl.exe -4 -sSL --connect-timeout 8 --max-time 15` (jeda `1.2s`). Jangan download file original raksasa `upload.wikimedia.org` (memicu HTTP 429 & hang).
* **7 Gaya Selective Editorial Emphasis (`tools/render-reel-overlays.mjs`, TANPA burned auto-caption):**
  * `pill`, `stamp`, `editorial`, `quote`, `highlight`, `ticker`, `callout`.
  * **Zero-Overlap Rule:** dilarang dua overlay zona kiri-bawah (mis. `callout` + `pill`) aktif pada timestamp bersamaan — geser `in`/`out` atau pasangkan zona berlawanan (mis. kiri-bawah `pill` + kanan-atas `stamp`/`ticker`).
  * **Soft-CC & Chapters:** `output/subtitles-en.srt` & `output/chapters.txt` otomatis dihasilkan oleh `tools/stitch-reel.mjs` dari `vo-align/*.json`.

## 3. Master Audio, BGM Content-ID Safe & Kalibrasi dB

* **VO Default Permanen (Rp 0):** **Standalone Edge TTS `ryan-uk`** (`en-GB-RyanNeural`, `rate=+10%`, auto-chunk `~850` char, retry `3×`, Broadcast Studio EQ **`-15 LUFS`** via `engine/edge-tts.mjs` + `msedge-tts`).
* **Engine 2 (Fallback Opsional):** ElevenLabs API (`--engine elevenlabs`, config gitignored `elevenlabs-key.local.json`) — wajib dry-run dulu (0 kredit) sebelum `--run` atas ACC user.
* **Master Pass & Loudness:** Normalisasi VO saja (`-15 LUFS`, master akhir **`~-14 LUFS`**, **`True Peak < -0.2 dBFS`**) — **jangan** terapkan `loudnorm` setelah mencampur BGM. Seluruh transisi BGM antar-Act dibangun dalam 1 pass di `tools/stitch-reel.mjs` menggunakan **TRUE 3.0s overlap `acrossfade=d=3.0:c1=qsin:c2=qsin`** + 1 uninterrupted vinyl room-tone bed (`-41 dB`).
* **YouTube Content-ID Safe BGM (`channels/reel-economy/_bgm/`):**
  * Track terverifikasi aman: `01_tension_decoherence.mp3`, `02b_mystery_permafrost.mp3`, `03_somber_adrift.mp3` (+ track lain yang terverifikasi bersih).
  * **DILARANG:** `Passage of Time` (diarsipkan di `_claimed_sentric_avoid/` karena klaim palsu Sentric Music Publishing).
* **Palet Utama SFX (`sfx/doc-kit/`, 27 file `-15..-19 dB mean / -1 dBFS max` via `earshot` + `tools/calibrate-sfx-kit.mjs`):**
  * **Object-Matched Foley (~12–20 cue bermakna per bab, Zero-Consecutive-Repeat rotasi `_1 → _2 → _3`):**
    * Kertas/dokumen → `paper-turn_1..3` / `folder-close_1..2`
    * Laci berkas → `cabinet-drawer_1..2`
    * Arsip foto/tanggal → `camera-shutter_1..2` / `projector-click`
    * Stempel besar → `stamp-heavy_1..2` / `real/stamp-thud`
    * Mesin tik/pena → `typewriter-key_1..3` / `pen-write`
    * Grafik/angka/checklist → `mech-tick_1..3` / `card-settle_1..2` / `lock-click`
    * Uang → `real/cash-register`
    * Transisi & drama → `whoosh-air_1..2`, `riser-tense`, `deep-impact_1..2` / `earshot/sub-boom-deep`
* **Gain Terkalibrasi & Tabel Wajib Rekomendasi dB (Update 10 Des 2026):**
  * **Hero Hit / Reveal / Stempel Utama:** `-6` s/d `-8 dB`
  * **Foley Visual & Transisi:** `-8` s/d `-11 dB`
  * **Accent Ringan / Checklist / Grafik:** `-10` s/d `-13 dB`
  * **Vinyl Room Tone:** `-41 dB`
  * **BGM (`bgmDb` terhadap VO `-15 LUFS`):** *Decoherence / Permafrost / Adrift* ≈ **`-13.5` s/d `-14 dB`**; *Floating Cities* (lebih pelan) ≈ **`-7.5` s/d `-8 dB`**; `silenceDrops` lembut **`-6 dB` relatif** terhadap `bgmDb`.
* **Delay Index & Peak Pre-Roll Triple-Sync (`±0.03s`):** baca `syncOffsetSec` dari **`sfx/_sfx-peaks.json`** (one-shot/foley = `min(peak, onset+0.03s)`, *whoosh/riser* = `peakSec`) sehingga **`sfx.time = targetVisualAndVoSec - syncOffsetSec`**, tambah **`+0.08s`** untuk overlay PNG ber-fade-in `0.22s`.

## 4. Proteksi CPU, Encoding & Fast-Path CLI

* **CPU & Encoding Defaults (`assemble-reel.mjs` & `stitch-reel.mjs`):** `-threads` dibatasi setengah core CPU (`2..4`), `-profile:v high -preset veryfast -crf 23 -maxrate 2400k -bufsize 4800k -g 120`, grain halus `noise=alls=2:allf=t`.
* **Target Ukuran Output:** **`89,3 MB` (`93.641.205` bytes)** — ukuran aktual terukur dari master Mode Ramping Ep. 02 (`channels/reel-economy/ep02-fico-credit-score/output/ep02-final-opt2-1080p-youtube.mp4`), dijadikan acuan Mode Ramping **8–10 menit** pada flag `-crf 23 -maxrate 2400k`. *(Catatan historis Ep. 01 `15–16 menit`: `180–250 MB`.)*

### Perintah CLI Siap Pakai (PowerShell)
```powershell
# Stage 2: Edge TTS ryan-uk (dry-run lalu --run; atau --trim-only untuk MP3 manual)
node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --engine edge --voice ryan-uk
node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --engine edge --voice ryan-uk --run
node tools/gen-reel-vo.mjs --ep channels/reel-economy/<slug> --trim-only

# Stage 3: Audit 0% visual reuse
node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --audit-only

# Stage 4: Render animasi 2D + assemble bab (auto-render overlay PNG yang belum ada) + QA grid 2 detik
node tools/render-reel-anim.mjs --spec channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/anim --skip-existing
node tools/assemble-reel.mjs --timeline channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/output/segments/<ch>.mp4
node tools/qa-grid.mjs --in channels/reel-economy/<slug>/output/segments/<ch>.mp4

# Stage 4 (Fast audio-only revision ~10s)
node tools/assemble-reel.mjs --timeline channels/reel-economy/<slug>/timeline-<ch>.json --out channels/reel-economy/<slug>/output/segments/<ch>.mp4 --audio-only

# Stage 6: Master stitch (--mode copy atau --mode youtube bila segmen lama bitrate tinggi)
node tools/stitch-reel.mjs --ep channels/reel-economy/<slug> --opening opt2 --mode copy
```

## 5. Thumbnail 16:9, Publish Pack & Jadwal Tier-1

* **Thumbnail 16:9 (MagnatesMedia × Johnny Harris × ColdFusion):** 3-Layer Depth (latar arsip gelap moody + elemen fokus hero *rim-lit* + elemen depan pemecah kedalaman), 1 titik fokus jelas + kontras ekstrem + maks `2–4` kata / kontras angka (`300 → 850` / `DENIED`), warna dasar gelap + `10%` warna aksen kontras (Crimson Red atau Gold), lolos **Squint Test `168×94px` (`<0.5s`)**, tanpa mengulang kata di judul.
* **Aturan Channel Baru (`<1.000 subs` / `<2.000 impressions`):** jangan jalankan 3-way A/B Test & Compare pada impression rendah — kunci **1 thumbnail terkuat** saat rilis; bila CTR 72 jam `<4%`, lakukan **1-to-1 hard swap** bersih.
* **Publish Pack (`publish-pack.md`) — 4 Bagian ala Depth Theory:**
  1. 3 Opsi Judul High-CTR (sebut topik eksplisit + kontras rasa ingin tahu) + Pinned Comment pemicu diskusi.
  2. Hook deskripsi 2 kalimat imersif (`"Picture this: ..."` — tanpa mengemis subscribe).
  3. Timestamp `chapters.txt` persis (`0:00 ...`).
  4. **Sources:** tautan sumber historis/akademis terverifikasi (`Federal Reserve History`, `Library of Congress`, `SEC Historical Society`, jurnal/buku) + **Footage, Photos & Music Credits** (wajib cantumkan atribusi **CC-BY 4.0 Scott Buckley**).
* **Jadwal Publikasi Tier-1 (US + UK Peak Overlap dalam WIB):**
  * **Slot #1 Utama:** Minggu `21:00–22:00 WIB` (`9:00–10:00 AM EST` / `2:00–3:00 PM UTC`).
  * **Slot #2 Cadangan:** Senin atau Selasa `23:30–01:00 WIB` (`12:30–2:00 PM EST` / `5:30–7:00 PM UTC`).
  * Hindari Jumat/Sabtu malam (audiens US/UK offline/di luar rumah).
